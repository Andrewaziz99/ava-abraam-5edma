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

Emulators (optional, needs Java 21): `npx firebase-tools emulators:start` (Auth 9099, Firestore 8080), and set `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true` in `.env.local`.

## Deploy to Vercel

1. Vercel → Add New Project → import this GitHub repo (Next.js is auto-detected; keep defaults).
2. Settings → Environment Variables: set the four `NEXT_PUBLIC_FIREBASE_*` values (prod project for Production, dev project for Preview). Never set `NEXT_PUBLIC_USE_FIREBASE_EMULATORS`. Redeploy after changes.
3. Firebase console → Authentication → Authorized domains: add the Vercel domain(s).
4. Deploy rules/indexes from a dev machine: `npx firebase-tools deploy --only firestore:rules,firestore:indexes --project <id>`.

PRs get Preview deployments; `main` deploys to Production (only after approval).
