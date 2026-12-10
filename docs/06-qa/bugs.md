# 5edma v0.1: Bug register

Date: 2026-12-07 · Owner: qa-tester · Build under test: v0.1.0 as deployed (tag v0.1.0)
Method: static review of `src/`, `firestore.rules`, `public/sw.js`, `next.config.ts`, `messages/*.json`, `tests/` (no shell in this QA session, nothing was executed; see `test-report-v0.1.md`). Defects marked "code-confirmed" are visible in the source. Behaviour that depends on the Firestore SDK or a browser is marked "reproduce to confirm" with the exact steps.

Severity scale: Critical (data loss or security breach, no workaround), High (core flow broken, or data/security impact with a workaround), Medium (a requirement is not met or a control is locked, with a workaround), Low (cosmetic, edge case, hardening). Severity is about user impact; a failing P1 TC is tracked separately in the gate (see BUG-011).

## Summary

| Severity | Open | IDs |
|----------|------|-----|
| Critical | 0 | – |
| High | 1 | BUG-013 (fixed in code, pending device check) |
| Medium | 4 | BUG-001, BUG-002, BUG-011, BUG-012 |
| Low | 8 | BUG-003 … BUG-010 |

Release gate (test-plan §5, "no open Critical/High"): met. No code was changed by QA.
Update 2026-12-07 (second QA pass, with a shell): BUG-012 added from a real `npm audit` run; everything above is still static-only.
Update 2026-12-07 (v0.1.1 by developer, no shell): each entry below carries a Status line. Fixed in v0.1.1 (pending verification): BUG-001, 003, 004, 005, 006, 008, 009, 010, 011. Deferred to v0.2 (partial guard only): BUG-002. Open, needs Andrew: BUG-007, BUG-012. BUG-013 was fixed earlier (Andrew confirmed Export PDF works on iOS) and is unaffected.

---

## BUG-001 · Medium · No warning when leaving the attendance screen with unsaved checks

- **Status: Fixed in v0.1.1 (pending verification).** `use-unsaved-guard.ts`, `unsaved-guard.ts`; see dev-log "v0.1.1".

- Priority: P2 (fix in v0.1.1 or with v0.2 attendance work)
- Affects: TC-038 (P2, **Fail**) · REQ-032 (Must) · US-010
- Env: any browser/locale. Code-confirmed.
- Steps to reproduce:
  1. Open `/class/attendance?c=<id>`, tick any chip (grid is dirty).
  2. Tap the "My classes" back link, the app name in the header, Log out, or press the browser Back button / reload / close the tab.
- Expected (REQ-032, TC-038): "warn about unsaved changes when the servant changes the date **(or leaves the class)** while checks are unsaved"; Cancel keeps the screen and the checks.
- Actual: only the date change is guarded (`src/app/(app)/class/attendance/page.tsx:167-175`, dialog `:364-375`). There is no `beforeunload` listener and no navigation interception anywhere in `src/` (grep for `beforeunload|beforeUnload` returns nothing). All ticks are lost silently, including on a mobile browser Back gesture, which servants will use often.
- Suggested fix: while `dirty`, (a) add a `beforeunload` handler (covers reload, tab close, address-bar navigation), and (b) intercept in-app navigation: a capture-phase click handler on same-origin `<a>` elements that opens the existing `ConfirmDialog` (`att.discard.*`), plus `popstate` handling for browser Back (push a sentinel history entry while dirty). Add a unit test for the dirty-guard hook.

## BUG-002 · Medium · Writes made while offline or on a bad network never finish: no error, controls locked

- **Status: Resolved in v0.2 by TASK-016b (CODE DONE, UNVERIFIED, 2026-12-10), pending verification.** Every write is now non-blocking (queued locally, tracked by the sync tracker, never awaited); the v0.1.1 temporary guard is no longer used by any page or data file. Earlier status: v0.1.1 temporary guard (write actions disabled while offline, 15 s timeout). Verify with the manual checks in the dev-log entry "TASK-016b".

