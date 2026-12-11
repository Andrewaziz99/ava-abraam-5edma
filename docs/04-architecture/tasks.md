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
  - The class hub (`/class?c=<id>` since TASK-019; was `/classes/[classId]`) links to Members, Categories, Attendance and Dashboard.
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

**TASK-012 · RTL / mobile / a11y polish vs design-spec** · deps: TASK-008, TASK-010 · est: **3 h** · dev A · status: **Done (pending review/QA), unverified (commands not run; real-device check open, see dev-log)**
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
- Status: **Code and docs part done (pending review)**, 2026-12-03: headers/CSP, CI audit split, README and `docs/07-release/deploy-checklist.md`. **Manual part open (Andrew)**: Firebase/Vercel/Google Cloud steps, browser CSP check, smoke test, production approval. See dev-log "TASK-013".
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

---

# CR-004 — Offline-first with automatic sync (added 2026-12-02, plan v1.1)

Decision record: `docs/decisions/ADR-002-offline-first.md`. Requirements: SRS v1.4 REQ-036…044, NFR-008. User stories: US-016… (the analyst is adding the offline stories; where `US-016+` appears below, replace it with the exact IDs from `user-stories.md`).
Status of the plan: **approved by Andrew 2026-12-03 (D1 staged release, D2 fixed URLs, D3 rejected-after-restart gap accepted); RE-PLANNED 2026-12-09 (plan v1.2) against the code as of v0.1.1. v0.1 is live (2026-12-07); v0.2 = this section.** The re-plan changes estimates and scope (+11.5 h), so Andrew must confirm it (decisions D4 to D6 in `ADR-002` "Revision 2026-12-09").
All CR-004 tasks use the same Definition of done as above, plus: no data-layer promise is awaited for the UI; new strings in ar and en; works with the Firestore emulator and with the Network set to Offline in DevTools.
Note: TASK-001…011 and the CRs were written without a shell and were **never run** in the dev sessions; v0.1 was built and deployed by Andrew, but **v0.1.1 (BUG-001…013 fixes) was again written without a shell and is unverified**. TASK-014 starts with a verify run (install, lint, typecheck, test, build, rules tests, audit); if it finds problems, that time is not included in the estimates below.

## Re-plan 2026-12-09 (plan v1.2): what changed and how to run it

Changes since the 2026-12-02 plan that this section now accounts for (details and conflicts: ADR-002 "Revision 2026-12-09"): CR-005 (`saveSessions(classId, uid, date, sessions: Record<categoryId, Marks>)`, attendance grid reads sessions of ALL categories with N parallel `getDoc`), CR-006 (floating install button), TASK-019 done (class URLs fixed), client-side iOS PDF export (lazy `html2canvas` + `jspdf`), v0.1.1 (unsaved-changes guard, TEMPORARY offline guard `write-timeout.ts` / `use-online.ts` / `OfflineNotice.tsx`, `/sw.js?v=<NEXT_PUBLIC_BUILD_ID>`, logout by hard navigation, date text, CSP already containing `worker-src`/`manifest-src`).

**New total for v0.2 (remaining work): 60.5 h** (62.5 h if Andrew chooses offline PDF, D4). The old plan was 49 h remaining after TASK-019 (53 h with it): **+11.5 h**. Contingency 15%: 9 h, so **about 70 h with contingency**.

| Task | Old | New | Why |
|------|-----|-----|-----|
| TASK-014 baseline + shell spike + cache switch | 4 | **6** | v0.1.1 + PDF libs + CSP are unverified; spike is two-level (HTML, then CSS for fonts), must also check `/` redirect, `Vary`, lazy chunks |
| TASK-015 sync core | 5 | **6** | adds a "data changed" counter that pages refetch on (rollbacks, acks) and the sync state used by attendance |
| TASK-016 data layer | 6 | **8** | `saveSessions` map semantics + removal of the 15 s race / `confirmPendingSave`, attendance page `onSave`, N `getDoc` replaced by one query, removal of `withWriteTimeout` from the three data files |
| TASK-017 offline behaviour review | 5 | **5.5** | + PDF "needs a connection" hint; unsaved-guard / pending-state check; language switch |
| TASK-018 sync status UI | 5 | **5** | placement changed (strip under the header, not a pill inside it); iOS-not-installed nudge reuses the install button |
| TASK-019 fixed class URLs | 4 | **0 (done)** | 4 h already spent |
| TASK-020 service worker | 6 | **7** | 8 documents (+`/` alias), two-level scan, `ignoreVary`, atomic install, build-id cache already exists |
| TASK-021 logout / wipe / offline auth | 5 | **6** | unsaved guard + logout confirm interplay, `lastUid` adoption for existing v0.1 users, login-page wipe + hard reload, storage-ready gate |
| TASK-022 automated tests | 6 | **6** | unchanged (includes tests for deleted code removed in TASK-025) |
| TASK-023 device pass | 5 | **6** | + offline PDF behaviour, install button coexistence, v0.1.1 to v0.2 upgrade path |
| TASK-024 CSP, CI, docs, release | 2 | **3** | CSP is verification only now; + changelog, handover, deploy smoke |
| **TASK-025 Remove the temporary offline guard** (new) | – | **2** | delete `write-timeout.ts`, `use-online.ts`, `OfflineNotice.tsx`, `err.offline`, their tests; remove disabled-while-offline logic from 4 UI files |
| TASK-026 Offline PDF libraries (optional, new) | – | **2 (not in the total)** | only if Andrew picks "prefetch" in D4 |
| **Total** | 49 | **60.5** | |

