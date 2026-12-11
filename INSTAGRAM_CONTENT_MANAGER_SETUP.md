# Instagram Content Manager — Firebase Spark / no-backend mode

This version is designed to avoid Firebase Blaze, Cloud Functions, Firebase Storage, and image storage in Firestore.

## What it does

- Adds a Content Manager tab inside the existing authenticated Admin Panel.
- Opens the existing GitHub Actions workflow page so the admin can manually start image generation.
- Reads the latest workflow run list from the public GitHub Actions API.
- Opens each run page so the admin can download the `vetrivel-instagram-images` artifact directly from GitHub.
- GitHub artifact retention remains 7 days. Download and save the ZIP locally before expiry.
- Keeps batch status and notes in the current browser's localStorage only. No Firestore writes, no image uploads to Firebase, and no extra Firebase reads from this feature.
- Provides a manual Run ID entry if a run is not present in the recent public API response.

## Important limitations of free static mode

- Status and notes are stored only in the browser/device where they were entered. They do not sync to another phone, browser, or computer and can be lost if browser site data is cleared.
- The GitHub API is unauthenticated and rate-limited. If the repository becomes private or the rate limit is reached, recent history may not load. The GitHub Actions link and manual Run ID option remain available.
- Generation is started manually on GitHub Actions. The dashboard does not securely dispatch workflows itself because that would require a trusted backend; never place a GitHub token in browser JavaScript or HTML.
- Only start one workflow run at a time. Check the Actions page for an active run before starting another.
- Artifact downloads are performed on GitHub, not proxied through this dashboard. Previewing images inside the dashboard and direct per-image downloads are not available in this no-backend version; download and extract the artifact ZIP.

## Setup

No Firebase plan upgrade, Firebase CLI, Functions deployment, Secret Manager token, or Firebase Storage setup is required.

1. Merge the Admin Panel PR after reviewing the changes.
2. Open the existing Admin Panel and sign in with the current admin account.
3. Open Content Manager and click **Generate New Questions — Open GitHub Actions**.
4. On GitHub, select **Run workflow** and start one run.
5. When complete, open the run from the dashboard or Actions page and download the `vetrivel-instagram-images` artifact.
6. Extract the ZIP and use the question slides, answer slides, and `audio_text.txt`.

The existing Instagram Studio, public website, generator, Cloudinary upload behavior, question selection count, and 7-day artifact retention are not changed by this free-plan dashboard redesign.
