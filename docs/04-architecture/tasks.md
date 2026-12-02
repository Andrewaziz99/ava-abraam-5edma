# 5edma — Delivery Plan v0.1

Version 1.0 · 2026-11-30 · Status: **awaiting Andrew plan approval**
Architecture: `architecture.md`. Screens: per `docs/03-design/design-spec.md` (SCR IDs to be added when the design is approved).
Team: Andrew (dev A) and a second developer (dev B). **Total: 56 h, 13 tasks.** That is about 28 h each, or 3.5 working days in parallel, so v0.1 can land around **Sat 2026-12-05** if the plan is approved Mon/Tue and the design arrives by Tue.

Every task's DoD also includes:
- lint and typecheck clean, CI green
- all strings in `messages/ar.json` and `messages/en.json`
- works in ar (RTL) and en (LTR) at 360 px
- PR on `feat/TASK-###-slug` with conventional commits
- dev-log entry

## Sprint 1 — Mon 30 Nov → Wed 2 Dec · goal: skeleton + auth + classes + members on a Vercel preview (demo: sign up → create class → add members)

**TASK-001 · Project scaffold + CI** · deps: – · est: **3 h** · dev A · status: **Implemented, unverified (commands not run; see dev-log)**
- Implements: NFR-001 (no secrets), NFR-002 base · Stories: –
- Notes:
  - `create-next-app` (TS, App Router, Tailwind, ESLint, `src/`), plus Prettier and Vitest.
  - Folder structure per architecture §5.
  - `.env.example` and a `.gitignore` covering `.env*` except the example.
  - `firebase.json` and `.firebaserc` with emulators.
  - `.github/workflows/ci.yml`: lint → typecheck → vitest → rules tests → build → `npm audit --audit-level=high`.
  - Connect the repo to Vercel so PRs get previews.
- Acceptance: a clean clone runs with `npm i && npm run dev`, CI is green, the Vercel preview builds, and the README has setup steps.

**TASK-002 · i18n, RTL shell and UI primitives** · deps: TASK-001 · est: **5 h** · dev B · status: **Implemented, unverified (commands not run; see dev-log)**
- Implements: REQ-029, REQ-030, REQ-031, NFR-002, NFR-006 · Stories: US-014
- Notes:
  - next-intl without routing, using a `NEXT_LOCALE` cookie (default `ar`).
  - Root layout sets `<html lang dir>`. Add the `setLocale` server action and a `LanguageSwitch` component.
  - `lib/dates.ts` (`todayCairo`, `formatDate` DD/MM/YYYY, Western digits) with unit tests.
  - Self-hosted Arabic and Latin fonts via next/font.
  - Primitives per design-spec: Button, TextField, ConfirmDialog, Toast, EmptyState, PageHeader. Use logical CSS only (`ms-`/`me-`/`start`/`end`).
- Acceptance:
  - A first visit shows Arabic RTL.
  - Switching to English persists after reload.
  - Dates show as DD/MM/YYYY with 0–9 digits in both languages.
  - Focus is visible and touch targets are at least 44 px.

**TASK-003 · Firebase init + auth (sign up, log in, log out, guard)** · deps: TASK-001, TASK-002 · est: **5 h** · dev A · status: **Done (pending review/QA); implemented, unverified (no shell: lint, typecheck, tests, build and the auth flow were not run; see dev-log)**
- Implements: REQ-001…005 · Stories: US-001, US-002, US-003
- Notes:
  - `lib/firebase.ts` (`initializeAuth` with `browserLocalPersistence`, memory-only Firestore cache, emulator flag).
  - `AuthProvider`, and an `(app)/layout.tsx` guard that redirects to `/login`.
  - Login and Sign-up pages with client validation (email format, password of at least 8).
  - `lib/errors.ts` maps error codes. Login shows one generic credential message.
  - Logout in the top bar uses `router.replace('/login')`.
- Acceptance:
  - All scenarios of US-001, US-002 and US-003 pass, including: wrong password shows a generic message, `/classes` while logged out redirects to Login, and Back after logout shows no data.