### Recommended order and lanes (2 developers, 6 productive h each per day)
Lane A (dev A): TASK-014 → 015 → 018 → 021 → 024 (docs part) → 023 (with QA).
Lane B (dev B): 016a (reads; starts when the TASK-014 baseline is green, about 2 h in) → 020 (starts when the TASK-014 spike result is in) → 016b (writes; needs TASK-015) → 025 → 017 → 022.

```
h:   0     6        12        18        24        30     35
A:   [014 ][015    ][018   ][021    ][024*][023 (with QA)  ]
B:    [016a ][020       ][016b   ][025][017    ][022        ]
```
Elapsed about 35 working hours: Thu 2026-12-10 start, **about Wed 2026-12-16** (Thu 17 Dec with contingency), assuming Saturday is a working day as in the first plan (without Saturdays: Thu 17 / Fri 18 Dec). Sunday off. Dependencies are in each task; the lanes only follow them.

### Files each task owns (so two developers do not collide)
| Task | Files it edits (exclusive unless noted) |
|------|-----------------------------------------|
| 014 | `src/lib/firebase.ts` (cache switch, probe, storage-ready gate skeleton), scratch scripts, dev-log |
| 015 | new `src/lib/sync/*`, `src/app/(app)/layout.tsx` (mount `SyncProvider` only), `messages/*` namespace `sync.*` |
| 016a | `src/lib/data/*.ts` read functions (`readDocs`/`readDoc`, `getExistingSessions`, warm-up), `src/lib/dashboard.ts` (orphan filter, pure), one line in the dashboard page |
| 016b | `src/lib/data/*.ts` write functions, `src/lib/data/sessions.ts`, `src/app/(app)/class/attendance/page.tsx`, `src/lib/attendance.ts` only if needed. **Does not touch** `errors.ts` or `messages/*` removals (done in 025) |
| 018 | new `src/components/Sync*.tsx`, `src/app/(app)/layout.tsx` (mount the strip; after 015 on the same lane), `messages/*` `sync.*` |
| 020 | `public/sw.js`, `src/lib/pwa.ts`, `tests/unit/pwa.test.ts`, `src/components/ServiceWorkerRegistrar.tsx`, new `src/lib/shell-refresh.ts` (exports `refreshShell()`), `next.config.ts` only if a header is needed. **Does not touch** `LanguageSwitch.tsx` (017 calls `refreshShell()`) |
| 025 | delete `src/lib/write-timeout.ts`, `src/lib/use-online.ts`, `src/components/OfflineNotice.tsx`, `tests/unit/write-timeout.test.ts`; edit `classes/page.tsx`, `CreateClassDialog.tsx`, `class/members/page.tsx`, `class/categories/page.tsx`, `src/lib/errors.ts` (remove `SAVE_UNCONFIRMED_CODE`), `messages/*` (`err.offline`, `att.saveUnconfirmed`), `errors.test.ts`, `messages.test.ts` |
| 017 | the same four pages and dialog as 025 (after it), `class/page.tsx`, `class/dashboard/page.tsx` (banner, PDF hint), `LanguageSwitch.tsx`, `messages/*` namespace `offline.*` |
| 021 | `src/lib/auth.ts`, `src/lib/auth-context.tsx`, `src/components/AppHeader.tsx`, login and signup pages, `src/lib/errors.ts` (`auth/network-request-failed` mapping only), `messages/*` namespace `wipe.*` |
| 022 | `tests/**`, `.github/workflows/ci.yml`, Playwright config (new) |
| 023, 024 | `docs/**`, `README.md` |
| 026 | `src/lib/pdf-export-client.ts`, `class/dashboard/page.tsx` (after 017) |

Rules for the pair: add message keys only inside your own namespace; do not reorder or reformat `messages/*.json`; rebase on `main` before starting each task; `errors.ts` and the dashboard page are the only shared files, and the table above sequences them.

## Sprint 3 (CR-004) · goal: the installed app opens offline, works offline and syncs on reconnect (demo: airplane mode → take attendance and add a member → reconnect → data in Firestore)

