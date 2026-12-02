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
Status of the plan: **proposed, needs Andrew's approval** (decisions D1 to D3 in the summary at the end).
All CR-004 tasks use the same Definition of done as above, plus: no data-layer promise is awaited for the UI; new strings in ar and en; works with the Firestore emulator and with the Network set to Offline in DevTools.
Note: TASK-001…011 and the CRs were written without a shell and were **never run**. TASK-014 starts with a verify run (install, lint, typecheck, test, build); if it finds problems, that time is not included in the estimates below.

## Sprint 3 (CR-004) · goal: the installed app opens offline, works offline and syncs on reconnect (demo: airplane mode → take attendance and add a member → reconnect → data in Firestore)

**TASK-014 · Spike + persistent cache switch** · deps: – · est: **4 h** · dev A
- Implements: REQ-036, NFR-008 · Stories: US-016+
- Notes:
  - Run the verify run first.
  - `src/lib/firebase.ts`: `persistentLocalCache({ tabManager: persistentMultipleTabManager() })`, IndexedDB probe with `memoryLocalCache()` fallback, `navigator.storage.persist()` after login, wipe-before-init gate for the `5edma.wipe` flag (async "storage ready" in `AuthProvider`).
  - Spike (build + `next start`): confirm that a document fetched online is returned offline by `getDocs`/`getDocFromCache`, that a queued `setDoc` survives a reload, and that the chunk-scan regex in ADR-002 §4 finds the route chunks in the HTML. Record results in the dev-log. If the chunk scan fails, switch TASK-020 to Serwist and tell the architect.
- Acceptance: after one online login, reload with Network = Offline shows the classes list from IndexedDB; the spike results are in the dev-log; the memory fallback shows a notice (NFR-008).

**TASK-015 · Sync core (tracker, journal, provider)** · deps: TASK-014 · est: **5 h** · dev A
- Implements: REQ-038, REQ-039, REQ-042, REQ-043 · Stories: US-016+
- Notes:
  - `src/lib/sync/`: `SyncTracker.track(meta, promise)` (journal in `localStorage`, count N, move rejections to a failed list with a localized reason, retry/discard hooks), connectivity (browser `online`/`offline` plus a sentinel `classes` listener with `includeMetadataChanges`), `waitForPendingWrites()` after each write, on reconnect, on focus and on `visibilitychange`, and `SyncProvider` + `useSync()` state: `online | offline | pending(N) | synced | error`.
  - Pure parts unit-tested.
- Acceptance: with the emulator and `disableNetwork`, N goes 0 → 2 → 0 and the state returns to "synced"; a rejected write appears in the failed list; the journal survives a reload.

**TASK-016 · Data layer: non-blocking writes, cache-aware reads, warm-up** · deps: TASK-015 · est: **6 h** · dev B
- Implements: REQ-037, REQ-038, REQ-043 · Stories: US-016+
- Notes:
  - `classes.ts`, `members.ts`, `categories.ts`, `sessions.ts`: client-generated ids (`addDoc` becomes `setDoc`), writes handed to `track()` and not awaited, remove the `navigator.onLine` check and `SAVE_TIMEOUT_MS`. The delete cascades stay as they are (one logical change each).
  - `readDocs` / `readDoc` helpers (cache source offline, 4 s fallback online); `getSessionMarks` treats `unavailable` as "not saved on this device".
  - `warmUp()` after login and on online launch (max once per 12 h per class): members, categories, last 90 days of sessions.
  - Dashboard: ignore sessions whose `categoryId` is not in the current category list (orphan fix).
- Acceptance: offline, each write returns at once and the change appears in the next read; reconnect sends it; a multi-category save is one atomic batch; the dashboard count ignores orphan sessions.

**TASK-017 · Offline behaviour review: attendance, members, categories, classes, dashboard** · deps: TASK-016 · est: **5 h** · dev B
- Implements: REQ-020, REQ-036, REQ-037 · Stories: US-016+, US-010, US-011
- Notes:
  - Walk each screen offline and fix: success message "Saved on this device, waiting to sync" on attendance (REQ-020), refetch after local writes, duplicate-name checks against cached lists, delete confirmations (cascade text states that older sessions may keep leftovers), "Showing data saved on this device" banner, empty states that do not say "no data" when the cache was never warmed, language switch disabled offline with a message, Retry buttons.
  - Check the discard-unsaved logic still works.
