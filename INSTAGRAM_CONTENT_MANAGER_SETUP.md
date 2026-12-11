# Instagram Content Manager — Firebase Spark image preview + copy mode

This version keeps the existing Firebase Spark / Firestore metadata design and adds dashboard image previews, direct per-image downloads, and tap-to-copy question text.

## What appears in the dashboard

- Each completed batch is synced to `instagramBatches/{runId}`.
- The dashboard displays the question slide and answer slide as image previews.
- Tap an image to download that image directly from Cloudinary. Images are not stored in Firestore.
- Tap the displayed question text to copy the full Tamil question to the clipboard.
- The correct answer is also shown with a separate copy action.
- Existing batch notes and Pending / Completed status remain in Firestore and continue to sync across devices.
- The original GitHub ZIP artifact and 7-day retention remain unchanged.

## One-time GitHub secret setup

The private automation repository needs a service account credential so its GitHub Actions workflow can write the small batch metadata document to Firestore. This is a server-side GitHub Actions secret; it is never placed in browser JavaScript.

1. In Google Cloud Console, select project `vetrivel-tnpsc`.
2. Create a dedicated service account, for example `vetrivel-dashboard-sync`.
3. Grant it the **Cloud Datastore User** role (Firestore data access). Do not grant Owner or Editor.
4. Create a JSON key for that service account and download it securely.
5. In GitHub, open `Arunrajac3/vetrivel-insta-automation` → Settings → Secrets and variables → Actions → New repository secret.
6. Name the secret exactly `FIREBASE_SERVICE_ACCOUNT_JSON`.
7. Paste the entire downloaded JSON key file as the secret value. Never commit this JSON file to the repository or share it in chat.
8. Once GitHub secret is saved, the next workflow run will automatically write the image URLs and question text metadata to Firestore.

The Firestore collection rule already added in Firebase Console restricts dashboard reads/writes to the authorized admin email. The GitHub Actions service account uses Google Cloud IAM on the server side and does not expose credentials to the website.

## Free-plan / storage behavior

- No Firebase Storage, Cloud Functions, hosting upgrade, or Blaze plan is required for this approach.
- Only small text metadata and Cloudinary image URLs are stored in Firestore. The image files remain on Cloudinary as in the existing workflow.
- Firestore writes one document per generated batch, containing the 10 question texts, correct answers, and 20 image URLs.
- Existing notes/status fields are preserved when workflow metadata is merged into a batch document.
- Existing Cloudinary upload behavior, image generation, question count, used-question tracking, and GitHub artifact retention remain unchanged.

## Important compatibility notes

- This dashboard enhancement applies to batches generated after the workflow update and after the GitHub secret is configured.
- Older batches such as #36 do not automatically have the new Firestore image metadata. Their existing ZIP artifact and Cloudinary uploads remain available through the original run.
- Keep the automation repository private. Do not add a GitHub token or service account key to frontend JavaScript.
- Start only one workflow run at a time to avoid used-question tracking conflicts.

## Test

1. Add the GitHub Actions secret above.
2. Merge the Admin Panel and automation PRs after review.
3. Run one new Instagram workflow.
4. Open the Admin Panel → Instagram Content Manager → Refresh.
5. Confirm that question and answer image previews appear.
6. Tap an image to download it.
7. Tap a Tamil question text to copy it, then paste it into a note or editor.
8. Add a note, save, refresh, and confirm the note remains.