**TASK-014 · Verification baseline + app-shell spike + persistent cache switch** · deps: – · est: **6 h** (was 4) · dev A · status: **CODE DONE, UNVERIFIED (2026-12-10; pending review/QA)**: cache switch, probe, storage-ready gate and NFR-008 notice written; baseline and spikes A/B NOT done (no shell), manual checklist in the dev-log for Andrew
- Implements: REQ-036, NFR-008 · Stories: US-016+
- Notes:
  - **Baseline (about 2 h, do first, tell dev B when green):** `npm install` (lockfile now has `html2canvas`, `jspdf`), lint, typecheck, `npm test`, `npm run test:rules`, `npm run build`, `npm audit --omit=dev --audit-level=high` (BUG-012 is still open: record the result, do not fix here). Fix only what blocks the build; log the rest as bugs. v0.1.1 code (unsaved guard, temporary offline guard, `?v=` SW, date text) was never run.
  - **Cache switch:** `src/lib/firebase.ts`: `persistentLocalCache({ tabManager: persistentMultipleTabManager() })` replaces `memoryLocalCache()`; IndexedDB probe (async) with `memoryLocalCache()` fallback; `navigator.storage.persist()` after login. The probe is async but `getFirebase()` is sync and used by every data module: add a module-level `storageReady` promise (browser only) and make `AuthProvider` the only early caller, holding `status: "loading"` until it resolves (pages only call Firestore after `signed-in`). Also leave the hook for the `5edma.wipe` flag (finished in TASK-021). Verify nothing else calls `getFirebase()` early (InstallButton and the registrar do not).
  - **Spike A, data (production build + `next start`, DevTools Offline):** a document fetched online is returned offline by `getDocs`/`getDocFromCache`; a queued `setDoc` survives a reload; a `getDoc` of an uncached doc throws `unavailable`; CR-005's N parallel `getDoc` on an uncached date behave as ADR-002 §1 says (measure the lie-fi delay).
  - **Spike B, shell (this decides option D vs Serwist):** with Chromium save the HTML of the 8 real documents (`/login`, `/signup`, `/classes`, `/class`, `/class/members`, `/class/categories`, `/class/attendance`, `/class/dashboard`) and check: (1) the ADR regex finds every `/_next/static` chunk the pages load when navigating between them (compare with the Network tab); (2) **CSS files must be scanned too** (fonts are `url(...)` inside the Cairo CSS, not in the HTML); (3) `/` answers 307 to `/classes` (must never be stored; aliased in the SW); (4) HTML responses carry `Vary: rsc, next-router-state-tree, ...` (SW must match with `ignoreVary`); (5) the HTML holds no user data and the `lang`/`dir`/messages follow the `NEXT_LOCALE` cookie; (6) total bytes to precache (record KB; flag if above about 3 MB); (7) which chunks are NOT in any HTML: the `html2canvas`/`jspdf` async chunks (feeds D4); (8) soft navigation offline falls back to a hard navigation. Record all results in the dev-log. If (1) or (2) fail, switch TASK-020 to Serwist and tell the architect (+3 h).
- Acceptance: baseline commands pass or the failures are logged; after one online login, reload with Network = Offline shows the classes list from IndexedDB; the spike A and B results are in the dev-log with the go/no-go for option D; the memory fallback shows a notice (NFR-008).

**TASK-015 · Sync core (tracker, journal, provider)** · deps: TASK-014 · est: **6 h** (was 5) · dev A · status: **CODE DONE, UNVERIFIED (2026-12-10; pending review/QA)**: tracker, journal, `useSync`, `SyncProvider`, `clearSyncState`, unit tests written but never run; interface in the dev-log; the emulator acceptance (N 0 to 2 to 0 with `disableNetwork`) is still to be run
- Implements: REQ-038, REQ-039, REQ-042, REQ-043 · Stories: US-016+
- Notes:
  - `src/lib/sync/`: `SyncTracker.track(meta, promise)` (journal in `localStorage`, count N, move rejections to a failed list with a localized reason, retry/discard hooks), connectivity (browser `online`/`offline` plus a sentinel `classes` listener with `includeMetadataChanges`), `waitForPendingWrites()` after each write, on reconnect, on focus and on `visibilitychange`, and `SyncProvider` + `useSync()` state: `online | offline | pending(N) | synced | error`. Mount `SyncProvider` in `(app)/layout.tsx` only.
  - **New:** a `dataVersion` counter in `useSync()` that increases when a tracked write is acknowledged or rejected (local view rolled back) and when `onSnapshotsInSync` fires after a reconnect. Pages use it as an effect dependency to refetch (they use one-shot reads); without it a rolled-back change stays on screen. Pages wire it in TASK-016b (attendance) and TASK-017 (the rest).
  - **New:** the tracker interface (`track(meta, promise)`, `useSync()`) is fixed first and written down in the dev-log in the first hour, so dev B can code 016b against it.
  - The journal and the failed list are cleared by the wipe in TASK-021; expose `clearSyncState()`.
  - Pure parts unit-tested.
