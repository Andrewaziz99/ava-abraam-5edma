# Project State

client: Andrew Michel
project: 5edma · intake REQ-261129-G9QX
client_language: ar+en
current_phase: development (Sprint 1)
last_updated: 2026-12-01

| # | Phase | Owner agent | Status | Artifact(s) | Gate 🔒 |
|---|-------|-------------|--------|-------------|---------|
| 0 | Discovery | discovery | done (2026-11-30) · Go-with-conditions, BANT+ 12/18 | docs/00-discovery/discovery-brief.md, docs/00-discovery/discovery-call-questions.md | – |
| 1a | Business analysis | business-analyst | done (2026-11-30) · MVP = D-01…D-10 + 3 BA-proposed safeguards (join code, privacy notice/consent, member erasure); assumptions A-01…A-10 pending Q-00/Q-01/Q-07 | docs/01-sales/business-analysis.md | – |
| 1b | Solution & estimate | solution-architect | done (2026-11-30) · Next.js + next-intl (RTL) + Firebase Auth/Firestore/Functions; PDF = browser print (v0.1), server Chromium (v1.0). Thin MVP v0.1 ≈ 15–18 person-days (146 h incl. 20% buffer; range 9–24 d) → Sat 5 Dec feasible only with conditions, Thu 3 Dec not feasible. Realistic v1.0 ≈ 31–37 person-days (296 h; range 19–48 d) → ~3 weeks, prod ~17–19 Dec | docs/01-sales/solution-outline.md, docs/01-sales/estimate.md | – |
| 1c | Proposal | account-manager | skipped (Andrew, 2026-11-30: skip sales/pre-sales) | – | n/a |
| 2 | Requirements | requirements-analyst | done (2026-11-30), awaiting Andrew scope sign-off · SRS v1.0: 31 REQ, 6 NFR, 10 BR, 14 US; 3 non-blocking OQs (password reset, class rename/delete, cascade delete) | docs/02-requirements/srs.md (Arabic scope summary on top = sign-off doc; traceability §8), docs/02-requirements/user-stories.md | Client scope sign-off ✅ approved 2026-11-30 |
| 3 | UX/UI design | ux-ui-designer | done, awaiting Andrew design approval (2026-11-30) · 6 screens SCR-001…006 (login/signup, my classes, class detail members+categories, attendance, dashboard, print/PDF); Tailwind + shadcn/ui, Cairo font, indigo primary, AA-checked tokens, RTL rules; 3 non-blocking confirms in §9; SCR column filled in srs.md §8 | docs/03-design/design-spec.md (Arabic summary on top = approval doc) | Client design approval ✅ approved 2026-12-01 |
| 4 | Architecture & plan | architect | done, awaiting Andrew plan approval (2026-11-30) · Next.js on Vercel + Firebase Spark (Auth + Firestore client SDK, no Functions); 2 sprints, 13 tasks, 56 h (≤60 h target, v0.1 ~2026-12-05) | docs/04-architecture/architecture.md, docs/04-architecture/tasks.md, docs/decisions/ADR-001-vercel-firebase-spark-no-functions.md | Andrew approves plan ✅ approved 2026-12-01 |
| 5 | Development | developer | in progress · TASK-001 scaffold + CI files written (2026-12-01) but **unverified**: no shell in the dev session, so npm install/lint/typecheck/test/build were not run. The folder is not a git repo yet. Needs a verify run + lockfile commit, a Firebase dev project and a Vercel link (manual, Andrew). TASK-002 i18n (next-intl, NEXT_LOCALE cookie, default ar), RTL shell, Cairo font, dates.ts + tests and 6 UI primitives + LanguageSwitch written (2026-12-01), also **unverified** (no shell; adds dep `next-intl`). TASK-004 Firestore rules (owner-only, default deny, immutable ownerUid, field/length/type validation, class update/delete denied, future-date check with documented fallback) + 2 composite indexes + emulator tests in tests/rules (`npm run test:rules`, wired into CI) written (2026-12-01), **unverified**: no shell, so the tests were not run. Adds deps `firebase`, `@firebase/rules-unit-testing`, `firebase-tools`. Deploy to dev is pending (manual, Andrew; command in README/dev-log). TASK-003 Firebase init + auth (lazy client init, memory-only Firestore cache, emulator flag, AuthProvider, (app) guard + header with Log out, Login/Sign-up, errors.ts, validation.ts, config-missing message) written (2026-12-01), **unverified**: no shell, nothing run. Also: Firestore future-date margin changed from +1 day to +3 h (agreed with Andrew). TASK-005 classes (create dialog with trim 1-60 validation, Collator-sorted own-classes list with empty/loading/error states, class hub at /classes/[classId] with links to Members/Categories/Attendance/Dashboard placeholders, permission-denied or missing = "Class not found", lib/names.ts + tests) written (2026-12-01), **unverified**: no shell, nothing run | code, docs/05-dev/dev-log.md | – |
| 6 | QA | qa-tester | test cases written (2026-12-01) · 63 TCs (P1 42 / P2 17 / P3 4; 26 automated), traced to US/REQ; TC column filled in srs.md §8; no tests run yet | docs/06-qa/test-plan.md, docs/06-qa/test-cases.md | QA Go |
| 7 | Release | release-manager | not started | docs/07-release/* | Prod deploy approved |
| 7b | Portfolio demo | release-manager | not started | docs/07-release/portfolio-demo.md | Client permission |
| 8 | Support | support-engineer | not started | docs/08-support/* | – |

## Open decisions
- (solution-architect) Firestore region (europe-west1 vs me-central1/2; PDPL cross-border) + who owns the Firebase billing account; accept browser "Save as PDF" for v0.1; pre-approve the cut list (estimate.md §5); class sharing = invite code (v0.1) vs directory + approval (Q-01).
- Q-00 (Andrew): client name matches agency owner. Real external client, internal/test, or own church project? Paid / pro-bono / portfolio? IP owner?
- Deadline "end of this week" (~2026-12-03/05): accept thin MVP (D-01…D-10) + same-day approvals, or move the date?
- Scope boundary: single church vs multi-church; servant-only roles vs service-secretary/admin role.
- BA: approve the 3 BA-proposed MVP safeguards (BA-01 join code, BA-02 privacy notice + consent, BA-03 member erasure). Accept print-to-PDF as a fallback if the Arabic PDF spike fails.
- Data: minors + religious context = sensitive under Egypt PDPL 151/2020. Confirm data fields, guardian consent, hosting location.

## Approvals log
| Date | Gate | Approved by | Note |
|------|------|-------------|------|
| 2026-11-30 | Scope decisions | Andrew | Q-01: single church. Keep it very simple: DROP BA-01 (join code), BA-02 (privacy notice/consent checkbox), BA-03 (special erasure handling). MVP = client-stated D-01…D-10 only, minimal screens. |
| 2026-11-30 | Sales/proposal gate | Andrew | Skip sales & pre-sales for REQ-261129-G9QX; go straight to product → design → engineering → operations. Andrew is the client (Q-00 answered: internal/own project, no proposal or pricing). |
| 2026-11-30 | Scope sign-off (SRS v1.0) | Andrew | Approved. Keep it "very simple". OQs resolved with SRS defaults: no password reset, no class rename/delete, member/category delete cascades after confirm. Hosting constraint: must deploy easily on **Vercel** (Next.js on Vercel + Firebase Auth/Firestore client SDK; avoid Cloud Functions/Blaze plan unless essential). |
| 2026-12-01 | Design + architecture/plan approval | Andrew | Approved design-spec (defaults: indigo OK, native date picker, add unsaved-changes warning) and 13-task/56 h plan. Firestore region = **europe-west1**. Development may start. Production deploy still needs Andrew's explicit yes. |
