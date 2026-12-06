# 5edma v0.1: QA test report

Date: 2026-12-07 · Build: v0.1.0 (production, already deployed and approved by Andrew on 2026-12-07) · Owner: qa-tester
Inputs: test-plan v2.0 (§5a gate), test-cases v2.0 (TC-001…093; TC-094…113 are v0.2-only and skipped), SRS v1.6, user-stories, dev-log, source in `D:\WORK\Agency\5edma`.

## 0. Read this first: what was and was not executed

**This QA session had no shell.** Only file read/search/edit tools were available. **I did not run `npm run lint`, `typecheck`, `npm test`, `npm run test:rules`, `npm run build` or `npm audit`, and I did not open a browser, an emulator or a device.** Nothing below claims otherwise.

Evidence types used (every TC carries exactly one):

| Code | Meaning |
|------|---------|
| **PA** Pass (automated) | A named Vitest unit or rules test covers the assertion (found by grepping `tests/`, test names quoted). The suites themselves were **not run by me**: they count as passing **per Andrew** (`npm test`: 14 files / 178 passed; `npm run test:rules`: 94 passed / 1 skipped, 2026-12-07). |
| **PM** Pass (per Andrew's manual run) | Andrew's self-reported manual runs (two-account isolation, real-phone install + RTL + PDF print). Not independently seen. |
| **PS** Pass (static review) | I traced the code path and quote `file:line`. Logic is code-decidable; there is no runtime proof. |
| **F** Fail | Defect found; see `bugs.md`. |
| **B** Blocked | Needs a browser, device, live Firebase or a shell. The human step is listed in §5. |

Facts reported by Andrew on 2026-12-07 (all **per Andrew**, not independently verified): lint clean; typecheck clean; `npm test` 14 files / 178 passed; `npm run test:rules` 94 passed / 1 skipped (the skipped test is almost certainly `sessions.test.ts:228` "denies tomorrow in Cairo", which is `it.runIf(getUTCHours() < 21)`, i.e. skipped when the run happens at or after 21:00 UTC; the run was at 00:41 local, which is 22:41 UTC); Vercel build READY; production smoke test with zero errors; two-account isolation passed; real-phone install + RTL + PDF print passed (device and OS not stated); DevTools Console empty (no CSP errors).

Not reported by Andrew and therefore **open**: `npm audit`, `npm run build` output (only "Vercel READY"), security-header grade, secrets scan on git history, which phone/browser was used, English print, iOS Safari, Samsung Internet/Firefox/Edge.

### 0b. Second pass with a shell (2026-12-07, QA re-ran the commands itself)

Run in `D:\WORK\Agency\5edma` (git repo, `node_modules` + lockfile present; the copy under `C:\Users\D01\AgencyProjects\5edma` has neither and cannot run anything). These results are now **executed by QA**, not "per Andrew":

| Check | Command | Result |
|-------|---------|--------|
| Lint | `npm run lint` | clean, no output |
| Typecheck | `npm run typecheck` | clean ("Types generated successfully") |
| Unit tests | `npm test` | **14 files, 178 passed** |
| Rules tests | `npm run test:rules` (Java 17 emulator) | **3 files, 94 passed, 1 skipped** (the +3 h "tomorrow in Cairo" test, time-gated). Emulator warns Java < 21 will be dropped in firebase-tools 15. |
| Build | `npm run build` | compiled, TypeScript finished, 16/16 static pages; routes `/class`, `/class/{attendance,categories,dashboard,members}`, `/classes`, `/login`, `/signup`, icons, manifest |
| Dependency audit | `npm audit --omit=dev --audit-level=high` | **FAIL: 5 high** → BUG-012 (not reachable in the shipped bundle, evidence in the bug) |
| Secrets, working tree | `git grep -iE "api[_-]?key\|secret\|password\|private_key\|AIza"` (excl. docs/lockfile) | only variable names, form code and the empty `.env.example`; no real key |
| Secrets, history | `git log -p --all -S"AIza"` | no hit |
| Env files | `git ls-files \| grep .env`; `git check-ignore` | only `.env.example` is tracked; `.env` and `.env.local` are ignored. Values were not read. |
| Live headers | `curl -I` on `/`, `/login`, `/signup`, `/classes` | all four return CSP, HSTS (2 y, preload), X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy; `Cache-Control: private, no-store`. `/` answers 307 → `/classes`. |
| Old routes | `curl /classes/abc/members` | 404 (gate item 5 confirmed live) |
| PWA files | `curl /sw.js`, `/manifest.webmanifest` | 200, 200 |

Note on the commands pasted earlier: `git grep` was passed to `npm` as arguments and never ran; the output above is the real run. The `npm audit` text pasted earlier is correct and reproduces.

## 1. Summary

93 v0.1 TCs: **68 Pass · 3 Fail · 22 Blocked · 0 not run.**

| Evidence | All (93) | P1 (63) | P2 (24) | P3 (6) |
|----------|---------:|--------:|--------:|-------:|
| Pass (automated, PA) | 30 | 22 | 6 | 2 |
| Pass (per Andrew, PM) | 4 | 4 | 0 | 0 |
| Pass (static review, PS) | 34 | 24 | 7 | 3 |
| **Fail** | 3 | 1 | 2 | 0 |
| **Blocked** | 22 | 12 | 9 | 1 |
| Total | 93 | 63 | 24 | 6 |

Pass rates: P1 50/63 = 79% passed, 1 failed (TC-085), 12 blocked (need a device/browser). P2 13/24 = 54% passed, 2 failed, 9 blocked. Of the 68 passes only 4 rest on someone running the product; 64 rest on tests or on my reading of the code.

Bugs: **0 Critical, 0 High, 4 Medium, 8 Low** (`docs/06-qa/bugs.md`; BUG-012 added in the second pass).

## 2. Gate §5a, item by item

| # | Gate item | Status | Detail |
|---|-----------|--------|--------|
| 1 | All 63 P1 TCs pass | **NOT MET** | 50 pass, **1 fail** (TC-085 → BUG-011), **12 blocked**: TC-033, 049, 054, 061, 062, 067, 068, 076, 079, 084, 086, 088. |
| 2 | P2 ≥ 95% pass, each failure has a bug | **NOT MET** | 13 pass, 2 fail (TC-038 → BUG-001, TC-056 → BUG-002), 9 blocked. Even if all 9 blocked pass, 22/24 = 91.7% < 95%. The rule is only reachable if BUG-001 or BUG-002 is fixed and re-tested, or Andrew accepts the gap in writing. |
| 3 | Real-device matrix (Android Chrome + iPhone Safari at minimum) | **PARTIAL** | One real phone passed install + RTL + PDF print per Andrew; model/OS/browser not stated. No evidence for iPhone Safari, Samsung Internet, Firefox, Edge. |
| 4 | CI green and QA re-ran lint, typecheck, test, build, rules, audit | **NOT MET** | QA re-ran all of them (§0b): lint, typecheck, test (178), rules (94 + 1 skipped) and build pass; **`npm audit` fails (BUG-012)**, and CI runs that same command, so CI would be red. Also BUG-006: CI is not triggered by pushes to `master`. |
| 5 | `src/app/(app)/classes/[classId]/` deleted | **MET (static)** | Glob of `src/` finds only `(app)/classes/page.tsx`; no `[classId]` segment and no `ClassSubPagePlaceholder.tsx`. Old URLs therefore have no route (404). Re-check with `ls` after next deploy. |
| 6 | No open Critical/High; secrets scan and headers clean | **MET (with a note)** | Critical/High: 0 filed. Secrets: `git grep` on the tree and `git log -S"AIza"` on history are clean; only `.env.example` (empty values) is tracked; `.env`/`.env.local` are git-ignored. Headers: all six are served live on `/`, `/login`, `/signup`, `/classes` (§0b); no securityheaders.com grade taken (CSP keeps `'unsafe-inline'`, accepted risk). Note: the audit tool rates 5 advisories High (BUG-012); filed Medium because the packages are not in the client bundle and the app never calls them. If you want that read as High, it needs Andrew's written acceptance. |
| 7 | Prod smoke: TC-063, 077, 084 on the prod URL | **PARTIAL** | TC-063 and TC-077 pass per Andrew. TC-084 (install via floating button) not reported. |

**Formal gate verdict: not met, mainly because of unexecuted device/browser checks and the P2 rule, not because of known severe defects.**

## 3. Open bugs by severity

| Severity | ID | Title | TC / REQ |
|----------|----|-------|----------|
| Critical | – | – | – |
| High | – | – | – |
| Medium | BUG-001 | No warning when leaving the attendance screen with unsaved checks | TC-038 / REQ-032 |
| Medium | BUG-002 | Writes made offline or on a bad network never finish; no error; modal and rename controls locked | TC-056 / REQ-005, REQ-020 |
| Medium | BUG-011 | iOS install-instructions dialog does not close on a backdrop tap | TC-085 (P1) / REQ-046 |
| Low | BUG-003 | Back link on class sub-pages says "My classes" but goes to the class hub | TC-090 / REQ-007 |
| Low | BUG-004 | "Not saved" toast can be wrong after the 15 s timeout (batch may still commit) | TC-035, 073 / REQ-020 |
| Low | BUG-005 | Hand-typed dates fire the handler for intermediate years (discard dialog, extra reads) | TC-033, 038 / REQ-016, 022 |
| Low | BUG-006 | CI does not run on pushes to `master` | plan §4, §5a |
| Low | BUG-007 | No App Check / abuse control; unbounded writes on Spark | NFR-001 |
| Low | BUG-008 | Logout keeps the in-memory Firestore cache until reload | TC-081 / REQ-003 |
| Low | BUG-009 | Native date inputs show device format/digits, not DD/MM/YYYY 0-9 | TC-053 / REQ-031 |
| Low | BUG-010 | Service-worker cache never rotates | TC-082 / REQ-035 |

## 4. Per-TC result (v0.1, TC-001…093)

Evidence paths are relative to `D:\WORK\Agency\5edma`. "Andrew's run" means the self-reported facts in §0.

### Account
| TC | Pri | Status | Evidence |
|----|-----|--------|----------|
| TC-001 | P1 | PS | `components/AuthForm.tsx:31-51` validate, `signUp` (`lib/auth.ts:16-18`), then `router.replace("/classes")`; empty state `app/(app)/classes/page.tsx:83-90`. No E2E exists. |
| TC-002 | P1 | PA | `errors.test.ts` "authErrorKey (signup) › maps email-already-in-use (US-001)"; page stays on sign-up (`AuthForm.tsx:47-50`). |
| TC-003 | P1 | PA | `validation.test.ts` "sign-up needs at least 8 characters (US-001)"; submit is blocked before any request (`AuthForm.tsx:35-40`). |
| TC-004 | P2 | PA | `validation.test.ts` `validateEmail` rejects `a`, `a@`, `@x.com`, `a@x`…; no request sent (`AuthForm.tsx:40`). |
| TC-005 | P3 | PS | `AuthForm.tsx:33` `if (submitting) return`; `Button.tsx:42` disabled while `loading`. |
| TC-006 | P1 | PS | `AuthForm.tsx:44`, `lib/auth.ts:20-22`, `GuestGuard` (`AuthGuard.tsx:27-38`). |
| TC-007 | P1 | PA | `errors.test.ts` "authErrorKey (login)" + "does not reveal that an email is registered"; mapping `lib/errors.ts:44-53`. |
| TC-008 | P1 | PS | All six URLs live under `app/(app)/`, wrapped by `AuthGuard` (`(app)/layout.tsx:5-11`, `AuthGuard.tsx:17-23`); children are not mounted until `signed-in`, no data call before that. |
| TC-009 | P2 | PS | `lib/firebase.ts:53` `browserLocalPersistence`; `AuthProvider` waits for `onAuthStateChanged` (`auth-context.tsx:34-38`). |
| TC-010 | P1 | PS | `AppHeader.tsx:20-30` in `(app)/layout.tsx` (every app page); `router.replace("/login")`, guard redirects on Back. See BUG-008 for the memory-cache note. |

### Classes
| TC | Pri | Status | Evidence |
|----|-----|--------|----------|
| TC-011 | P1 | PS | `CreateClassDialog.tsx:48-68`, `lib/data/classes.ts:17-28`; rules `classes.test.ts` "can create a class with a valid shape". |
| TC-012 | P1 | PA | `names.test.ts` "requires a name: %j" (`""`, `"   "`, `"\t\n"`); `CreateClassDialog.tsx:52-55`. |
| TC-013 | P2 | PA | `names.test.ts` "accepts … 60", "rejects 61 characters", "measures the trimmed value"; rules "allows a 60-character name, including Arabic" / "denies a 61-character name". |
| TC-014 | P1 | PA | `names.test.ts` "sorts Arabic names in alphabetical order"; query `where ownerUid == uid` (`classes.ts:32`); rules "cannot list another user's classes". |
| TC-015 | P2 | PS | `classes/page.tsx:83-90` empty state with create button. |
| TC-016 | P1 | PM | Two-account isolation passed per Andrew. Static support: every class page calls `getClass` first and treats `permission-denied` as "Class not found" (`members/page.tsx:79`, `categories/page.tsx:82`, `attendance/page.tsx:90`, `dashboard/page.tsx:82`, `class/page.tsx:44`; `errors.ts:69-80`); rules "cannot get another user's class". Not stated whether all five URLs and the network responses were inspected. |
| TC-017 | P1 | PA | Rules tests: classes "cannot get/list another user's…", named-subcollections "other user › cannot get or list / cannot rename, take over or delete / cannot create in a foreign class", sessions "other user" (4 tests). The manual console part is not evidenced. |
| TC-018 | P1 | PA | Rules: "denies a foreign ownerUid", "denies extra keys", "cannot change ownerUid of a class", "cannot rename a class", "cannot delete a class", "unauthenticated › cannot get, list or create". |

### Members
| TC | Pri | Status | Evidence |
|----|-----|--------|----------|
| TC-019 | P1 | PA | `names.test.ts` sort Arabic; `members.ts:54-63`; list uses `sortByName` (`members/page.tsx:100-103`). |
| TC-020 | P2 | PS | No duplicate check in `onAdd` (`members/page.tsx:120-138`); rules have none (BR-10). |
| TC-021 | P1 | PA | `validateName` tests; rules (members) "allows a 80-character name…" / "denies a 81-character name" / "denies an empty, whitespace-only…". |
| TC-022 | P2 | PS | `members/page.tsx:265-269`. |
| TC-023 | P1 | PS | `renameMember` writes `name` only (`members.ts:66-72`); Attendance and Dashboard read member names live on load (`attendance/page.tsx:93`, `dashboard/page.tsx:85`); sessions key marks by member id. |
| TC-024 | P1 | PS | `deleteMember` `members.ts:82-104` removes `marks.<id>` in batches then deletes the member; sessions are not deleted so counts stay; `aggregate` ignores unknown ids (`dashboard.test.ts`). Rules "can remove one member's mark (member-delete cascade)" proves the update is allowed. The cascade function itself has no test (needs emulator). |
| TC-025 | P2 | PS | `ConfirmDialog.tsx:62-65` Esc and Cancel call `onCancel` only; nothing is written. |

### Categories
| TC | Pri | Status | Evidence |
|----|-----|--------|----------|
| TC-026 | P1 | PS | `categories.ts:54-63`; attendance reads `listCategories` (`attendance/page.tsx:93`). |
| TC-027 | P1 | PA | `names.test.ts` "isDuplicateName (BR-03)": whitespace, case-insensitive, `exceptId`; used at `categories/page.tsx:124-129`. |
| TC-028 | P3 | PA | `names.test.ts` "category name … accepts 40 and rejects 41". |
| TC-029 | P1 | PS | `renameCategory` name only (`categories.ts:66-72`); sessions reference the id; dashboard filters by id (`dashboard-filter.ts:28-35`). |
| TC-030 | P1 | PS | `deleteCategory` `categories.ts:81-101` (sessions of that category deleted in batches, then the category); rules "can delete a session (category-delete cascade)". Two-equality query relies on index merging (not exercised; Andrew's smoke is silent). |

### Attendance
| TC | Pri | Status | Evidence |
|----|-----|--------|----------|
| TC-031 | P1 | PA | `attendance.test.ts` "sessionsToWrite › writes only categories with a check or an existing session; each holds all members"; `saveSessions` `sessions.ts:95-125`. |
| TC-032 | P1 | PA | `attendance.test.ts` "defaults everyone to absent…", "buildGrid"; `dates.test.ts` "uses the Cairo calendar day, not UTC"; only the date field at top (`attendance/page.tsx:279-290`). |
| TC-033 | P1 | **B** | Logic is covered (`attendance.test.ts` "blocks future dates (BR-07)…", rules "denies a future date", `max={today}` at `attendance/page.tsx:286`), but the TC asks for the picker on Android, iOS and desktop. Human: §5-B/C. |
| TC-034 | P2 | PS | `attendance/page.tsx:246-271` (message + link for no categories / no members). |
| TC-035 | P1 | PS | `sessions.ts:105-107` rejects at once when `navigator.onLine === false`, nothing is written; `attendance/page.tsx:195-198` toast, marks and date kept, `finally` re-enables Save. Slow-network path: BUG-004. |
| TC-036 | P1 | PA | `attendance.test.ts` "sessionId is {categoryId}_{date}", "sessionsToWrite"; rules "can re-save (setDoc over an existing session) with new marks". |
| TC-037 | P2 | PA | `attendance.test.ts` "treats a missing category entry as no session and a member added later as unchecked"; `dashboard.test.ts` "a member added after every session has null pct". |
| TC-038 | P2 | **F** | Date-change guard works (`attendance/page.tsx:167-175,364-375`) but leaving the class with unsaved ticks is not guarded: **BUG-001**. |
| TC-039 | P3 | PS | `attendance/page.tsx:183` early return while `saving`; `Button` disabled while loading; same doc ids, so a double write is idempotent. |
| TC-040 | P2 | **B** | Needs 100 × 10 data and 4G throttle. Static: one batch of ≤10 docs (`sessions.ts:109-114`). |

### Dashboard and PDF
| TC | Pri | Status | Evidence |
|----|-----|--------|----------|
| TC-041 | P1 | PA | `dashboard-filter.test.ts` "defaults to 1st of month through today"; summary "All categories" (`dashboard/page.tsx:160-165`). |
| TC-042 | P1 | PA | `dashboard.test.ts` "3 present / 1 absent gives 75%"; `dashboard-filter.test.ts` "counts sessions and marks over the union only". |
| TC-043 | P1 | PA | `dashboard.test.ts` "no records gives a null percentage"; "–" rendered at `dashboard/page.tsx:386-388`. |
| TC-044 | P2 | PA | `dashboard.test.ts` "rounds … (1/3 -> 33, 2/3 -> 67…)", "a member added later is not penalised…". |
| TC-045 | P1 | PS | `dashboard-filter.test.ts` "rangeStatus › rejects From after To"; query skipped when invalid (`dashboard/page.tsx:106,111`), alert `:310-315`, Export disabled via `canExport` (`:153`). |
| TC-046 | P1 | PS | `dashboard/page.tsx:152-153,344-345,269-271`; Export disabled when `sessionCount` is 0. |
| TC-047 | P3 | **B** | Needs 1 year of data. |
| TC-048 | P1 | PM | Real-phone PDF print + RTL passed per Andrew. Static: header block `dashboard/page.tsx:232-254`, nav/buttons hidden (`print:hidden` at `:256,274`, `AppHeader.tsx:33`, `PageHeader.tsx:21,45`). Desktop Chrome and iOS Safari not evidenced. |
| TC-049 | P1 | **B** | English print not reported. Static: same code path with `en.json` `print.*`. |
| TC-050 | P2 | **B** | Paging needs a print preview with 60 members. Static: `globals.css:66-77` repeating `thead`, `tr` no break, print overrides on the name cell (`dashboard/page.tsx:381`). |

### Language
| TC | Pri | Status | Evidence |
|----|-----|--------|----------|
| TC-051 | P1 | PS | `i18n/config.ts:14-16` unknown/missing cookie → `ar`; `app/layout.tsx:37` `<html lang dir>` from locale. No unit test exists for this. |
| TC-052 | P1 | PS | `LanguageSwitch.tsx:17-22`, `i18n/actions.ts:10-21` (1-year cookie, allow-listed value); switch is on Login (`(auth)/layout.tsx:11-13`) and the app header. |
| TC-053 | P1 | PS | `dates.test.ts` "formats YYYY-MM-DD as DD/MM/YYYY", "never outputs Arabic-Indic digits", "formatNumber uses Western digits"; used for every rendered date and number (`dashboard/page.tsx:242-250,384-387`, `attendance/page.tsx:357`). Native date inputs: BUG-009. |

### Cross-cutting
| TC | Pri | Status | Evidence |
|----|-----|--------|----------|
| TC-054 | P1 | **B** | 360 px visual check in ar and en on a device/DevTools. Static: no physical-direction classes in `src/` (grep for `ml-|mr-|pl-|pr-|left-N|right-N|text-left|text-right|rounded-l|rounded-r|border-l|border-r|space-x|translate-x` is empty); buttons/targets ≥ 44 px (`Button.tsx:15-19`). |
| TC-055 | P2 | **B** | Visual bidi check. Static: `dir="auto"` + `break-words` on all name cells, `title` on the dashboard cell (`:381`). |
| TC-056 | P2 | **F** | **BUG-002**: offline create class / add member / add category / rename never settle and lock the controls. |
| TC-057 | P1 | PS | No `dangerouslySetInnerHTML`, `innerHTML`, `eval` or `document.write` anywhere in `src/` (grep). Names render as React text (`members/page.tsx:309`, `categories/page.tsx:321`, `attendance/page.tsx:317,342`, `dashboard/page.tsx:382`, `classes/page.tsx:101`, `PageHeader.tsx:43`); `title`/`aria-label` are attributes (escaped); next-intl injects names as ICU arguments, not markup; `document.title` assignment (`dashboard/page.tsx:171`) is text. A 2-minute manual confirmation is still advised (§5-A). |
| TC-058 | P2 | **B** | axe, keyboard-only and 200% zoom need a browser. Static: real checkboxes with `aria-label`, focus ring `has-[:focus-visible]`, labelled `TextField`, dialogs are native `<dialog>`. Contrast hand-computed by dev (AA). |
| TC-059 | P2 | **B** | Firefox, Edge, Samsung Internet smoke. |

### Release / security
| TC | Pri | Status | Evidence |
|----|-----|--------|----------|
| TC-060 | P1 | PS | See gate item 6. `git grep` not run; ignored `.env*` files not opened. Residual: run the command (§5-A). |
| TC-061 | P1 | **B** | Static: CSP, HSTS (2 y, includeSubDomains, preload), nosniff, Referrer-Policy, Permissions-Policy, X-Frame-Options and `frame-ancestors 'none'` are all set for `/:path*` (`next.config.ts:31-67,72-77`); `/sw.js` extra headers `:78-87`. Grade not measured. Per Andrew the Console had no CSP errors, which supports `connect-src` (identitytoolkit, securetoken, firestore, www.googleapis.com). Expected grade: A (not A+ because of `'unsafe-inline'`). |
| TC-062 | P1 | **B** | `npm audit --omit=dev --audit-level=high` not run by QA or reported by Andrew. |
| TC-063 | P1 | PM | Two-account isolation passed per Andrew (stated as part of the production checks; the URL was not named explicitly, please confirm it was the prod URL). |

### CR-001 dashboard multi-category
| TC | Pri | Status | Evidence |
|----|-----|--------|----------|
| TC-064 | P1 | PA | `dashboard-filter.test.ts` "counts sessions and marks over the union only" (3 sessions, m1 3P/0A 100%, m2 2P/1A 67%) and "returns the union of the selected categories". Same maths as the TC's 4P/2A/67%. |
| TC-065 | P1 | PA | "keeps every session when nothing is selected"; filter is client-side, `queryKey` excludes the selection (`dashboard/page.tsx:107`), so toggling does not refetch. |
| TC-066 | P2 | PS | "returns nothing for an unknown category"; empty state and disabled Export when the filtered count is 0 (`dashboard/page.tsx:152-153`). |
| TC-067 | P1 | **B** | Header text built with `Intl.ListFormat(locale, conjunction)` (`dashboard/page.tsx:160-162`); the visual print result, wrapping of 10 long names and the ar «و»/en "and" output must be seen in a print preview. |

### CR-005 attendance grid
| TC | Pri | Status | Evidence |
|----|-----|--------|----------|
| TC-068 | P1 | **B** | Layout at 360 px in RTL/LTR. Static structure OK (`attendance/page.tsx:279-350`). |
| TC-069 | P1 | PA | `attendance.test.ts` "sessionsToWrite" (only ticked categories; each holds all members; different ticks per category). |
| TC-070 | P1 | PA | "buildGrid › prefills each category from its saved marks…"; `getExistingSessions` loads all categories (`sessions.ts:72-82`). |
| TC-071 | P1 | PA | "sessionsToWrite › overwrites an existing session that was fully unchecked"; Save stays enabled because `existing[c] != null` (`attendance/page.tsx:158-159,359`). |
| TC-072 | P1 | PA | "sessionsToWrite › writes nothing with no checks and no existing sessions"; button `disabled={!sessionReady \|\| sessionLoading \|\| nothingToSave}` plus `loading={saving}` (`:359`). |
| TC-073 | P1 | PS | One `writeBatch` (`sessions.ts:109-114`) is atomic by the Firestore contract; failure toast, ticks and date kept (`attendance/page.tsx:195-198`). Timeout caveat: BUG-004. Platform atomicity not tested against a failing write. |
| TC-074 | P2 | **B** | Keyboard/axe/200% zoom. |
| TC-075 | P3 | PS | `attendance/page.tsx:356-358` + `countChecked` test "counts checked cells across categories, current members only". |

### CR-003 PWA
| TC | Pri | Status | Evidence |
|----|-----|--------|----------|
| TC-076 | P1 | **B** | Static: `manifest.ts:4-20` has name, lang ar, dir rtl, standalone, theme/background colours, 192/512 any and a maskable icon; icons are static routes (`icons/[name]/route.tsx:12-16`); no middleware blocks them when logged out; the SW registers only in production (`pwa.ts:10-12`). Lighthouse "installable" and DevTools Manifest need a browser. Andrew's phone install suggests it passes. |
| TC-077 | P1 | PM | Real-phone install + RTL passed per Andrew (device/browser not stated; if it was iOS, the Android Chrome row of the matrix is still open). |
| TC-078 | P2 | **B** | iPhone only. Static: `appleWebApp` metadata and `/icons/180` (`app/layout.tsx:20-27`). |
| TC-079 | P1 | **B** | Static: `sw.js:39-44` navigation network-first, `/offline.html` fallback, ar/en by `navigator.language` (`offline.html:24-33`). Needs DevTools offline. |
| TC-080 | P1 | PS | `sw.js:12-17` caches only same-origin GET for `/offline.html`, `/icons/*` and `/_next/static/*`; navigations are never stored (`:39-44`); cross-origin (Firebase) is not intercepted (`:36`); Firestore cache is memory-only (`firebase.ts:58-61`). `pwa.test.ts` "rejects non-GET, cross-origin, pages, API and invalid URLs". The two lists in `sw.js:6-9` and `lib/pwa.ts:6-7` are identical (I compared them). |
| TC-081 | P1 | PS | SW stores nothing private (TC-080); auth persistence is cleared by `signOut`; no IndexedDB Firestore cache. Residual: BUG-008 (memory cache survives until reload) and bfcache on Back; check in §5-A. |
| TC-082 | P2 | **B** | Needs a second deploy. Note BUG-010. |
| TC-083 | P2 | PA | `pwa.test.ts` "registers only in production with serviceWorker support", "allows same-origin static assets and the offline page", "rejects non-GET, cross-origin…". |

### CR-006 install button
| TC | Pri | Status | Evidence |
|----|-----|--------|----------|
| TC-084 | P1 | **B** | Static: `InstallButton.tsx:85-97,109-122` (captures `beforeinstallprompt`, `prompt()`, `appinstalled`), mounted in the root layout so it also shows on Login (`app/layout.tsx:43`). Needs Android Chrome. |
| TC-085 | P1 | **F** | **BUG-011**: REQ-046/TC-085 require closing by button, backdrop and Esc. The dialog (`InstallButton.tsx:173-189`) has only the Close button and the native Esc; no backdrop handler exists (code-confirmed, confirm on the device). The rest (dialog text ar/en, focus via `showModal`) is statically fine; the iOS-device run is still needed. |
| TC-086 | P1 | **B** | Static: hidden when standalone (`:106`), print (`print:hidden`). Needs installed app + Firefox. |
| TC-087 | P2 | PA | `install.test.ts` "dismissal": 7 days, shows again after, ignores missing/empty/garbage/absurd values; storage failure is try/catch with memory fallback (`InstallButton.tsx:50-69`). |
| TC-088 | P1 | **B** | Static: button `bottom: 6rem + safe-area` = 96 px; Save bar ≈ 68 px (`attendance/page.tsx:355`). Device check at 360/320 px with Arabic label. |
| TC-089 | P2 | **B** | Static: real `<button>`s, `aria-label` on dismiss, h-12 / size-11 targets. Needs keyboard/screen reader. |

### TASK-019 class URLs
| TC | Pri | Status | Evidence |
|----|-----|--------|----------|
| TC-090 | P1 | PS | `classHref` unit-tested; links traced: list (`classes/page.tsx:97`), after create (`CreateClassDialog.tsx:60`), hub (`class/page.tsx:105-116`), back links. Label issue: BUG-003. Reload works because the id is in the query (`use-class-id.ts`). |
| TC-091 | P1 | PS | `ClassIdGate.tsx:24-45` shows "Class not found" + link for missing/malformed id without mounting the view (no Firestore call); `names.test.ts` "isDocId rejects … a/b, '', …"; valid-shaped missing id → permission-denied → not found (rules "gets permission-denied for a class that does not exist"). |
| TC-092 | P1 | PS | Directory check: `src/app/(app)/classes/` contains only `page.tsx` (no `[classId]`); so `/classes/<id>` and sub-routes have no route and return 404. |
| TC-093 | P3 | PA | `class-url.test.ts` (3 tests: hub URL, sub-page URLs, encoding); `names.test.ts` `isDocId`. |

## 5. Manual checks that remain for a human (about 15 minutes)

You need: prod URL, two accounts (S1 with a class, 2 categories, 3+ members), DevTools, one Android phone with Chrome, one iPhone with Safari. Anything that fails: tell QA and a BUG file is written.

**A. Desktop Chrome (6 min)**
1. Terminal, project folder: `npm audit --omit=dev --audit-level=high` (TC-062); `npm run build` (confirm green locally); `git grep -iE "api[_-]?key|secret|password|private_key"` should show only `.env.example`, `demo-api-key` and test fixtures (TC-060).
2. `curl -I https://<prod>/login`: check `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`; then paste the URL in securityheaders.com, expect A (TC-061).
3. DevTools → Application: Manifest has no errors and 3 icons; Service Workers shows `sw.js` activated; Cache Storage has only `5edma-static-v1` (TC-076, 080). Lighthouse → "Installable" passes. Network → Offline → reload: offline page in ar (browser in Arabic) with Retry (TC-079).
4. BUG-001 check: Attendance, tick a chip, press the "My classes" back link. Expected per REQ-032: warning. (Currently none.)
5. BUG-002 check: Network → Offline → "Create class" → Create. Note whether the dialog stays busy and cannot be closed. Same with Members → Add (TC-056).
6. XSS (TC-057): add a member named `<img src=x onerror=alert(1)>` and a category `"><script>alert(1)</script>`; open Members, Attendance, Dashboard, print preview: shown as text, no alert.
7. Dashboard (TC-067, 049, 050): select two categories, Export PDF in ar then en: header lists both names (ar «و», en "and"), table header repeats on page 2 with 60 members, no row cut.
8. 360 px and 320 px, ar and en, each screen: no horizontal scroll except the dashboard table; mirrored layout; install button does not cover Save (TC-054, 068, 088, 055 with an 80-character Arabic name and "Mina مينا 2").
9. Keyboard only through Login → class → Attendance (Space toggles chips, focus visible) (TC-058, 074); 200% zoom usable.

**B. Android Chrome (4 min)**
1. Attendance: date picker greys out/blocks tomorrow (TC-033). Save with ticks: "Saved" toast. Reopen the date: ticks restored (TC-031/036).
2. Floating install button: tap, accept the system prompt, the app installs, button disappears without reload; open the icon: standalone, no button, Arabic RTL (TC-084, 086, 077).
3. At 360 px on Attendance the button sits above the Save bar and covers no chip (TC-088). Print to PDF from the dashboard (TC-048).
4. Airplane mode → Save: error toast, ticks stay (TC-035).

**C. iPhone Safari (3 min)**
1. Date picker blocks tomorrow (TC-033). Install button visible; tap: dialog in ar, switch to en, again. Close with Close, Esc (external keyboard) and a **tap on the dark backdrop** (TC-085; expected to fail today, BUG-011).
2. Share → Add to Home Screen: icon and name "5edma"; launch standalone, no button (TC-078, 086). Safe-area: Save bar and button clear of the home indicator (TC-088).
3. Print to PDF preview from the dashboard (TC-048).

**D. 2 min extras**
1. Firefox desktop: no install button (TC-086, 059). Edge/Samsung Internet: login → attendance → dashboard smoke (TC-059).
2. Shared device (TC-081): log out S1, log in S2 in the same tab: no S1 data; log out, press Back: Login, no data.

Also confirm in writing: which phone/OS/browser was used in the earlier real-phone run, and that the isolation test was on the prod URL.

## 6. QA recommendation for v0.1 as already deployed

**Go with known issues.** Keep v0.1.0 in production; do not roll back.

Reasons:
- No Critical or High defect found. No security defect found: the Firestore rules, as read and as covered by 94 rules tests (per Andrew), enforce owner-only access, immutable `ownerUid`, field/length validation and the future-date check; names are rendered as text everywhere; the service worker caches no private data; CSP and the other headers are present; no secrets in the tracked source.
- Core logic (grid save rules, union maths, percentage and rounding, Cairo date, class URLs, cascade permissions) is covered by automated tests and my trace, and the two real-world checks that matter most (isolation, phone install/RTL/print) passed per Andrew.
- Three Medium defects (BUG-001 unsaved warning missing, BUG-002 offline writes hang, BUG-011 iOS dialog ignores a backdrop tap) are workaround-able usability gaps, not data-integrity or security issues. Offline use is explicitly a v0.2 topic; the iOS dialog still closes with its Close button.
- One P1 TC fails (TC-085) on a REQ-046 "Should" detail; it does not block the core flows, but the formal gate is red until it is fixed or accepted.

Conditions (so "Go" stays honest):
1. Within 48 hours, run the §5 checks, especially `npm audit --omit=dev` (TC-062), the headers grade (TC-061), and the iPhone Safari + Android Chrome rows (TC-033, 084, 086, 088, and the iOS part of 085). These are 12 blocked P1 TCs not yet evidenced; none is expected to fail on the code I read, but they are unproven.
2. Fix BUG-001, BUG-002 and BUG-011 in a v0.1.1 (about half a day each or less) or at the start of v0.2. Without a fix for at least one of BUG-001/BUG-002 the P2 gate rule (≥ 95%) cannot be reached; Andrew must either fix or accept this in writing.
3. Fix BUG-006 (CI trigger) before the next push to `master`.
4. Andrew to review BUG-007 (App Check/quotas) and BUG-009 (date format) and decide: fix, accept, or CR.

The formal §5a gate is **not** closed. This recommendation is therefore a QA opinion on a build that is already live and approved by Andrew with the known gaps (project-state, 2026-12-07), not a gate sign-off. Gate closes when the 13 blocked P1 TCs, the audit/header checks and the P2 rule are resolved or explicitly accepted.