- Acceptance: with the emulator and `disableNetwork`, N goes 0 → 2 → 0 and the state returns to "synced"; a rejected write appears in the failed list and bumps `dataVersion`; the journal survives a reload.

**TASK-016 · Data layer: non-blocking writes, cache-aware reads, warm-up, attendance save** · deps: 016a: TASK-014 baseline; 016b: TASK-015 · est: **8 h** (was 6) · dev B
- Implements: REQ-037, REQ-038, REQ-043 · Stories: US-016+
- **Status 016a: Done (pending review/QA), 2026-12-10** (not run: no shell; see dev-log "TASK-016a"). **016b: CODE DONE, UNVERIFIED (2026-12-10; pending review/QA)**: written and re-read without a shell, lint/typecheck/tests/build NOT run; see dev-log "TASK-016b". The temporary guard files still exist on disk (nothing imports them except `tests/unit/write-timeout.test.ts`); deleting them and removing the unused message keys is TASK-025.
- Notes, **016a (reads, about 3.5 h, can start before TASK-015):**
  - `readDocs` / `readDoc` helpers (cache source offline, 4 s fallback online); `getClass`/`getSessionMarks` treat `unavailable` offline as "not saved on this device" (pages show a notice, not "Class not found").
  - **CR-005:** `getExistingSessions` currently runs one `getDoc` per category (up to 10, each may wait about 10 s on a dead network and throws `unavailable` offline for an uncached doc). Replace with ONE query `where ownerUid == uid` + `where date == date` through `readDocs` (equality only, no new composite index needed; an uncached range returns empty, not an error). New signature `getExistingSessions(classId, uid, categoryIds, date)`; the attendance page passes `uid`. Keep the categoryId -> `Marks | null` result so `buildGrid` is unchanged.
  - `warmUp()` after login and on online launch (max once per 12 h per class): members, categories, last 90 days of sessions (one range query per class).
  - Dashboard: ignore sessions whose `categoryId` is not in the current category list (orphan fix), as a pure function in `lib/dashboard.ts` with a unit test.
- Notes, **016b (writes, about 4.5 h, needs TASK-015):**
  - `classes.ts`, `members.ts`, `categories.ts`, `sessions.ts`: client-generated ids (`addDoc` becomes `setDoc` on `doc(collection(...))`), writes handed to `track()` and not awaited; remove every `withWriteTimeout(...)` call (5 single writes + 2 cascade commit/delete loops) and the import. The delete cascades stay as they are (one logical change each). The files `write-timeout.ts` etc. are deleted in TASK-025, not here.
  - **`saveSessions(classId, uid, date, sessions: Record<categoryId, Marks>)` (CR-005):** keep the signature, the one `writeBatch`, the `{ ownerUid, categoryId, date, marks, updatedAt: serverTimestamp() }` shape and `MAX_BATCH_SESSIONS`. Remove the `navigator.onLine` check, `SAVE_TIMEOUT_MS`, the `Promise.race`, and `confirmPendingSave` (BUG-004 is solved by the tracker). It returns once the batch is queued; it is one journal entry. `sessionsToWrite` is unchanged (only categories with a check, or that already have a session).
  - **Attendance page `onSave`:** no longer awaits the network. After `saveSessions` returns: reset the baseline and merge `existing` at once (already done today after success), toast "Saved" when online or "Saved on this device, waiting to sync" when the sync state is offline (REQ-020). Delete `reconcileAfterTimeout`, the `keyRef` effect and the `att.saveUnconfirmed` branch (the message key and `SAVE_UNCONFIRMED_CODE` are removed in TASK-025). `saving` only covers the synchronous queueing. Add `dataVersion` to the existing-sessions effect so a rolled-back save refreshes the grid.
  - Edge: an existing-on-server but uncached session is shown as "no session"; saving overwrites it (accepted, REQ-043). The unsaved-changes guard keys off `dirty` (grid vs baseline), so after a queued save the grid is clean and leaving is not blocked; pending sync is NOT a reason to block leaving (data is on the device).
- Acceptance: offline, each write returns at once and the change appears in the next read; reconnect sends it; a multi-category save is one atomic batch; the attendance load for a date is one query; the dashboard count ignores orphan sessions; no `withWriteTimeout` or `SAVE_TIMEOUT_MS` is referenced in `src/lib/data`.

