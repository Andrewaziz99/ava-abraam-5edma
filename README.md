# 5edma

Class attendance tracker for church servants. Next.js (App Router, TypeScript, Tailwind) + Firebase Auth/Firestore (Spark plan), hosted on Vercel. See `docs/04-architecture/architecture.md`.

## Setup

Requires Node 20.9+ (CI uses 22).

```bash
npm install
cp .env.example .env.local   # fill in the Firebase web config of the dev project
npm run dev                  # http://localhost:3000
```

Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run format`.

Emulators (optional, needs Java 21): `npx firebase emulators:start` (Auth 9099, Firestore 8080), and set `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true` in `.env.local`.

## Firestore rules

- Rules: `firestore.rules`. Indexes: `firestore.indexes.json` (architecture §3).
- Tests: `npm run test:rules` (needs Java 21; port 8080 free). It starts the Firestore emulator for project `demo-5edma` with `firebase emulators:exec` and runs `tests/rules/*.test.ts`. CI runs the same script.
- Deploy rules + indexes to the dev project (manual, from a dev machine, after `npx firebase login` and after replacing the `dev` alias in `.firebaserc` with the real project ID):

  ```bash
  npx firebase deploy --only firestore:rules,firestore:indexes --project dev
  ```

## Deploy to Vercel

Manual checklist (details and smoke test: `docs/07-release/deploy-checklist.md`). Use two Firebase projects: `5edma-dev` (Preview) and `5edma-prod` (Production).

1. Firebase console (each project): enable Authentication → Email/Password and email enumeration protection; create Firestore in production mode (same location for both); register a Web app and copy its config.
2. Deploy rules and indexes from a dev machine (after `npx firebase login`, with real project IDs in `.firebaserc`): `npx firebase deploy --only firestore:rules,firestore:indexes --project <id>`.
3. Vercel → Add New Project → import this GitHub repo (framework Next.js, keep defaults).
4. Vercel → Settings → Environment Variables: set `NEXT_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_APP_ID` for **Production** (prod project) and for **Preview** (dev project). Never set `NEXT_PUBLIC_USE_FIREBASE_EMULATORS`. Redeploy after any change (values are inlined at build time).
5. Firebase console → Authentication → Settings → Authorized domains: add the Vercel domain(s) (prod domain to the prod project, preview domain to the dev project).
6. Google Cloud console → APIs & Services → Credentials: restrict each project's browser API key by HTTP referrer (your domains and `http://localhost:3000/*` for dev) and by API (Identity Toolkit, Token Service, Cloud Firestore).
7. Open the deployed URL and check the headers at securityheaders.com; with DevTools open, confirm there are no "Content Security Policy" errors in the console while using the app.
8. Smoke test: sign up, create a class, add members and categories, take attendance, open the dashboard, print to PDF, log out, check that a second account cannot see the first account's data, and install the PWA.
9. Promote to Production only after Andrew's explicit approval.

PRs get Preview deployments; `main` deploys to Production (only after approval). Security headers and the CSP live in `next.config.ts`; CI (`.github/workflows/ci.yml`) runs lint, typecheck, unit tests, rules tests, build and `npm audit`.