**TASK-004 · Firestore rules + indexes + emulator tests** · deps: TASK-001 · est: **5 h** · dev B · status: **Implemented, unverified (rules tests not run; deploy to dev pending, manual by Andrew; see dev-log)**
- Implements: REQ-008, NFR-001 (BR-02) · Stories: US-005 (direct access blocked)
- Notes:
  - Finalise `firestore.rules` and `firestore.indexes.json` from architecture §3.
  - Tests in `tests/rules/` use `@firebase/rules-unit-testing` against the emulator. Cover each collection:
    - The owner can do the CRUD allowed by SRS §2.
    - Another user is denied read/list/write.
    - An unauthenticated user is denied.
    - Creating with a foreign `ownerUid` or in a foreign class is denied.
    - Changing `ownerUid` is denied.
    - Bad lengths, extra keys, a future date, non-bool marks, and a wrong session ID format are all denied.
    - Class update/delete is denied.
    - `getDoc` on a missing own session is allowed.
  - Confirm that the `validDate` int-slice check works. If not, use the documented fallback.
  - Deploy the rules and indexes to `5edma-dev`.
- Acceptance: the rules test suite passes in CI, and the rules and indexes are deployed to dev.

**TASK-005 · Classes: create + list + class hub** · deps: TASK-003, TASK-004 · est: **4 h** · dev A · status: **Done (pending review/QA), unverified (commands not run; see dev-log)**
- Implements: REQ-006, REQ-007, REQ-008 (UI side) · Stories: US-004, US-005
- Notes:
  - `lib/data/classes.ts`: create, list with `where ownerUid`, and get.
  - `/classes` list is Collator-sorted, with an empty state and a create form (trim, 1–60 characters).
  - `/classes/[classId]` hub links to Members, Categories, Attendance and Dashboard.
  - `permission-denied` or a missing class shows a "Class not found" state.
- Acceptance: US-004 and US-005 scenarios pass, including the S2 URL access test.

**TASK-006 · Members: add, list, rename, delete (cascade)** · deps: TASK-005 · est: **5 h** · dev B · status: **Done (pending review/QA), unverified (commands not run; see dev-log)**
- Implements: REQ-009…012, BR-08, BR-10 · Stories: US-006, US-007
- Notes:
  - `lib/data/members.ts`.
  - Locale-aware sort. Duplicate names are allowed.
  - Inline rename. Delete goes through ConfirmDialog, then the cascade from architecture §3: remove `marks.<id>` from sessions in batches of 450 or fewer, then delete the member.
  - Empty state.
- Acceptance: US-006 and US-007 scenarios pass. After a delete, the member is absent from Attendance and Dashboard (re-verify once TASK-008/010 land).

## Sprint 2 — Thu 3 Dec → Sat 5 Dec · goal: categories, attendance, dashboard, PDF, production-ready (demo: full v0.1 flow on the prod URL)

**TASK-007 · Categories: add, rename, delete (cascade)** · deps: TASK-005 · est: **4 h** · dev A · status: **Done (pending review/QA), unverified (commands not run; see dev-log)**
- Implements: REQ-013, REQ-014, REQ-015, BR-03, BR-08 · Stories: US-008, US-009
- Notes:
  - `lib/data/categories.ts`.
  - Uniqueness check is trimmed and case-insensitive (`toLocaleLowerCase`) against the loaded list.
  - Delete goes through ConfirmDialog, then batch-deletes sessions `where categoryId == id`, then deletes the category.
- Acceptance: US-008 and US-009 scenarios pass. After a rename, dashboard counts are unchanged under the new name.

**TASK-008 · Attendance: take + edit session** · deps: TASK-006, TASK-007 · est: **7 h** · dev A · status: **Done (pending review/QA), unverified (commands not run; see dev-log)**
- Implements: REQ-016…021, BR-04, BR-05, BR-07 · Stories: US-010, US-011
- Notes:
  - Pickers: category and date. The date defaults to `todayCairo()` and uses `max=today`.
  - `getDoc(categoryId_date)`: if it exists, load the marks. Otherwise every current member defaults to absent. Members added after the session show as absent and unsaved.
  - Toggle list for the mobile-first primary flow. Save is one `setDoc` with all current members.
  - On success show a Toast. On failure show an error and keep the marks.
  - If there are no members or no categories, show a message with links instead of the list.
- Acceptance:
  - US-010 and US-011 scenarios pass, including offline save failure keeping the marks.
  - Re-saving the same class × category × date produces one document.
  - Saving 100 members takes under 2 s.

**TASK-009 · Dashboard aggregation (pure fn + unit tests)** · deps: TASK-001 · est: **3 h** · dev B · status: **Done (pending review/QA), unverified (commands not run; see dev-log)**
- Implements: REQ-024, REQ-025, BR-06 · Stories: US-012
- Notes: `lib/dashboard.ts` `aggregate(members, sessions, locale)` → rows + sessionCount, per architecture §4.
- Acceptance: Vitest covers:
  - 3 present / 1 absent → 75%
  - no records → "–"
  - rounding
  - unknown member IDs ignored
  - a member added later is not penalised
  - Arabic sort order