- Acceptance: every action in REQ-037 completes offline with visible feedback, none shows an error, none hangs.

**TASK-018 · Sync status UI + failed-changes sheet** · deps: TASK-015 · est: **5 h** · dev A (design review by Andrew)
- Implements: REQ-039, REQ-042 · Stories: US-016+ · Screens: header pill (new SCR, to be added to design-spec)
- Notes:
  - Pill in `AppHeader`: Online, Offline, "N changes waiting to sync", "All changes synced" (3 s), "Sync error" with Details.
  - Details sheet: failed changes with reason, Retry, Discard; "Ready for offline" and last-synced line.
  - Text plus icon (not colour only), `role="status"`, ar/en, 360 px.
- Acceptance: each state is reachable in the emulator; screen reader announces changes; the failed-change flow works in-session.

**TASK-019 · Fixed class URLs (`/class?c=<id>`)** · deps: TASK-008, TASK-010 (done) · est: **4 h** · dev B · status: **Done (pending review/QA), unverified (commands not run; the old `[classId]` directory could not be deleted, see dev-log)**
- Implements: REQ-040 (prerequisite) · Stories: US-016+
- Notes: move `(app)/classes/[classId]/*` to `(app)/class/*`; read the id with `useSearchParams` in `<Suspense>`; update every `Link`/`router.push`, the hub links, the print header, tests and QA test-case URLs; unknown or missing id shows "Class not found". **Recommended inside v0.1**, so no URL change happens after release.
- Acceptance: all five screens work at the new URLs; old URLs are gone; no `[classId]` segment remains.

**TASK-020 · Service worker: app shell offline** · deps: TASK-014, TASK-019 · est: **6 h** · dev A
- Implements: REQ-040, REQ-035 · Stories: US-015, US-016+
- Notes:
  - `public/sw.js` v2: install precaches the nine documents plus their `/_next/static` files (HTML scan), navigations network-first with 3 s timeout and cache fallback by pathname (search ignored, only 200 non-redirected responses are stored), static assets cache-first, cache name with build id, old caches deleted on activate, `refresh-shell` message after a language switch.
  - Keep `src/lib/pwa.ts` and its tests in sync with `sw.js`.
  - Verify a soft navigation offline falls back to a hard navigation and is served from the cache.
- Acceptance: installed or visited app, airplane mode, launch from the icon: the classes list and all five class screens load with no network, in both languages; an unknown URL shows `/offline.html`; a deploy updates on the next online launch.

**TASK-021 · Logout wipe, uid-change wipe, offline auth messages** · deps: TASK-014, TASK-015 · est: **5 h** · dev A
- Implements: REQ-003, REQ-004, REQ-041, REQ-044 · Stories: US-003, US-016+
- Notes:
  - `logOut()` per ADR-002 §6: flush with a 5 s timeout, confirm dialog when N > 0, `terminate` + `clearIndexedDbPersistence`, `signOut`, clear journal and flags, hard reload to `/login`; startup wipe when the flag is still set.
  - Wipe when a different uid logs in on the same device.
  - Map `auth/network-request-failed` to the "Connection needed" message for sign-up and login (REQ-044).
  - Login page notice when the session ended with pending changes.
- Acceptance: logout online with pending changes sends them first; logout offline shows the warning, and Cancel keeps everything; after logout IndexedDB holds no 5edma data (checked in DevTools); user B logging in after user A sees nothing of A.

**TASK-022 · Automated tests for offline and sync** · deps: TASK-016, TASK-018, TASK-020, TASK-021 · est: **6 h** · dev B
- Implements: REQ-036…044 (test coverage) · Stories: US-016+
- Notes:
  - Unit: tracker, journal, `readDocs` source choice, orphan filter, chunk-scan regex on fixture HTML, logout decision function.
  - Emulator integration with `disableNetwork`/`enableNetwork` (memory cache): pending → ack, atomic batch, rejected write, queue order.
  - Rules tests: delayed create with the date of the day passes; a date more than 3 h ahead is rejected.
  - Optional Playwright smoke (dev dependency): offline reload, add member offline, reconnect, verify. Include only if time allows; cut first if over budget (about 3 h of the 6).