**TASK-017 · Offline behaviour review: attendance, members, categories, classes, dashboard** · deps: TASK-016, TASK-025, TASK-015, TASK-020 · est: **5.5 h** (was 5) · dev B
- Implements: REQ-020, REQ-036, REQ-037 · Stories: US-016+, US-010, US-011
- Notes:
  - Walk each screen offline and fix: refetch after local writes and on `dataVersion`, duplicate-name checks against cached lists, delete confirmations (cascade text states that older sessions may keep leftovers), "Showing data saved on this device" banner, empty states that do not say "no data" when the cache was never warmed (`warmedAt` missing), Retry buttons, `class?c=<valid id not in cache>` offline shows "not saved on this device" instead of "Class not found".
  - **Language switch:** `LanguageSwitch.tsx` disabled while offline with a tooltip/message (it uses a Server Action); after a successful online switch it calls `refreshShell()` (from TASK-020).
  - **PDF export offline (default, D4 = online-only):** on iOS/standalone (client PDF path) while offline the Export button shows a "Needs a connection to create the PDF" message instead of the generic error toast; the print path (Android browser, desktop) keeps working offline. (About 0.5 h.)
  - **Unsaved guard check:** the dirty-grid guard (`use-unsaved-guard.ts`) still works after saving offline (clean after queue, no prompt), still blocks Log out and the date change when dirty, and a failed/rolled-back save re-dirties nothing by itself (the grid refreshes from the cache).
  - Message keys only under `offline.*`.
- Acceptance: every action in REQ-037 completes offline with visible feedback, none shows an error, none hangs; no reference to `OfflineNotice`/`useOnline` remains (done in TASK-025); the iOS offline PDF attempt gives the connection message.