**TASK-010 · Dashboard UI: filters + table** · deps: TASK-006, TASK-007, TASK-009 · est: **5 h** · dev B · status: **Done (pending review/QA), unverified (commands not run; see dev-log)**
- Implements: REQ-022…026 · Stories: US-012
- Notes:
  - Filters: From/To (default 1st of month → today, Cairo) with a From ≤ To check that skips the query. Category select defaults to "All categories".
  - Run the query per architecture §4 and show the session count.
  - The table scrolls inside its container at 360 px.
  - With no sessions, show the empty state and disable Export PDF.
- Acceptance: US-012 scenarios pass. One year of data (100 members, 10 categories) renders in under 3 s.

**TASK-011 · PDF export via print stylesheet** · deps: TASK-010 · est: **3 h** · dev B · status: **Done (pending review/QA), unverified (commands not run; see dev-log)**
- Implements: REQ-027, REQ-028 · Stories: US-013
- Notes:
  - The "Export PDF" button calls `window.print()`.
  - Print-only header: app name, class, category, range, print date (DD/MM/YYYY).
  - `print:hidden` on nav and buttons.
  - `thead { display: table-header-group }`, no scroll container in print, A4 margins via `@page`.
- Acceptance:
  - US-013 scenarios pass in Chrome desktop, Android Chrome and iOS Safari: Arabic RTL, English LTR, and 60 members spanning pages with the header repeated.

**TASK-012 · RTL / mobile / a11y polish vs design-spec** · deps: TASK-008, TASK-010 · est: **3 h** · dev A
- Implements: NFR-002, NFR-003, NFR-005, NFR-006 · Stories: all (common edge cases)
- Notes: Check against design-spec at 360 px:
  - Long names truncate.
  - Mixed Arabic/English names render correctly (`dir="auto"` on name cells).
  - Contrast and labels.
  - Keyboard path.
  - Check Samsung Internet, Safari, Firefox and Edge.
- Acceptance: no horizontal scroll except the dashboard table, no hard-coded strings (grep check), and issues found are fixed or logged.

**TASK-013 · Vercel deploy readiness (prod)** · deps: TASK-004, TASK-011, TASK-012 · est: **4 h** · dev A
- Implements: NFR-001 (ASVS L2 config), NFR-004 · Stories: –
- Notes:
  - Security headers and CSP in `next.config.ts` (architecture §7), verified on the preview.
  - Create `5edma-prod` (Spark, chosen region).
  - Enable Email/Password and enumeration protection.
  - Deploy rules and indexes to prod.
  - Set Vercel Production and Preview env vars.
  - Add authorized domains.
  - Restrict the API keys by referrer and API.
  - `npm audit` clean.
  - README "Deploy" section per architecture §8.
  - Run the smoke test on the Vercel URL.
- Acceptance:
  - The smoke test (architecture §8, step 6) passes on the prod URL.
  - securityheaders.com grade is A or better.
  - The second-account isolation check passes.
  - 🔒 The production promotion waits for Andrew's approval.

## Suggested lanes
| Day | Dev A (Andrew) | Dev B |
|-----|----------------|-------|
| Mon/Tue | 001 → 003 → 005 | 002 → 004 → 009 |
| Wed | 007 | 006 |
| Thu | 008 | 010 |
| Fri | 012 | 011 |
| Sat | 013 + QA fixes | QA fixes |

## REQ → TASK traceability
| REQ | TASK | REQ | TASK |
|-----|------|-----|------|
| REQ-001…005 | 003 | REQ-016…021 | 008 |
| REQ-006, 007 | 005 | REQ-022, 023, 026 | 010 |
| REQ-008 | 004, 005 | REQ-024, 025 | 009, 010 |
| REQ-009…012 | 006 | REQ-027, 028 | 011 |
| REQ-013…015 | 007 | REQ-029…031 | 002 |
| NFR-001 | 001, 004, 013 | NFR-002/003/005/006 | 002, 012 |
| NFR-004 | 008, 010, 013 | | |

Every US-001…US-014 maps to at least one TASK. Estimate gap: none. 56 h is under the 60 h target and well under the solution-architect thin-MVP figure (146 h), thanks to the Andrew-approved simplifications (no Functions, no sharing, no consent, browser print). There is no buffer beyond the ~4 h of headroom, so a slip in design-spec delivery or in TASK-008 goes straight into the date.
