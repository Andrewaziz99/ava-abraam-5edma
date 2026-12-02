# 5edma — Deploy checklist (TASK-013)

Source: architecture §6–§8. No secrets or prices belong in this file. Two Firebase projects (Spark): `5edma-dev` for Vercel Preview and local, `5edma-prod` for Vercel Production, same Firestore location in both.

Status legend: **[Andrew]** = manual, only Andrew can do it. **[Auto]** = already automated or done in the repo.

## A. Already automated / in the repo [Auto]

- CI on every PR and on `main`: lint, typecheck, unit tests (vitest), Firestore rules tests (emulator), `next build`, `npm audit --omit=dev --audit-level=high`, `npm audit --audit-level=critical`.
- Security headers and CSP for all routes in `next.config.ts` (CSP, HSTS, nosniff, Referrer-Policy, Permissions-Policy, X-Frame-Options); `X-Powered-By` off; `/sw.js` served no-cache.
- Firestore rules and indexes are in `firestore.rules` and `firestore.indexes.json` (deploying them is manual, step B3).
- Vercel builds a Preview per PR and a Production build from `main` once the project is connected (B5).
- `.env*` is git-ignored except `.env.example`; there are no server secrets in this app.

## B. Andrew-only steps

### B1. Firebase console (repeat for dev and prod)
1. Create the project (Spark). Choose the Firestore location once; use the same one for dev and prod.
2. Authentication → Sign-in method → enable **Email/Password**. If a password policy option is offered, set minimum length 8.
3. Authentication → Settings → enable **email enumeration protection** (sign-up still reports "email already in use", as REQ-005 requires).
4. Firestore Database → create in **production mode**.
5. Project settings → Your apps → register a **Web app**; copy `apiKey`, `authDomain`, `projectId`, `appId`.

### B2. Local `.firebaserc`
Replace the placeholder aliases with the real project IDs (`dev`, `prod`).

### B3. Deploy rules and indexes (from a dev machine)
```
npx firebase login
npx firebase deploy --only firestore:rules,firestore:indexes --project <dev-id>
npx firebase deploy --only firestore:rules,firestore:indexes --project <prod-id>
```
Wait for the indexes to finish building (Firestore → Indexes) before the smoke test.

### B4. Google Cloud console (per project) — restrict the browser API key
APIs & Services → Credentials → the "Browser key" of the Firebase project:
1. Application restrictions: **HTTP referrers**. Add `https://<prod-domain>/*` (prod project), `https://<project>-*.vercel.app/*` (dev project, previews), `http://localhost:3000/*` (dev project only).
2. API restrictions: **Restrict key** to Identity Toolkit API, Token Service API, Cloud Firestore API.
3. Re-test sign-in after saving; changes can take a few minutes.

### B5. Vercel dashboard
1. Add New Project → import the GitHub repo; framework Next.js (auto), default build command, Node 20+.
2. Settings → Environment Variables:
   - `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`.
   - **Production** scope: `5edma-prod` values. **Preview** scope: `5edma-dev` values.
   - Do **not** set `NEXT_PUBLIC_USE_FIREBASE_EMULATORS`.
3. Redeploy after any change to env vars (values are inlined at build time).
4. Turn off the Vercel preview toolbar/comments for the project, or the CSP will block `vercel.live` on previews (harmless but noisy).
5. Optional: add the custom domain; then add it to B6 and B4.

### B6. Firebase console — authorized domains
Authentication → Settings → Authorized domains: add the Vercel production domain (and custom domain) to `5edma-prod`; add the preview domain(s) to `5edma-dev`.

### B7. Verify headers (on the Preview URL first)
1. Open https://securityheaders.com with the preview URL (it must be publicly reachable; if Vercel deployment protection blocks it, check headers in DevTools → Network → document → Response Headers instead).
2. Expect all headers from section A present; no `X-Powered-By`.
3. Follow the browser CSP verification in `docs/05-dev/dev-log.md` (TASK-013 entry).

### B8. Production promotion — REQUIRES Andrew's explicit approval
Do not promote or merge to `main` for a production deploy until Andrew has:
1. seen the smoke test (section C) pass on the Preview URL, and
2. said an explicit "yes" to deploy to production.
Then merge to `main` (or promote the Preview deployment in Vercel) and repeat section C on the production URL.

## C. Smoke test (run on Preview, then on the production URL)

Use two browsers or one normal and one private window, and two different email accounts (A and B).

1. Sign up account A (8+ character password). Expected: lands on the classes list. Sign-up with an existing email shows "already in use".
2. Log out and log in again.
3. Create a class. It opens at `/class?c=<id>`.
4. Add members (several, one with an Arabic name) and categories.
5. Take attendance: tick categories beside the names, Save, reload, marks are still there.
6. Open the dashboard: the table matches the attendance; try a category filter.
7. Print to PDF from the dashboard: header and table render, controls hidden.
8. Log out. Back/forward does not show data.
9. Sign up account B. Open account A's class URL (`/class?c=<id of A's class>`): "Class not found". B's class list is empty.
10. PWA: on Chrome (Android or desktop) the install button/prompt appears and the app installs; DevTools → Application → Manifest has no errors and the service worker is activated; offline reload shows the offline page. On iOS Safari: Add to Home Screen.
11. DevTools console during steps 1–9: no "Content Security Policy" violations and no failed (blocked) requests.
12. Firebase console → Authentication → Users: only the test accounts. Delete them from the production project afterwards.

Record the result (date, URL, pass/fail per step) in `docs/06-qa/` or the release notes.

## D. Rollback
Vercel → Deployments → previous good deployment → Promote to Production (instant). Rules rollback: redeploy the previous `firestore.rules` from git.