**TASK-018 · Sync status UI + failed-changes sheet** · deps: TASK-015 · est: **5 h** · dev A (design review by Andrew) · status: **Done (pending review/QA), unverified (2026-12-10; no shell, lint/typecheck/tests/build not run; see dev-log)**
- Implements: REQ-039, REQ-042 · Stories: US-016+ · Screens: status strip (new SCR, to be added to design-spec)
- Notes:
  - **Placement (changed):** a slim full-width status strip directly under the sticky `AppHeader`, rendered by `(app)/layout.tsx` (about 28 px, same sticky stack: header `top-0`, strip `top-14`), NOT a pill inside `AppHeader`: at 360 px the header already holds the app name, the language switch and the logout icon. `AppHeader.tsx` is not touched (TASK-021 owns it). Hidden from print (`print:hidden`). It is always present with a compact state, which satisfies "persistent on every app page" (REQ-039). Auth pages do not show it.
  - **Coexistence with the bottom controls:** the strip is at the top, so it cannot collide with the sticky Save bar (bottom) or the floating install button (`end-4`, `bottom-[calc(6rem+env(safe-area-inset-bottom))]`, z-40, CR-006). Do not add anything fixed at the bottom. Toasts (z-50) stay above everything. Check at 360 px, RTL, attendance page, iOS standalone safe areas.
  - States: Online, Offline, "N changes waiting to sync", "All changes synced" (3 s), "Sync error" with Details.
  - Details sheet (native `<dialog>`, same pattern as the install steps dialog): failed changes with reason, Retry, Discard; "Ready for offline" and last-synced line; **iOS Safari not installed (`isIos` and not `isStandalone` from `lib/install.ts`):** a line "Install the app to keep your offline changes safe" (ADR-002 §7 nudge; reuses the install button's iOS steps, no second nudge component).
  - Text plus icon (not colour only), `role="status"`, ar/en, 360 px. Message keys under `sync.*`.
- Acceptance: each state is reachable in the emulator; screen reader announces changes; the failed-change flow works in-session; no overlap with the Save bar or install button at 360 px in ar and en.

**TASK-019 · Fixed class URLs (`/class?c=<id>`)** · deps: TASK-008, TASK-010 (done) · est: **4 h (spent, 0 h remaining)** · dev B · status: **DONE (2026-12-03), shipped in v0.1.** Re-plan check 2026-12-09: `src/app/` now contains only `(app)/class/{page,members,categories,attendance,dashboard}` and `(app)/classes/page.tsx` (no `[classId]` segment). The document set for the service worker is therefore 8 real pages plus the `/` redirect (see TASK-020). Original note: (commands not run; the old `[classId]` directory could not be deleted, see dev-log)
- Implements: REQ-040 (prerequisite) · Stories: US-016+
- Notes: move `(app)/classes/[classId]/*` to `(app)/class/*`; read the id with `useSearchParams` in `<Suspense>`; update every `Link`/`router.push`, the hub links, the print header, tests and QA test-case URLs; unknown or missing id shows "Class not found". **Recommended inside v0.1**, so no URL change happens after release.
- Acceptance: all five screens work at the new URLs; old URLs are gone; no `[classId]` segment remains.

**TASK-020 · Service worker: app shell offline** · deps: TASK-014 (spike go decision), TASK-019 (done) · est: **7 h** (was 6) · dev B · status: **Done (pending review/QA), UNVERIFIED (2026-12-11)**: written without a shell, nothing run; Spike B go/no-go still open (checklist in the dev-log "TASK-020")
- Implements: REQ-040, REQ-035 · Stories: US-015, US-016+
- Notes:
  - `public/sw.js` v2, building on the v0.1.1 file (keep: `?v=<build id>` parsing, `5edma-static-<id>` name, delete other `5edma-*` caches on activate, `skipWaiting` + `claim`, cross-origin untouched, `isCacheable` mirror). **Changes:**
    - **Precache list:** `/login`, `/signup`, `/classes`, `/class`, `/class/members`, `/class/categories`, `/class/attendance`, `/class/dashboard` (8 documents) + `/offline.html` + the icons already listed. `/` is NOT stored (it is a 307 to `/classes`); a navigation to `/` is answered with the cached `/classes`. Fetch the documents with `cache: "reload"`; accept only `200`, same origin, `redirected === false`.
    - **Two-level scan:** regex the HTML for `/_next/static/...` and `static/(chunks|css|media)/...`, fetch those; then scan every fetched CSS for `url(...)` and fetch the fonts (`/_next/static/media/*`). Put documents and assets in the same per-build cache so HTML and chunks always come from one build.
    - **Atomic install:** if any required document or chunk fails, the install fails and the old worker keeps running (never half a shell). Do not use one failing `addAll` for optional assets.
    - **Navigations:** network-first with 3 s timeout, cache fallback matched by pathname with `ignoreSearch: true` and `ignoreVary: true` (Next sends `Vary: rsc, ...`), then `/offline.html`. A fresh 200 response replaces the cached copy in the CURRENT cache only. RSC requests (`RSC: 1`, not `mode: navigate`) are not intercepted.
    - **Static assets:** cache-first as today.
    - **`refresh-shell` message** handler (re-fetch the 8 documents); new `src/lib/shell-refresh.ts` exports `refreshShell()` that posts it (called by `LanguageSwitch` in TASK-017; this task does not edit that file).
  - Keep `src/lib/pwa.ts` and `tests/unit/pwa.test.ts` in sync with `sw.js` (document list, `/` alias, scan functions on fixture HTML and CSS).
  - The registrar is unchanged except for updating its comment; registration stays production-only, so test with `next build && next start`.
  - Verify a soft navigation offline falls back to a hard navigation and is served from the cache; verify the v0.1.1 to v0.2 upgrade (old worker installed, new one installs and rotates the cache).
- Acceptance: installed or visited app, airplane mode, launch from the icon: the classes list and all five class screens load with no network, in both languages; `/` opens the classes list; an unknown URL shows `/offline.html`; a deploy updates on the next online launch and leaves one `5edma-static-<sha>` cache; the precache total size is recorded in the dev-log.

**TASK-021 · Logout wipe, uid-change wipe, offline auth messages** · deps: TASK-014, TASK-015 · est: **6 h** (was 5) · dev A · status: **Done (pending review/QA), unverified (2026-12-11; no shell, nothing run; see dev-log; login-page "ended with pending changes" notice not built)**
- Implements: REQ-003, REQ-004, REQ-041, REQ-044 · Stories: US-003, US-016+
- Notes:
  - `logOut()` per ADR-002 §6: flush with a 5 s timeout, confirm dialog when N > 0, `terminate` + `clearIndexedDbPersistence`, `signOut`, clear journal (`clearSyncState()`) and flags. **v0.1.1 already ends with `window.location.replace("/login")` in `AppHeader.onLogout` (BUG-008): keep that as the final step**; it is exactly the fresh-SDK reload the wipe needs. Split the logic: `auth.ts` exports a pure decision (`planLogout(online, pendingN)`) and the wipe; `AppHeader` shows the "N changes have not been synced" `ConfirmDialog` between them (a function in `auth.ts` cannot open a dialog).
  - **Unsaved guard interplay:** the Log out button has `data-unsaved-guard`; while the attendance grid is dirty the guard asks first ("discard unsaved marks?") and replays the click only after Discard; the sync warning (different thing: changes already saved on the device but not sent) comes second. Use distinct wording; never show the sync warning while the guard dialog is open; after Cancel in either dialog nothing is wiped. Add a test of the decision function and a manual case.
  - Startup wipe when `5edma.wipe` is still set: done in the `AuthProvider` storage-ready gate from TASK-014, before any other Firestore call.
  - **Wipe when a different uid logs in:** after sign-in succeeds, if `5edma.lastUid` is set and differs, wipe, then `location.replace("/classes")` (the stored Auth session survives the reload). If `lastUid` is MISSING (every existing v0.1 user, whose cache was memory-only), adopt the uid with no wipe and no warning.
  - Map `auth/network-request-failed` to the "Connection needed" message for sign-up and login (REQ-044) in `errors.ts` (this task's only edit there).
  - Login page notice when the session ended with pending changes.
  - Message keys under `wipe.*`.
- Acceptance: logout online with pending changes sends them first; logout offline shows the warning, and Cancel keeps everything (also with a dirty attendance grid: two separate prompts, no wipe on Cancel); after logout IndexedDB holds no 5edma data (checked in DevTools) and the next load is a document request to `/login`; user B logging in after user A sees nothing of A; an existing v0.1 user is not wiped on first v0.2 launch.

**TASK-025 · Remove the temporary offline guard (BUG-002 stop-gap)** (new) · deps: TASK-016 (data files no longer use the wrapper) · est: **2 h** · dev B
- Implements: REQ-037 (the guard blocks it) · Stories: US-016+
- Notes: delete `src/lib/write-timeout.ts`, `src/lib/use-online.ts`, `src/components/OfflineNotice.tsx`, `tests/unit/write-timeout.test.ts`; in `classes/page.tsx`, `CreateClassDialog.tsx`, `class/members/page.tsx`, `class/categories/page.tsx` remove the `useOnline`/`OfflineNotice` imports and every `disabled={!online}` (create class button and dialog Create, Add, rename pencil and Save, delete trash); remove `err.offline` and `att.saveUnconfirmed` from `messages/en.json` and `ar.json` and their assertions in `errors.test.ts` / `messages.test.ts`; remove `SAVE_UNCONFIRMED_CODE` from `errors.ts` (the tracker owns the failure UX now). Keep the `unavailable` mapping in `dataErrorKey` (reads can still fail). Grep must show no reference to `withWriteTimeout`, `isOffline`, `useOnline`, `OfflineNotice`, `SAVE_TIMEOUT_MS`, `SAVE_UNCONFIRMED_CODE`.
- Acceptance: lint, typecheck, tests and build pass; with Network = Offline every write control is enabled and works (full behaviour review is TASK-017); the grep above is empty; ar/en key parity test passes.

**TASK-022 · Automated tests for offline and sync** · deps: TASK-016, TASK-018, TASK-020, TASK-021, TASK-025 · est: **6 h** · dev B
- Implements: REQ-036…044 (test coverage) · Stories: US-016+
- Notes:
  - Unit: tracker, journal, `readDocs` source choice, orphan filter, SW document list / `/` alias / two-level scan on fixture HTML and CSS, logout decision function, `saveSessions` batch shape (map semantics) against the emulator.
  - Emulator integration with `disableNetwork`/`enableNetwork` (memory cache): pending → ack, atomic batch, rejected write, queue order.
  - Rules tests: delayed create with the date of the day passes; a date more than 3 h ahead is rejected.
  - Optional Playwright smoke (dev dependency): offline reload, add member offline, reconnect, verify. Include only if time allows; cut first if over budget (about 3 h of the 6).
- Acceptance: all new tests run in CI; failing sync behaviour is caught by at least one test.

**TASK-023 · Device test pass** · deps: TASK-017, TASK-018, TASK-020, TASK-021, TASK-022 (at least the unit part) · est: **6 h** (was 5) · dev A + QA
- Implements: NFR-008, REQ-036…044 (verification) · Stories: US-016+
- Notes: run the manual script from ADR-002 §8 on an Android Chrome installed PWA, iOS Safari installed and non-installed, and desktop Chrome/Edge; Arabic RTL; fix or log findings; record in `docs/06-qa`. **Added cases:** iOS installed: offline Export PDF shows the connection message (or works, if D4 = prefetch); install button and status strip do not overlap the Save bar at 360 px; dirty attendance grid + Log out (two prompts); upgrade from v0.1.1 (old worker, signed-in user, no `lastUid`) to v0.2; deploy twice and check a single cache; `/` offline opens the classes list; unsaved-guard Back gesture still works with the status strip present.
- Acceptance: all P1 cases pass on Android installed and iOS installed; known limits (iOS not installed, 7-day eviction) are documented.

**TASK-024 · CSP check, CI, docs, release notes** · deps: TASK-020 (docs part can start earlier; final pass after TASK-023) · est: **3 h** (was 2) · dev A
- Implements: NFR-001, NFR-007 · Stories: –
- Notes: **the CSP already has `worker-src 'self'` and `manifest-src 'self'` (TASK-013), so this is verification only:** the SW registers, precache fetches and IndexedDB work, no CSP violation in the console (also during PDF export; `frame-src 'none'` vs the html2canvas iframe is still unverified, needs Andrew's OK to relax if it fires). No new origin is needed. Update the README (offline behaviour, how to test offline with `next build && next start`, how to bump the SW; `NEXT_PUBLIC_BUILD_ID` already rotates it), the privacy text (device storage), `docs/07-release/changelog.md` (v0.2), handover and deploy-checklist smoke test (offline step), `traceability.md` TASK column; `npm audit` for any new dependency (none expected; Playwright is dev-only).
- Acceptance: securityheaders grade unchanged; the SW registers under the CSP; docs updated.

### CR-004 totals (re-plan 2026-12-09)
| | Hours |
|---|---|
| TASK-014, 015, 016, 017, 018, 020, 021, 022, 023, 024, 025 (019 is done) | **60.5 h** |
| Contingency (15%, device-specific surprises, unverified v0.1.1 baseline) | 9 h |
| **Total with contingency** | **about 70 h** |
| Optional TASK-026 (offline PDF libraries, only if D4 = prefetch) | +2 h |
| Previous plan (remaining after TASK-019) | 49 h (53 h with TASK-019; 61 h with contingency) |
| **Gap against the approved plan** | **+11.5 h** (+13.5 h with TASK-026). Ways to claw back, in order: Playwright smoke inside TASK-022 (-3 h), Retry/Discard UI inside TASK-018 (-2 h), TASK-023 iOS non-installed case (-1 h). Never cut 014, 015, 016, 020, 021, 025. |

**TASK-026 · Offline PDF libraries (OPTIONAL, only if D4 = prefetch)** (new) · deps: TASK-020, TASK-017 · est: **2 h (not in the total)** · dev B
- Implements: REQ-036 (print view/export offline on iOS) · Stories: US-013
- Notes: `html2canvas` and `jspdf` are loaded with `import()` on click, so their chunks are not in any page HTML and the shell scan does not see them (nor do they get cached until used once online). Export a `preloadPdfLibs()` from `src/lib/pdf-export-client.ts` (`Promise.all([import("html2canvas"), import("jspdf")])`, no work done) and call it from the dashboard page when online, idle (`requestIdleCallback`) and on the iOS/standalone path only; the SW's cache-first rule stores the chunks at runtime. Cairo font files are already covered by the CSS scan in TASK-020. Costs one extra download (record size in dev-log; estimate several hundred KB) per deploy for iOS/installed users.
- Acceptance: iOS installed, airplane mode, dashboard with data: Export PDF produces the file with no network, after the dashboard was opened once online on this build.

### REQ → TASK (CR-004)
| REQ | TASK | REQ | TASK |
|-----|------|-----|------|
| REQ-036 | 014, 016, 017, 020 (026 optional) | REQ-041 | 021 |
| REQ-037 | 016, 017, 025 | REQ-042 | 015, 018 |
| REQ-038 | 015, 016 | REQ-043 | 015, 016 |
| REQ-039 | 015, 018 | REQ-044 | 021 |
| REQ-040 | 019, 020 | NFR-008 | 014, 023 |
| REQ-003/004/020/035 (changed) | 017, 020, 021 | US-016+ | all CR-004 tasks |

### Schedule impact: SUPERSEDED by "Re-plan 2026-12-09" above (v0.1 went live 2026-12-07; v0.2 is now about Wed 2026-12-16, 60.5 h). The table below is the original 2026-12-02 analysis, kept as history.

### Schedule impact (original, assumes 2 developers, 6 productive hours each per day, Sundays off)
Remaining on the current plan: TASK-012 (3 h) and TASK-013 (4 h) = 7 h, target **Sat 2026-12-05** with about 4 h of headroom.

| Option | v0.1 date | Offline date | Notes |
|--------|-----------|--------------|-------|
| **A. Staged (recommended)**: finish 012 and 013 as planned, add TASK-019 (4 h) inside the headroom, release v0.1 without offline; CR-004 follows as v0.2 | **Sat 2026-12-05** (zero buffer) | v0.2: 49 h left after TASK-019, about 4 working days from Mon 7 Dec, so **Thu 10 Dec** (Fri 11 Dec with contingency) | Production gets a first deploy and QA cycle early; offline is released as a second, smaller change. Costs one extra deploy and smoke test (about 2 h, included in TASK-024). |
| B. All in v0.1 | **Wed 9 Dec** (Thu 10 Dec with contingency) | same | v0.1 slips 4 to 5 days; one release and one QA cycle. |

### Recommended split
- **v0.1 (Sat 5 Dec):** existing scope plus TASK-019 (fixed class URLs), so URLs do not change after release. Nothing else from CR-004. The memory cache and the offline page from CR-003 stay.
- **v0.2 (re-planned 2026-12-09: about Wed 16 Dec, 60.5 h; original text below):** TASK-014 to TASK-018 and TASK-020 to TASK-025 (original: TASK-014 to TASK-018 and TASK-020 to TASK-024, 49 h). If it must be shorter, defer first: the Playwright smoke inside TASK-022 (about 3 h) and the Retry/Discard UI inside TASK-018 (about 2 h; a failed change would then show only the error state and its reason). Do not defer 014, 015, 016, 020 or 021: without them the app does not open offline, loses changes silently, or leaves data on shared phones.