- Priority: P2
- Affects: TC-056 (P2, **Fail**) · REQ-005 / REQ-020 spirit · US-004, US-006…009 · NFR-001-adjacent UX
- Env: any browser, offline or flaky connection. Code-confirmed that there is no timeout or error path; the "promise never settles offline" behaviour is documented SDK behaviour and is also stated in `docs/05-dev/dev-log.md` (TASK-008 note) for `setDoc`; **reproduce to confirm** with the steps below.
- Steps to reproduce:
  1. Log in, open "My classes". DevTools → Network → Offline (or airplane mode).
  2. "Create class" → type a name → Create. Repeat on Members ("Add"), Categories ("Add"), and inline Rename.
- Expected (TC-056): localised error ("Connection problem..."), typed text kept, controls usable again.
- Actual:
  - `createClass`, `addMember`, `addCategory`, `renameMember`, `renameCategory` (`src/lib/data/classes.ts:22`, `members.ts:57,70`, `categories.ts:57,70`) call `addDoc`/`updateDoc` with no offline pre-check and no timeout. Only `saveSessions` has one (`sessions.ts:15,105-123`).
  - Create-class dialog: `submitting` stays true; Cancel is `disabled={submitting}` and Esc is ignored (`CreateClassDialog.tsx:82-85,106`), so the modal cannot be closed without a reload.
  - Add forms: the Add button spins forever (`members/page.tsx:127-136`). Rename: Save and Cancel are both disabled and Esc is ignored while `renaming` (`:146-150,298-302`).
  - When the connection comes back, the queued write is applied (memory cache only), so the item appears later with no feedback; if the user reloads first, the write is lost silently.
- Suggested fix: extract the offline pre-check + timeout from `saveSessions` into a shared helper (`withWriteTimeout(promise)`, reject with code `unavailable`) and use it in all five functions; map the error through `dataErrorKey` (already gives `err.network`); never disable Cancel/Esc on a pending network call (or enable it after the timeout). Add unit tests with a never-resolving promise and fake timers.

## BUG-003 · Low · Back link on class sub-pages says "My classes" but goes to the class hub

- **Status: Fixed in v0.1.1 (pending verification).** New key `class.backToClass` ("Back to class").

- Affects: TC-090 (P1, still Pass: URLs are correct) · REQ-007 UX · US-005
- Env: ar and en, all four sub-pages. Code-confirmed.
- Steps: open Members, Categories, Attendance or Dashboard of any class. The back link text is `t("class.back")` = "My classes" / «فصولي» (`members/page.tsx:191`, `categories/page.tsx:202`, `attendance/page.tsx:203`, `dashboard/page.tsx:186`) but its `href` is `classHref(classId)` (the hub).
- Expected: label matches the destination (the class name, or "Back to class").
- Actual: label says "My classes"; tapping it lands on the class hub, not the list. Confusing, especially when the user then taps "My classes" again on the hub.
- Suggested fix: new message key (e.g. `class.backToClass`: "Back to class" / «العودة إلى الفصل») used on the four sub-pages; keep `class.back` for the hub and for the not-found links. ar/en parity test already guards the keys.

## BUG-004 · Low · "Not saved" toast can be wrong: a timed-out attendance save may still be committed later

- **Status: Resolved in v0.2 by TASK-016b (CODE DONE, UNVERIFIED, 2026-12-10), pending verification.** The 15 s race, `confirmPendingSave` and the "couldn't confirm" toast are gone: attendance save returns once the batch is queued locally and the sync tracker reports the outcome (strip + failed list). Earlier status (v0.1.1): neutral "couldn't confirm" toast.

- Affects: TC-035 and TC-073 ("nothing written") · REQ-020 · US-010
- Env: slow or flapping connection where `navigator.onLine` stays `true`. Code-confirmed; reproduce with DevTools "Slow 3G" plus a short stall.
- Code: `saveSessions` rejects after `SAVE_TIMEOUT_MS = 15 s` (`src/lib/data/sessions.ts:114-123`) but the underlying `batch.commit()` keeps going and the SDK sends it when the network returns (the doc comment at `:92-94` and the dev-log admit it). The page shows `att.saveErr` "Not saved ... Your marks are kept" (`attendance/page.tsx:195-198`) although the data may be saved a moment later. The baseline is not reset, so the grid still looks dirty.
- Impact: low (same marks, same document, idempotent), but the toast is untrue, and a user who edits further and saves again can reorder writes.
- Suggested fix: on timeout, show a neutral message ("Couldn't confirm the save. Check the connection, then reopen the date to see what was saved") and re-run `getExistingSessions` when the connection returns; or disable the network (`disableNetwork`) on timeout and re-enable it after the user retries. Real fix arrives with the v0.2 persistence design (ADR-002).