- Acceptance: all new tests run in CI; failing sync behaviour is caught by at least one test.

**TASK-023 · Device test pass** · deps: TASK-017, TASK-018, TASK-020, TASK-021 · est: **5 h** · dev A + QA
- Implements: NFR-008, REQ-036…044 (verification) · Stories: US-016+
- Notes: run the manual script from ADR-002 §8 on an Android Chrome installed PWA, iOS Safari installed and non-installed, and desktop Chrome/Edge; Arabic RTL; fix or log findings; record in `docs/06-qa`.
- Acceptance: all P1 cases pass on Android installed and iOS installed; known limits (iOS not installed, 7-day eviction) are documented.

**TASK-024 · CSP, CI, docs** · deps: TASK-020 · est: **2 h** · dev A
- Implements: NFR-001, NFR-007 · Stories: –
- Notes: add `worker-src 'self'; manifest-src 'self'` to the CSP in TASK-013; update the README (offline behaviour, how to test offline, how to bump the SW), the privacy text (device storage), `traceability.md` TASK column; add `npm audit` check for any new dependency.
- Acceptance: securityheaders grade unchanged; the SW registers under the CSP; docs updated.

### CR-004 totals
| | Hours |
|---|---|
| TASK-014 … TASK-024 | **53 h** |
| Contingency (15%, mostly device-specific surprises and the never-run baseline) | 8 h |
| **Total with contingency** | **61 h** |

### REQ → TASK (CR-004)
| REQ | TASK | REQ | TASK |
|-----|------|-----|------|
| REQ-036 | 014, 016, 017, 020 | REQ-041 | 021 |
| REQ-037 | 016, 017 | REQ-042 | 015, 018 |
| REQ-038 | 015, 016 | REQ-043 | 015, 016 |
| REQ-039 | 015, 018 | REQ-044 | 021 |
| REQ-040 | 019, 020 | NFR-008 | 014, 023 |
| REQ-003/004/020/035 (changed) | 017, 020, 021 | US-016+ | all CR-004 tasks |

### Schedule impact (assumes 2 developers, 6 productive hours each per day, Sundays off)
Remaining on the current plan: TASK-012 (3 h) and TASK-013 (4 h) = 7 h, target **Sat 2026-12-05** with about 4 h of headroom.

| Option | v0.1 date | Offline date | Notes |
|--------|-----------|--------------|-------|
| **A. Staged (recommended)**: finish 012 and 013 as planned, add TASK-019 (4 h) inside the headroom, release v0.1 without offline; CR-004 follows as v0.2 | **Sat 2026-12-05** (zero buffer) | v0.2: 49 h left after TASK-019, about 4 working days from Mon 7 Dec, so **Thu 10 Dec** (Fri 11 Dec with contingency) | Production gets a first deploy and QA cycle early; offline is released as a second, smaller change. Costs one extra deploy and smoke test (about 2 h, included in TASK-024). |
| B. All in v0.1 | **Wed 9 Dec** (Thu 10 Dec with contingency) | same | v0.1 slips 4 to 5 days; one release and one QA cycle. |

### Recommended split
- **v0.1 (Sat 5 Dec):** existing scope plus TASK-019 (fixed class URLs), so URLs do not change after release. Nothing else from CR-004. The memory cache and the offline page from CR-003 stay.
- **v0.2 (about Thu 10 Dec):** TASK-014 to TASK-018 and TASK-020 to TASK-024 (49 h). If it must be shorter, defer first: the Playwright smoke inside TASK-022 (about 3 h) and the Retry/Discard UI inside TASK-018 (about 2 h; a failed change would then show only the error state and its reason). Do not defer 014, 015, 016, 020 or 021: without them the app does not open offline, loses changes silently, or leaves data on shared phones.
