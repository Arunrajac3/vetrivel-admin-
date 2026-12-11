# Instagram Content Manager — Firebase Spark / Firestore metadata mode

This version is designed to run on Firebase Spark without Cloud Functions, Firebase Storage, or image storage in Firestore.

## What it does

- Adds a Content Manager tab inside the existing authenticated Admin Panel.
- Opens the existing GitHub Actions workflow page so the admin can manually start image generation.
- Reads the latest workflow run list from the public GitHub Actions API.
- Opens each run page so the admin can download the `vetrivel-instagram-images` artifact directly from GitHub.
- Saves each batch's status, notes, run ID, and timestamps in the existing Cloud Firestore database under `instagramBatches/{runId}`.
- Firestore metadata syncs across devices when signed in with the same authorized admin account.
- GitHub artifact retention remains 7 days. Download and save the ZIP locally before expiry.
- Images remain in GitHub Actions artifacts; this feature does not upload images to Firebase.

## Firestore security rules — required before testing

The repository does not currently contain a `firestore.rules` file, so do not replace the project's existing rules blindly. In Firebase Console → Firestore Database → Rules, add this collection-specific match block **inside the existing `match /databases/{database}/documents` block**, keeping all existing rules for other collections unchanged:

```text
match /instagramBatches/{runId} {
  allow read, create, update, delete: if request.auth != null
    && request.auth.token.email == "arunrajac3sac@gmail.com";
}
```

Publish the rules. This limits batch notes to the existing admin email. If the Firebase project's admin email is different, change it to the exact authorized admin email before publishing. Do not add a broad `allow read, write: if true` rule.

## Free-plan and usage notes

- Firestore is available on the Firebase Spark plan within its free quotas; no Blaze upgrade or Cloud Functions deployment is needed.
- Only small metadata documents are stored (notes/status/run information), never image files.
- The manager reads the batch metadata collection when the Content Manager loads and writes one document when a batch is saved. Keep batch history tidy if it grows substantially.
- Firestore security rules must be published before the manager can read/write this collection.
- If access is denied, check the signed-in admin email and the collection-specific rule above.

## Important limitations

- GitHub API history is unauthenticated and rate-limited. If the repository becomes private or the rate limit is reached, recent history may not load. Saved Firestore batches and the manual Run ID option remain available.
- Generation is started manually on GitHub Actions. The dashboard does not securely dispatch workflows itself because that would require a trusted backend; never place a GitHub token in browser JavaScript or HTML.
- Only start one workflow run at a time. Check the Actions page for an active run before starting another.
- Artifact downloads are performed on GitHub, not proxied through this dashboard. Previewing images inside the dashboard and direct per-image downloads are not available; download and extract the artifact ZIP.

## Setup

1. Review and merge the Admin Panel PR only after reviewing the changes.
2. Add and publish the Firestore rules block above in Firebase Console, preserving all existing rules.
3. Open the existing Admin Panel and sign in with the authorized admin account.
4. Open Content Manager and click **Generate New Questions — Open GitHub Actions**.
5. On GitHub, select **Run workflow** and start one run.
6. When complete, open the run from the dashboard or Actions page and download the `vetrivel-instagram-images` artifact.
7. Extract the ZIP and use the question slides, answer slides, and `audio_text.txt`.

The existing Instagram Studio, public website, generator, Cloudinary upload behavior, question selection count, and 7-day artifact retention are not changed by this dashboard redesign.
