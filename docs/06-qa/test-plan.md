# 5edma — Test Plan v0.1

Version 1.0 · 2026-12-01 · Owner: qa-tester · Inputs: SRS v1.0, user-stories v1.0, design-spec (approved 2026-12-01), tasks.md v1.0

## 1. Scope
- **In:** REQ-001…031, NFR-001…006, BR-01…10, US-001…014, screens SCR-001…006 (Next.js on Vercel + Firebase Auth/Firestore).
- **Out:** what SRS §1 excludes (password reset, class rename/delete, sharing, offline mode, server PDF). Formal load testing is also out; NFR-004 gets a sanity check only.

## 2. Test levels and tooling
| Level | What | Tool | Auto/Manual | Owner |
|-------|------|------|-------------|-------|
| Unit | `lib/dates.ts` (todayCairo, DD/MM/YYYY, 0–9 digits), `lib/dashboard.ts` aggregate (BR-06), `lib/errors.ts` mapping, name validation | Vitest | Auto (CI) | developer, with QA review |
| Security rules | Firestore rules for every collection: owner CRUD, other user and anonymous denied, foreign ownerUid, immutable ownerUid, field validation, future date | `@firebase/rules-unit-testing` + emulator | Auto (CI) | developer (TASK-004), QA review |
| E2E (critical paths) | Sign up → create class → add members → add category → take attendance → re-edit → dashboard counts; auth guard; 2-account isolation via URL | Playwright against the emulator (Chromium + WebKit + mobile viewport 360×740) | Auto (CI, optional in Sprint 1) | qa-tester |
| Manual | Everything in test-cases.md marked **M**: print/PDF preview, RTL visual checks, real devices, offline, a11y, exploratory | Real devices + DevTools | Manual | qa-tester |

Automated E2E is limited to TC tagged **A** in test-cases.md. Print dialogs, PDF page breaks, visual RTL quality and real-device checks stay manual.

## 3. Environments and matrix
| Env | Browsers / devices | Locales |
|-----|--------------------|---------|
| Chrome desktop (latest), Windows | full pass | ar RTL + en LTR |
| Android Chrome (latest), mid-range phone, 360 px | full pass (primary mobile flow = attendance) | ar + en |
| iOS Safari (iOS 17+), iPhone | full pass | ar + en |
| Firefox desktop (latest) | smoke + P1 | ar |
| Edge desktop (latest) | smoke + P1 | ar |
| Samsung Internet (NFR-005) | smoke only | ar |

- Every screen is checked at **360 px** in both locales.
- Targets: Vercel preview per PR (Firestore `5edma-dev`). Then the prod URL for the final smoke test, after Andrew approves the deploy.
- Test data: two accounts, **S1** and **S2**. S1 has a class with 60 members (long Arabic names, mixed ar/en names, and one 80-char name), 4 categories, and about 1 month of sessions.

## 4. Entry criteria (per task)
- Task PR merged to a preview, CI green (lint, typecheck, vitest, rules tests, build, `npm audit`).
- dev-log entry exists with the preview URL. Strings exist in both `ar.json` and `en.json`.

## 5. Exit criteria (release v0.1)
- 100% of P1 TCs pass. 95% or more of P2 TCs pass, and each failure has a bug filed.
- **No open Critical/High bugs** (unless Andrew accepts the risk in writing).
- Rules test suite green. The 2-account isolation check passes on the prod URL.
- `npm audit --audit-level=high` reports 0 high/critical findings. The secrets scan is clean. securityheaders.com grade is A or better.
- Release readiness report written (`release-readiness-0.1.0.md`).

## 6. Security checks (NFR-001)
| Check | How | Auto/Manual |
|-------|-----|-------------|
| Firestore isolation, 2 accounts | Rules unit tests (CI). Then manually on preview and prod: S2 opens S1's class URL → "Class not found". From the S2 browser console, `getDoc`/`getDocs` on S1's class, members, categories and sessions → `permission-denied`. | Auto + Manual |
| Write tampering | From the console, as S1: create a class with `ownerUid` = S2, change `ownerUid`, add extra keys, use a future date, send non-bool marks, update or delete a class → all denied | Auto (rules tests) + spot check |
| Unauthenticated access | Logged out: open `/classes`, `/class?c=<id>` → redirect to Login. Anonymous Firestore read → denied. | Auto (E2E) + rules |
| Secrets in repo | `git grep -iE "api[_-]?key|secret|password|private_key"`. Check that `.env*` is git-ignored except `.env.example`. Firebase web config is public by design, but the API key must be referrer-restricted (TASK-013). | Manual |
| Security headers | securityheaders.com + `curl -I` on preview/prod: CSP, HSTS, X-Content-Type-Options, Referrer-Policy, frame-ancestors/X-Frame-Options, Permissions-Policy | Manual |
| Dependencies | `npm audit --audit-level=high` (CI and before release) | Auto |
| Injection / XSS | Member, class and category names such as `<img src=x onerror=alert(1)>` and `"><script>` render as text in the UI, the dashboard and print | Manual |
| Auth | Generic login error. Firebase email-enumeration protection enabled. Back after logout shows no data. | Manual |

## 7. Non-functional checks
- **Accessibility (NFR-006):** labelled inputs, keyboard-only path through all flows, visible focus, contrast ≥ 4.5:1 (DevTools/axe), touch targets ≥ 44 px, 200% zoom usable.
- **RTL/i18n (NFR-002):** mirrored layout, `dir="auto"` names, no hard-coded strings (grep JSX for Arabic/English literals), DD/MM/YYYY, 0–9 digits.
- **Performance (NFR-004):** Lighthouse mobile on the preview. Attendance save for 100 members < 2 s. Dashboard for 1 year of data < 3 s (DevTools 4G throttling).

## 8. Reporting
Per task: `docs/06-qa/reports/TASK-###-qa.md`. Bugs: `docs/06-qa/bugs/BUG-###.md`. Release: `docs/06-qa/release-readiness-0.1.0.md`.