## BUG-005 · Low · Typing a date by hand fires the handler for intermediate dates (desktop Chrome/Edge)

- **Status: Fixed in v0.1.1 (pending verification).** `isCompleteDate` / `MIN_DATE` (2020-01-01) on both screens, plus `min` on the inputs.

- Affects: TC-033, TC-038 · REQ-016 · US-010; also the dashboard From/To (REQ-022)
- Env: desktop Chrome/Edge (segmented date field). Code-confirmed; reproduce: type the year digit by digit.
- Actual: each keystroke in the year segment yields a valid ISO value (`0002-12-07`, `0020-…`, `0202-…`, `2026-…`). Attendance: `onDateChange` accepts any past date (`attendance/page.tsx:167-175`), so with unsaved checks the "Discard unsaved changes?" dialog pops up on the first keystroke, and otherwise up to 4 sets of session reads fire (Spark read quota). Dashboard: `onDateChange` accepts any real date (`dashboard/page.tsx:155-158`), so queries run for ranges starting in year 2, 20, 202. Final state is correct (stale responses are dropped).
- Suggested fix: add a `min` (e.g. 2020-01-01) to both inputs and reject values below it in `isSelectableDate` / the dashboard handler; optionally apply the date on blur.

## BUG-006 · Low · CI does not run for pushes to the production branch

- **Status: Fixed in v0.1.1 (pending verification).** `branches: [main, master]`. Making the check required before Vercel promotes is still a GitHub/Vercel setting for Andrew.

- Affects: test-plan §4 entry criteria, §5a "CI first run is green" · process
- Evidence: `.github/workflows/ci.yml:3-6` triggers on `pull_request` and `push` to `main`; `docs/project-state.md` says the Vercel production branch is `master`. A direct push to `master` triggers Vercel but no CI (lint, typecheck, tests, rules, audit).
- Suggested fix: `branches: [main, master]` (or rename the branch); make the check required before Vercel promotes.

## BUG-007 · Low · No abuse control on open sign-up and unbounded writes (Spark quota)

- **Status: Open: needs Andrew.** Options documented in `docs/07-release/handover.md` section 8; needs Firebase console setup.

- Affects: NFR-001 · security.md baseline (OWASP ASVS L2 resource/anti-automation) · REQ-001
- Evidence: `docs/01-sales/solution-outline.md:124` says the Firebase config is "protected by rules + App Check"; no App Check exists in `src/` (grep for `appCheck|ReCaptcha` finds nothing). Anyone can create accounts, and rules allow an owner to create unlimited classes/members/categories/sessions (`firestore.rules:78,83,90,103`). The daily Spark read/write quota can be exhausted by a script, which would stop the real servants.
- Impact: low for one church today; availability risk if the URL is shared.
- Suggested fix: enable App Check (reCAPTCHA v3 or Enterprise) in monitor mode, then enforce; restrict the API key by referrer (TASK-013 item, confirm done); set a Firebase budget/quota alert. Needs a CSP update for the reCAPTCHA hosts if added.

## BUG-008 · Low · Logout leaves the in-memory Firestore cache alive until the next page load

- **Status: Fixed in v0.1.1 (pending verification).** `window.location.replace("/login")` after `signOut`.

- Affects: TC-081 (P1, static Pass with this note) · REQ-003, REQ-035 · NFR-001
- Evidence: `logOut()` only calls `signOut` (`src/lib/auth.ts:24-26`); the `Firestore` instance with `memoryLocalCache()` is kept for the page's lifetime (`src/lib/firebase.ts:58-65`). On a shared device, S2 logging in on the same tab (SPA navigation, no reload) still has S1's documents in memory. Server rules still protect everything while online (reads go to the server and are denied for foreign docs), so this is only exposed to an offline cache hit on a foreign class URL.
- Suggested fix: after `signOut`, do a hard navigation (`window.location.assign("/login")`) instead of `router.replace`, or `terminate(db)` and reset the `instance` singleton.

## BUG-009 · Low · Native date inputs show the device's date format and digits, not DD/MM/YYYY with 0-9

