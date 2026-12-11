# Instagram Content Manager — deployment notes

This feature is intentionally isolated on `feature/instagram-content-manager`. It does not replace the existing Admin Panel, public website, or the current Instagram Studio prototype.

## What is included

- A new **Content Manager** tab inside the existing authenticated Admin Panel.
- Firebase callable backend functions for admin-only workflow triggering, run history, and status/notes.
- Artifact ZIP download endpoint protected by a Firebase ID token.
- Browser ZIP preview, individual image downloads, question/answer image ZIP downloads, full artifact ZIP download, and audio text copy/download.
- Firestore stores only small metadata in `instagramBatches/{workflowRunId}` (Pending/Completed, notes, updatedAt, updatedBy). Image bytes are not stored in Firestore or Firebase Storage.
- Existing GitHub artifact retention remains 7 days.
- Existing 10-question generator count and Cloudinary behavior are not changed by the admin-panel PR.

## Required before this is operational

1. **Review and merge the companion automation PR first:** https://github.com/Arunrajac3/vetrivel-insta-automation/pull/4
   - It adds `audio_text.txt` containing only question + correct answer.
   - Existing artifacts created before that merge will not contain audio text.
2. Confirm the Firebase project is on the **Blaze billing plan** and Cloud Functions are enabled. Deploying Functions may incur Google Cloud charges.
3. Install Firebase CLI locally and authenticate with the Firebase project owner/admin account.
4. Set the GitHub token as a Firebase Secret (never put it in HTML, JavaScript, Firestore, or chat):
   ```bash
   firebase use vetrivel-tnpsc
   firebase functions:secrets:set VETRIVEL_GITHUB_TOKEN
   ```
   Create a fine-grained GitHub token restricted to `Arunrajac3/vetrivel-insta-automation` with **Actions: Read and write** and **Contents: Read and write** permissions. Contents write is needed because the existing workflow commits `used_questions.json` after generating a batch. The token must be able to dispatch workflows and list/download Actions artifacts.
5. Deploy **Functions only**:
   ```bash
   firebase deploy --only functions
   ```
   Do not deploy Hosting as part of this feature branch. The website remains on its current GoDaddy/GitHub Pages setup.
6. Check that the Admin Panel is accessed from `https://www.vetriveltnpsc.in` or `https://vetriveltnpsc.in`. These origins are allowed by the artifact endpoint.
7. Test using the existing admin login:
   - Open Admin Panel → Content Manager → Refresh.
   - Trigger one generation only when no workflow is active.
   - Confirm a new GitHub Actions run appears.
   - Preview question and answer slides; download individual PNGs and the ZIP.
   - Confirm `audio_text.txt` appears after the automation PR is merged.
   - Save notes/status and refresh to confirm they persist.

## Security and data notes

- Backend checks Firebase Authentication and the allow-listed admin email `arunrajac3sac@gmail.com`; the GitHub token is held in Firebase Secret Manager.
- Callable endpoints are not exposed to unauthenticated users.
- The artifact download endpoint verifies the Firebase ID token and admin email before returning the GitHub artifact.
- Batch metadata uses a dedicated Firestore collection. Before production use, review Firestore Security Rules so clients cannot read/write `instagramBatches` directly; the feature accesses it through Admin SDK functions.
- The GitHub artifact endpoint is a temporary file download; GitHub's 7-day expiry still applies. History metadata and notes remain after artifact expiry.
- This PR does not deploy anything or change the production website. Review and merge are separate from Firebase Functions deployment.
