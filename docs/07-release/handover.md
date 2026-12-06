# Handover: 5edma v0.1 (for Andrew, owner)

Status: DRAFT. Most items below are pending: no cloud resources have been created or verified by this package. No secrets are written here; they live in the places named below.

## 1. What you own and where it lives
| Item | Where | Status |
|------|-------|--------|
| Source code | Local folder `D:\WORK\Agency\5edma`; GitHub repo | Not under git yet; repo pending (see release checklist §1) |
| Firebase dev project (`5edma-dev`, Spark) | Firebase console | Pending: not confirmed created |
| Firebase prod project (`5edma-prod`, Spark) | Firebase console | Pending: not confirmed created |
| Firestore region | europe-west1 (approved 2026-12-01), same for both | Pending creation |
| Vercel project | Vercel dashboard, linked to the GitHub repo | Pending |
| Domain | Vercel domain or custom | Pending decision |

## 2. Environment variables (names only)
`NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`.
- Vercel Production scope = prod project values; Preview scope = dev project values.
- Never set `NEXT_PUBLIC_USE_FIREBASE_EMULATORS` on Vercel. Local values go in `.env.local` (git-ignored). Values are stored in the Firebase console (web app config) and Vercel settings.
- The app has no server secrets. The Firebase web config is public by design, so the browser API key must be restricted by referrer (deploy-checklist B4).

## 3. Operating it
- Build and checks: `npm install`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:rules`, `npm run build` (README).
- Deploy steps: `docs/07-release/deploy-checklist.md`. Release gate: `release-checklist-v0.1.md`. Rollback: Vercel promote previous deployment; redeploy previous `firestore.rules`.
- Next release: v0.2 offline (CR-004) on a branch.

## 4. Who to contact
- Owner and admin: Andrew. Developer support: pending (agency to name a contact). Servants' support channel: pending decision.
- Third parties: Firebase and Vercel support through their consoles.

## 5. Backups
- Firestore on the Spark (free) plan has **no managed backups and no point-in-time recovery**. Deleting a member or category cascades and cannot be undone.
- Decision needed from Andrew, one of:
  1. Manual export on a schedule (for example weekly): a small script reading the owner's data to JSON, run by Andrew. Note that managed `gcloud firestore export` needs a billing-enabled project. Pending: not built.
  2. Upgrade to the Blaze plan to use scheduled backups; this adds a billing account and possible costs (not estimated here).
  3. Accept the risk for v0.1 and revisit after the first month.
- Code and rules are backed up in git once the repo exists.

## 6. Data privacy notes
- The app stores servants' emails and, per class, children's names, attendance, and the church context. Children's names plus religious affiliation are sensitive under Egypt's Personal Data Protection Law 151/2020. Recommend: collect names only (no phone, address or birth date), tell servants to use first names or short names, get guardian awareness through the church, and keep access owner-only (already enforced by rules).
- Hosting in the EU (europe-west1) means cross-border transfer; confirm acceptability (open decision in project-state).
- No analytics, no ad trackers and no crash-reporting services are used. Browser PDF export is local on the device.
- There is no member data erasure workflow beyond deleting a member (BA-03 was dropped by Andrew). A deleted member's records are deleted with them.
- No password reset: a servant who forgets the password needs manual help from Andrew in the Firebase console (pending: decide the procedure).
- Test accounts must be deleted from the prod project after the smoke test.

## 7. Known issues and open items
- Nothing has been run: lint, typecheck, tests, build and the QA gate are pending.
- Saving needs a connection; no password reset; classes cannot be renamed or deleted; 500-member cap per session.
- CR-001, 002, 003, 005, 006 assumptions: pending Andrew's confirmation (project-state approvals log).
- Warranty and support plan: pending decision by Andrew.

## 8. Open decision for Andrew: abuse control on open sign-up (BUG-007)
Not implemented in v0.1.1 because it needs setup in the Firebase console.
- **Risk:** sign-up is open and the rules let an owner create unlimited classes, members, categories and sessions. A script could create accounts and writes until the Spark daily quota is used up, which would stop the real servants (availability, not data exposure). `solution-outline.md` says the config is "protected by rules + App Check", but no App Check exists in `src/`.
- **Option A, App Check with reCAPTCHA (v3 or Enterprise):** register the web app in Firebase console > App Check, add the site key as an env var, initialise App Check in `src/lib/firebase.ts`, run in monitor mode first, then enforce for Firestore and Auth. Needs a CSP update (`script-src`, `connect-src`, `frame-src` for the Google reCAPTCHA hosts) and one dev task. Adds a Google script to the page (privacy note for section 6).
- **Option B, quotas and alerts (no code):** set a Google Cloud budget alert and Firestore usage alerts, restrict the API key by HTTP referrer (TASK-013 item, confirm it is done), and watch the Firebase usage page. Cheap, but it only warns; it does not block abuse.
- **Option C, accept the risk for now:** a single church and an unshared URL. Recommended minimum: Option B now, Option A before the URL is shared widely or before v0.2 ships.
- Decision needed: A, B, C, or A+B. Record it in `docs/project-state.md` and, if A, as an ADR.
