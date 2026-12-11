const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue, Timestamp } = require("firebase-admin/firestore");

initializeApp();
const db = getFirestore();
const githubToken = defineSecret("VETRIVEL_GITHUB_TOKEN");

const OWNER = "Arunrajac3";
const REPO = "vetrivel-insta-automation";
const WORKFLOW = "main.yml";
const ADMIN_EMAILS = new Set(["arunrajac3sac@gmail.com"]);
const API = "https://api.github.com";
const REGION = "asia-south1";

function requireAdmin(request) {
  const email = String(request.auth?.token?.email || "").toLowerCase();
  if (!request.auth || !ADMIN_EMAILS.has(email)) {
    throw new HttpsError("permission-denied", "Admin access only.");
  }
  return email;
}

async function gh(path, options = {}) {
  const response = await fetch(API + path, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + githubToken.value(),
      "X-GitHub-Api-Version": "2022-11-28",
      ...(options.headers || {})
    }
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new HttpsError("unavailable", "GitHub API error (" + response.status + "): " + detail.slice(0, 500));
  }
  if (response.status === 204) return null;
  return response.json();
}

function repoPath(path) {
  return "/repos/" + OWNER + "/" + REPO + path;
}

exports.triggerInstagramWorkflow = onCall({ region: REGION, secrets: [githubToken], timeoutSeconds: 30 }, async (request) => {
  const email = requireAdmin(request);
  const lockRef = db.collection("system").doc("instagramWorkflowLock");
  const runsData = await gh(repoPath("/actions/workflows/" + WORKFLOW + "/runs?per_page=20"));
  const active = (runsData.workflow_runs || []).find(r => ["queued", "in_progress", "waiting", "requested"].includes(r.status));
  if (active) {
    throw new HttpsError("already-exists", "An Instagram generation is already running (#" + active.run_number + ").");
  }

  // Atomic short lock prevents two admin clicks from dispatching simultaneously.
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(lockRef);
    const until = snap.exists ? snap.data().lockedUntil?.toMillis?.() || 0 : 0;
    if (until > Date.now()) {
      throw new HttpsError("failed-precondition", "A generation request was just sent. Please wait for it to appear in GitHub Actions.");
    }
    tx.set(lockRef, {
      lockedUntil: Timestamp.fromMillis(Date.now() + 3 * 60 * 1000),
      requestedBy: email,
      updatedAt: FieldValue.serverTimestamp()
    });
  });

  try {
    await gh(repoPath("/actions/workflows/" + WORKFLOW + "/dispatches"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ref: "main" })
    });
  } catch (error) {
    await lockRef.delete();
    throw error;
  }
  return { ok: true, message: "GitHub Actions workflow trigger request sent. Refresh history in a few seconds." };
});

exports.listInstagramBatches = onCall({ region: REGION, secrets: [githubToken], timeoutSeconds: 60 }, async (request) => {
  requireAdmin(request);
  const runsData = await gh(repoPath("/actions/workflows/" + WORKFLOW + "/runs?per_page=20"));
  const runs = runsData.workflow_runs || [];
  const docs = await Promise.all(runs.map(r => db.collection("instagramBatches").doc(String(r.id)).get()));
  const results = await Promise.all(runs.map(async (run, index) => {
    let artifacts = [];
    try {
      const artifactData = await gh(repoPath("/actions/runs/" + run.id + "/artifacts?per_page=20"));
      artifacts = (artifactData.artifacts || []).map(a => ({
        id: a.id, name: a.name, sizeInBytes: a.size_in_bytes,
        expired: a.expired, expiresAt: a.expires_at,
        createdAt: a.created_at
      }));
    } catch (_) {}
    const meta = docs[index].exists ? docs[index].data() : {};
    return {
      id: String(run.id), runNumber: run.run_number, status: run.status,
      conclusion: run.conclusion, createdAt: run.created_at,
      updatedAt: run.updated_at, htmlUrl: run.html_url,
      headBranch: run.head_branch, artifacts,
      batchStatus: meta.batchStatus || "Pending",
      notes: meta.notes || ""
    };
  }));
  return { runs: results };
});

exports.updateInstagramBatch = onCall({ region: REGION }, async (request) => {
  const email = requireAdmin(request);
  const runId = String(request.data?.runId || "");
  const batchStatus = String(request.data?.batchStatus || "");
  const notes = String(request.data?.notes || "");
  if (!/^\d{5,20}$/.test(runId)) throw new HttpsError("invalid-argument", "Invalid workflow run ID.");
  if (!["Pending", "Completed"].includes(batchStatus)) throw new HttpsError("invalid-argument", "Invalid batch status.");
  if (notes.length > 3000) throw new HttpsError("invalid-argument", "Notes must be 3000 characters or fewer.");
  await db.collection("instagramBatches").doc(runId).set({
    batchStatus, notes, updatedAt: FieldValue.serverTimestamp(), updatedBy: email
  }, { merge: true });
  return { ok: true };
});

exports.downloadInstagramArtifact = onRequest({ region: REGION, secrets: [githubToken], timeoutSeconds: 30 }, async (req, res) => {
  const origin = String(req.headers.origin || "");
  const allowedOrigins = new Set([
    "https://www.vetriveltnpsc.in",
    "https://vetriveltnpsc.in"
  ]);
  if (allowedOrigins.has(origin)) res.set("Access-Control-Allow-Origin", origin);
  res.set("Access-Control-Allow-Headers", "Authorization");
  res.set("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.set("Vary", "Origin");
  if (req.method === "OPTIONS") return res.status(204).send("");
  try {
    const authHeader = String(req.headers.authorization || "");
    const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!idToken) return res.status(401).send("Authentication required.");
    const { getAuth } = require("firebase-admin/auth");
    const decoded = await getAuth().verifyIdToken(idToken);
    const email = String(decoded.email || "").toLowerCase();
    if (!decoded.email_verified || !ADMIN_EMAILS.has(email)) return res.status(403).send("Admin access only.");

    const artifactId = String(req.query.artifactId || "");
    if (!/^\d{1,20}$/.test(artifactId)) return res.status(400).send("Invalid artifact ID.");
    const apiResponse = await fetch(API + repoPath("/actions/artifacts/" + artifactId + "/zip"), {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: "Bearer " + githubToken.value(),
        "X-GitHub-Api-Version": "2022-11-28"
      },
      redirect: "manual"
    });
    if (apiResponse.status !== 302 && apiResponse.status !== 301) {
      return res.status(apiResponse.status).send("GitHub artifact download failed.");
    }
    const location = apiResponse.headers.get("location");
    if (!location) return res.status(502).send("Artifact download URL unavailable.");
    // Proxy the temporary signed URL server-side so browser CORS does not
    // depend on GitHub's object-storage redirect destination.
    const zipResponse = await fetch(location);
    if (!zipResponse.ok) return res.status(502).send("Artifact ZIP could not be fetched.");
    const bytes = Buffer.from(await zipResponse.arrayBuffer());
    res.set("Content-Type", "application/zip");
    res.set("Content-Disposition", 'attachment; filename="vetrivel-instagram-artifact.zip"');
    res.set("Cache-Control", "private, no-store");
    return res.status(200).send(bytes);
  } catch (error) {
    console.error("Artifact download error", error);
    return res.status(500).send("Artifact download failed.");
  }
});
