# Vetrivel Exams — Complete site (Phase 3, all steps built)

**Status: built and tested locally. NOT deployed.** Deploy only after your approval and the checks in section 5.

## 1. What is in this folder

| Route | File | Purpose |
|---|---|---|
| `/` | `index.html` | New home: hero, TNPSC/SSC/RRB exam cards, features, why us, current affairs notice |
| `/exams/` | `exams/index.html` | Exam selection |
| `/exams/tnpsc/` `/exams/ssc/` `/exams/rrb/` | `exams/*/index.html` | Exam dashboards (sub-exams, sections). SSC and RRB show "Question bank coming soon." |
| `/practice/` | `practice/index.html` | Practice hub |
| `/practice/tnpsc/` | `practice/tnpsc/index.html` | **Existing quiz**, moved (path edits only). Keeps its own header for now. |
| `/practice/ssc/` `/practice/rrb/` | `practice/*/index.html` | Separate SSC and RRB quiz pages. Empty state until questions are added. |
| `/mock/` + `/mock/tnpsc|ssc|rrb/` | `mock/**` | Mock test pages. "Coming soon." |
| `/current-affairs/` | `current-affairs/index.html` | Current affairs (3 items from your existing content) |
| `/about/` | `about/index.html` | About (**draft text**, marked for review) |
| `/privacy/` `/terms/` | `privacy/`, `terms/` | Legal pages rendered from the drafts (**marked for review**) |
| `/auth/login/` `/auth/register/` `/auth/forgot/` | `auth/**` | Login, register, forgot password (Firebase Auth, same flows as the live site, no Google sign-in) |
| `/dashboard/` | `dashboard/index.html` | User dashboard. Signed-out users go to login. Stats from real results only. |
| `/404.html` | `404.html` | Branded not-found page |
| `/quiz.html`, `/quiz free.html`, `/quiz paid.html`, `/quiz V1–V4…`, `/index V1.html`, `/landing.html` | redirect pages | Old addresses → `/practice/tnpsc/` (quiz pages) or `/` (landing pages). Query and hash kept. |

Shared: `assets/css/tokens.css`, `components.css`, `pages.css` · `assets/js/firebase.js` (one Firebase setup, same config as live), `auth.js` (sign-in state, login guard, Tamil/English errors), `layout.js` (header, mobile bottom bar, footer, service worker registration) · `service-worker.js` (v4, network-first) · `manifest.json` · `assets/img/logo/logo.png` (official logo, web size).

## 2. Files that should NOT be deployed from here
- `admin.html`, `data/`, `reels/`, `.github/`, `assets/logo.png` — keep as they are in the repo. They are not part of this folder.
- Remove from the repo after the new site is live (optional, the redirects already cover them): `landing.html`, `index V1.html`, `quiz V1–V4`, `quiz free.html`, `quiz paid.html`, `admin old working.html`, `questions V1.json`, `questions.json` (2-byte file), and the junk files in `assets/` ("Not working", "logo not working", "Dummy.jpg") after checking they are not referenced.

## 3. Tests run (headless Chromium, Firebase stubbed)
- **Internal links:** 183 references checked, 0 broken.
- **Layout:** every page at 360, 390, 768 and 1280 px: no horizontal scroll, one header, one footer, bottom bar on phones, no JavaScript errors. 84 checks. Only failure: `/practice/tnpsc/` has its own legacy header (expected, see section 4).
- **Auth and guards (22 checks, all pass):** empty-field errors; wrong-password message in Tamil and English; password show/hide; no Firebase call on empty submit; register creates the account, sets the display name and writes the `users` profile with `hasGroup4Series: false`; forgot password shows the same message whether or not the account exists; signed-out dashboard visit goes to login; **open-redirect check**: `next=//evil.example.com` and `next=/%5Cevil…` never leave the site; a valid `next` is followed.
- **Quiz parity (from step 2):** the moved quiz behaves the same as the live page in the guest flow (Random Mix → start → question and options).
- **Redirects:** old quiz address keeps `?query` and `#hash`.
- **Service worker:** registers at scope `/` with no errors.

## 4. Known items (decide or fix before going live)
1. **`/practice/tnpsc/` keeps the old quiz header and footer.** Replacing it touches quiz markup, so it is left until you approve a quiz restyle.
2. **Firebase was stubbed in every test.** Not verified: real sign-up, sign-in, password reset emails, saved results on the dashboard, bookmarks, daily free limit, paid tiers.
3. **Firestore rules:** the draft in `firestore.rules.DRAFT.txt` must be reviewed and published. The dashboard and registration rely on owner-only reads and on `hasGroup4Series` being writable only at creation with `false`.
4. **Email spelling:** footer and legal pages use `admin.vetrilveltnpsc@gmail.com`. The feedback form in the quiz code uses `admin.vetriveltnpsc@gmail.com`. Confirm which is correct.
5. **Legal and About text:** drafts. Fill the `[CHECK]` items and the operator name before publishing.
6. **GS units:** `data/gs-series-index.json` is missing from the uploaded `main` branch.
7. **Long Tamil filenames** in `data/` break some filesystems. Rename them and update `series-index.json`.
8. **Paid content in static `data/` JSON** is public. The paywall is off (`TESTING_MODE = true`), so this does not matter yet; it does before paid launch.
9. **Bold Tamil font** for the Reel renderer is still the regular weight.

## 5. Deployment order (when you approve)
1. Publish the Firestore rules draft after testing it in the Rules Playground.
2. Upload this folder's files to the repo (keep folder paths). Do not delete `admin.html`, `data/`, `reels/` or `.github/`.
3. Test on your phone: `/`, `/practice/tnpsc/`, `/auth/register/` (create a test account), `/auth/login/`, `/auth/forgot/`, `/dashboard/`, one free quiz and its result, bookmarks.
4. Check an old link: `/quiz.html` should land on `/practice/tnpsc/`.
5. Only then remove the old files listed in section 2.

## 6. Rollback
Replace the new `index.html` with the previous root `index.html` (the old quiz). Old pages can be restored from the repo history.