- **Status: Fixed in v0.1.1 (pending verification).** Native picker kept; a `formatDate` text (DD/MM/YYYY, 0-9) is shown under the attendance date and dashboard From/To.

- Affects: TC-053 (P1; app-rendered text passes) · REQ-031, BR-09 · US-014
- Evidence: attendance and dashboard use `<input type="date">` (`attendance/page.tsx:281-289`, `dashboard/page.tsx:277-300`). Chrome/Safari render it in the OS locale (en-US phone: MM/DD/YYYY; ar locale: Arabic-Indic digits possible). The dev-log lists this as "found, not fixed" (item 9). The native picker was approved in the design review, so this may be accepted as a deviation.
- Suggested fix (cheap): show the chosen date as text under the field using `formatDate(date)` (DD/MM/YYYY, Western digits), or record the deviation in the SRS as accepted.

## BUG-010 · Low · Service worker cache never rotates; stale static files accumulate and icon updates do not propagate

- **Status: Fixed in v0.1.1 (pending verification).** `/sw.js?v=<NEXT_PUBLIC_BUILD_ID>`; cache `5edma-static-<id>`; old caches deleted on activate.

- Affects: TC-082 (P2) · REQ-035, NFR-007
- Evidence: `public/sw.js:4` has a fixed `VERSION = "v1"`; static assets are cache-first and put into `5edma-static-v1` forever (`:49-60`); the old cache is only deleted when VERSION changes (`:27`). Every deploy adds new hashed `/_next/static/*` files and the old ones are never evicted, so storage grows over time on installed phones. The precached `/icons/*` are cache-first with fixed URLs, so a changed icon never reaches existing users.
- Suggested fix: derive VERSION from the build ID (replace at build time) or cap the cache (delete entries not referenced after N days); serve icons network-first, or version their URLs.

## BUG-011 · Medium · iOS install-instructions dialog does not close on a backdrop tap

- **Status: Fixed in v0.1.1 (pending verification on an iPhone).** Backdrop tap handler, inner padding wrapper, explicit focus restore.

