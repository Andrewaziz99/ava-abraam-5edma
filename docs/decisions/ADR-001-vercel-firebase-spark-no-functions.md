# ADR-001 — Host on Vercel with Firebase Spark (Auth + Firestore client SDK), no Cloud Functions

- Status: **Proposed** (awaiting Andrew plan approval) · Date: 2026-11-30 · Author: architect
- Supersedes: the hosting and Cloud Functions parts of `docs/01-sales/solution-outline.md` (Firebase App Hosting, Functions, server-side PDF).

## Context
Andrew wants v0.1 kept "very simple", easy to deploy on Vercel, and on the Firebase **Spark (free)** plan only. Cloud Functions and App Hosting need the Blaze plan. Scope (SRS v1.0) is plain CRUD plus a per-class dashboard for one owner. There is no sharing, no server PDF and no notifications. The data per servant is small (about 100 members × 10 categories × 1 year).

## Decision
- **Next.js (App Router, TS) + Tailwind + next-intl** deployed on **Vercel** via Git integration. There is no server-side data access, no Admin SDK and no server secrets.
- **Firebase Auth (email/password) and Firestore through the web client SDK**, straight from the browser, on Spark. Firestore security rules (owner-only, `ownerUid == request.auth.uid`, tested in the emulator) are the security boundary.
- Cascades (member/category delete) and dashboard aggregation run **on the client** with batched writes and range queries.
- PDF is produced by **browser print** with a print stylesheet.
- Rules and indexes are deployed with `firebase deploy` from a dev machine. There is a separate Spark project for dev/preview and for prod.

## Consequences
- Positive:
  - Zero hosting and DB cost.
  - One-click Vercel deploys and PR previews.
  - Almost no backend code to maintain or secure.
  - Fits the about 56 h plan.
- Negative / accepted:
  - Logic the rules cannot express runs on the client: category-name uniqueness, and multi-batch cascades that are not atomic. A partial cascade can leave orphan marks, which the aggregation ignores and a retry finishes.
  - No managed backups on Spark.
  - Free-tier quotas (50k reads / 20k writes per day) are ample for one church.
  - CSP needs `'unsafe-inline'` for scripts (no nonce middleware).
  - The Vercel Hobby plan is non-commercial only, which is fine for Andrew's own project. Use Pro otherwise.
- Revisit when: class sharing or admin roles arrive, server-side PDF is needed, or the client needs scheduled or trusted server logic. Then consider Blaze + Functions, or Next.js route handlers with the Admin SDK.

## Alternatives considered
- Firebase App Hosting + Functions (solution outline): needs Blaze and gives more infra than v0.1 needs.
- Next.js server actions with the Admin SDK on Vercel: works on Spark, but adds a service-account secret and a second authorization layer. Not needed for owner-only CRUD.
- Supabase/Postgres: not the agency default for this scope, and it adds RLS and migrations work.