- Priority: P2 (small fix). Note: TC-085 is a P1 TC, so the §5a gate stays red until this is fixed or accepted.
- Affects: TC-085 (P1, **Fail**) · REQ-046 ("closable by button, backdrop and Esc") · US-018
- Env: iPhone/iPad Safari (and any browser where the dialog opens). Code-confirmed; confirm on the device.
- Code: `src/components/InstallButton.tsx:173-189`. The `<dialog>` is opened with `showModal()` and has only `onClose`, a Close button and the native Esc. There is no click handler on the dialog/backdrop, and a native modal `<dialog>` does not close on a backdrop click by itself, so tapping outside does nothing.
- Steps: iPhone Safari → tap "Install app" → tap the dark area outside the dialog.
- Expected: dialog closes, focus returns to the button. Actual: dialog stays open (Close button and Esc still work, so there is a workaround).
- Suggested fix: `onClick={(e) => { if (e.target === e.currentTarget) setIosOpen(false); }}` on the `<dialog>` (the dialog's own padding must then be on an inner wrapper so clicks inside the content do not hit the dialog element), or set `closedby="any"` where supported plus the handler for Safari.

## BUG-012 · Medium · `npm audit` reports 5 high advisories in production deps; the CI audit step is red

- **Status: Open: needs Andrew.** Exact commands are in the dev-log ("v0.1.1", "Not done on purpose"); `package.json` dependencies were not touched.

- Priority: P2 (needs a decision before the next release; not a live exposure)
- Affects: test-plan §5a item 4/6 · security baseline "dependency audit before every release" (CLAUDE.md) · CI
- Env: `D:\WORK\Agency\5edma`, Node 24.18, firebase 12.19.0, run 2026-12-07.
- Steps: `npm audit --omit=dev --audit-level=high` → exit 1, "5 high severity vulnerabilities". `.github/workflows/ci.yml:54-55` runs exactly this command and fails on high, so CI cannot go green.
- Findings:
  - `@grpc/grpc-js@1.9.16` (via `firebase` → `@firebase/firestore@4.17.2`, pinned `~1.9.0`): GHSA-m9gg-hp2v-232j (gRPC **server** `getAuthContext`) and GHSA-f596-whhp-79r4 (error text sent by gRPC **server** handlers). Still pinned to `~1.9.0` in the latest `@firebase/firestore` 4.20.0, so there is no upstream fix to upgrade to yet.
  - `websocket-driver@0.8.2` (via `firebase` → `@firebase/database` → `faye-websocket`): GHSA-mxfr-rg9v-vp3c and GHSA-pgmr-8h6h-x8vv (WebSocket **server** crash / memory use). Fix exists and is non-breaking.
- Reachability (evidence, not assumption): the app uses only the Firestore **client** SDK in the browser (`grep firebase/database src` → none; no `firebase-admin`; no gRPC/WebSocket server). `grep -rE "@grpc/grpc-js|websocket-driver|faye-websocket" .next/static` → 0 files, so neither package is in the JS sent to users. Both appear only in the server functions' file-trace lists (`.next/server/**/*.nft.json`), which means they are copied to Vercel but the app never calls them. So: advisory present, **not exploitable in this app as built**.
- Do **not** run what `npm audit` suggests (`npm audit fix --force`): it proposes `firebase@9.14.0`, a breaking downgrade of three major versions.
- Suggested fix (developer decision): (1) `npm audit fix` for `websocket-driver` (non-breaking); (2) for grpc-js either add an `overrides` entry `"@grpc/grpc-js": "^1.14.7"` (already what `firebase-tools` uses) and re-run `npm test` + `npm run test:rules`, or document an accepted-risk entry with the reachability evidence above and make the CI step ignore these two advisory IDs; (3) re-check when `firebase` releases a `@firebase/firestore` that drops the `~1.9` pin (latest on npm today: firebase 13.4.0).
- Needs Andrew's call if the risk is accepted instead of fixed (release gate wording: Critical/High bugs need written acceptance; this one is filed Medium because it is not reachable, but the audit tool itself rates the advisories High).

## BUG-013 · High · "Export PDF" does not produce a PDF on iPhone (Safari and installed app)

- Note: reported as "BUG-012" by the requester, but BUG-012 was already used (npm audit); registered as BUG-013.
- Priority: P1 (US-013 is unusable on iOS, and the app is mainly used on phones). Status: fixed in code, pending device check.
- Affects: REQ-027 · US-013 · SCR-006 · TASK-011
- Env: real iPhone, reported by Andrew; it is not known whether it was Safari or the installed (standalone) app, so both are covered.
- Steps: iPhone → dashboard with sessions → "Export PDF".
- Expected: a PDF file the user can save or share. Actual: only `window.print()` ran. In an installed PWA on iOS it is a no-op (nothing happens); in Safari it opens a print preview from which saving a PDF is not obvious.
- Root cause: single strategy (`window.print()`) with no iOS/standalone path.
- Fix: desktop and Android keep `window.print()`. iOS/iPadOS or standalone builds the PDF in the browser (html2canvas + jspdf, loaded on click), one A4 page image per page, split at row boundaries with the table header on every page, then shares it (`navigator.share({files})`) or downloads it. See dev-log "BUG-013".

---

## Observations (not filed as bugs)

1. Re-saving an old date writes explicit `false` for members added after that date, so they count as absent for it on the dashboard (REQ-018/BR-05 as written; it conflicts with the spirit of BR-06 "not penalised"). Needs a product decision, not a code fix.
2. `today` is fixed when the Attendance and Dashboard pages mount; a page left open past midnight (Cairo) keeps the old `max` until reopened (documented in dev-log).
3. `rules` gap noted in the code and accepted: in winter the +3 h margin lets "tomorrow" through between 23:00 and 24:00 Cairo (`firestore.rules:57-68`); the client `max=today` blocks it.
4. The `<title>` and header use the Arabic app name «خدمة» (`ar.json app.name`) while the manifest/installed name is "5edma" (`manifest.ts:5-6`). SRS REQ-033 names "5edma"; confirm the brand decision.
5. `common.comingSoon` is an unused message key (the placeholder page was removed).
6. `CategoryMultiSelect` does not close on Esc or outside click (dev-log item 2, accepted).
7. Dashboard stays on the previous results while From > To (by design, TC-045); the numbers shown then no longer match the fields.
8. CSP uses `'unsafe-inline'` for scripts (accepted risk, architecture §7). securityheaders.com will therefore cap at A, not A+.
