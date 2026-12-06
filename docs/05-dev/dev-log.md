# 5edma — Dev Log

## 2026-12-01 · TASK-001 · Project scaffold + CI

Status: **Implemented, NOT verified.** The developer session had no shell, so no command (`create-next-app`, `npm install`, lint, typecheck, test, build, `git`) was run. The files below were written by hand to match `create-next-app` (Next 16, TS, App Router, Tailwind v4, ESLint flat config, `src/`). Someone must run the verification steps below before this goes to review.

The folder is not a git repo yet, so there is no `feat/TASK-001-scaffold` branch or commit yet.

### Files
- `package.json`: scripts `dev`, `build`, `start`, `lint` (`eslint .`), `typecheck` (`next typegen && tsc --noEmit`), `test` (`vitest run`), `format` and `format:check`.
- `tsconfig.json`, `next.config.ts` (only `poweredByHeader: false`; headers/CSP and next-intl come later), `eslint.config.mjs`, `postcss.config.mjs`, `vitest.config.ts`, `.prettierrc.json`, `.prettierignore`.
- `src/app/layout.tsx` (`<html lang="ar" dir="rtl">`), `src/app/page.tsx` (placeholder showing only the product name), `src/app/globals.css`.
- `tests/unit/env-example.test.ts`: NFR-001 guard. `.env.example` has exactly the 5 expected keys, all empty.
- `.env.example` (from architecture §6) and `.gitignore` (ignores `.env*` except `!.env.example`, plus `.next`, `.vercel`, firebase logs and `next-env.d.ts`).
- `firebase.json`: Firestore `(default)` database, `location: europe-west1`, rules/indexes paths, and emulators (auth 9099, firestore 8080, UI).
- `.firebaserc`: `default` = `demo-5edma` (emulator-only, so it cannot touch a real project). `dev` and `prod` aliases are placeholders.
- `firestore.rules` (deny-all placeholder) and `firestore.indexes.json` (empty). Both are replaced in TASK-004.
- `.github/workflows/ci.yml`: npm ci → lint → typecheck → unit tests → rules tests (Java 21 + `firebase-tools emulators:exec`, **skipped until `tests/rules/**/*.test.ts` exists**) → build → `npm audit --audit-level=high`. Permissions are `contents: read`.
- `README.md`: setup plus a short "Deploy to Vercel" section.

### How to verify (run in the project root)
```bash
npm install            # creates package-lock.json; commit it (CI uses npm ci)
npm run lint
npm run typecheck
npm test               # expect 2 passing tests
npm run build
npm run format:check   # run `npm run format` first if it complains
npm audit --audit-level=high
npm run dev            # http://localhost:3000 shows "5edma", RTL
```

### Known limitations and risks
- **Not executed.** Versions are caret ranges (`next ^16.0.10`, `react ^19.2.3`, `eslint ^9`, `tailwindcss ^4`, `vitest ^3`, `typescript ^5`). If `npm install` reports a peer conflict, the fastest fix is to compare with a fresh `npx create-next-app@latest` output.
- `typecheck` relies on `next typegen` (Next ≥15.5) to generate `next-env.d.ts` and route types on a clean clone. If it is unavailable, use `next build` before `tsc`, or commit `next-env.d.ts`.
- `package-lock.json` does not exist yet. CI `npm ci` fails until it is committed.
- `firebase.json` `location` only applies if the CLI creates the database. In practice the region is chosen when the database is created in the console, so pick **europe-west1** there.
- Folders from architecture §5 (`messages/`, `src/components`, `src/i18n`, `src/lib`, `tests/rules`) are created by the tasks that fill them. They were not added as empty placeholders.
- Firebase project IDs must start with a letter, so `5edma-dev` / `5edma-prod` (architecture §6) are **invalid IDs**. Use something like `edma-dev` / `edma-prod` and put the real IDs in `.firebaserc`.

### New dependencies
Only what `create-next-app` installs, plus `prettier` (MIT) and `vitest` (MIT). Both are actively maintained. No runtime dependencies besides next/react.

### Follow-ups
- TASK-004 adds the `test:rules` script, `firebase-tools` and `@firebase/rules-unit-testing` devDeps, and `tests/rules/`. The CI step then turns on automatically.
- Connecting the repo to Vercel is manual (see the README). It belongs to Andrew.

## 2026-12-01 · TASK-002 · i18n, RTL shell and UI primitives

Status: **Implemented, NOT verified.** The developer session had no shell again, so `npm install`, lint, typecheck, test and build were **not run**. TASK-001 is also still unverified, so run both together. There is no git repo, so there is no `feat/TASK-002-i18n-shell` branch or commit.

Implements REQ-029, REQ-030, REQ-031, NFR-002, NFR-006 · US-014.

### Files
- `package.json`: added `next-intl ^4` (dependency). No other new deps: no icon library, toast library or clsx. Icons are inline SVG and `src/lib/cn.ts` joins class names.
- `next.config.ts`: wrapped with `createNextIntlPlugin("./src/i18n/request.ts")`.
- `src/i18n/config.ts`: locales `ar`/`en`, default `ar`, cookie name `NEXT_LOCALE`, `resolveLocale` (unknown → `ar`) and `localeDir`.
- `src/i18n/request.ts`: next-intl request config **without routing**. It reads the cookie and sets `timeZone: Africa/Cairo`.
- `src/i18n/actions.ts`: `setLocale` server action. The value is checked against the allow-list because server actions are public endpoints. Cookie: 1 year, `path=/`, `SameSite=Lax`, `HttpOnly`, `Secure` in prod.
- `src/global.d.ts`: next-intl `AppConfig` augmentation, so message keys and `Locale` are typed. A typo in `t("…")` fails typecheck.
- `messages/ar.json`, `messages/en.json`: **all** keys from design-spec §4, nested. Deviations to avoid key collisions: `auth.password` → `auth.password.label` (+ `.hint`); `classes.placeholder` → `classes.namePlaceholder`; `categories.placeholder` → `categories.namePlaceholder`; `common.delete.aria` → `common.deleteItem.aria` (`common.delete` is the button label); `att.noMembers / link` → `att.noMembers` + `att.noMembersLink` (same for categories). Added `common.close` (toast dismiss label).
- `src/app/layout.tsx`: `<html lang dir>` from the cookie (server-rendered, so no flip after load), Cairo via `next/font/google` (subsets arabic+latin, `--font-cairo`), `NextIntlClientProvider`, `ToastProvider`, translated `<title>`.
- `src/app/globals.css`: design tokens from §5 as CSS vars mapped in `@theme inline` (`bg-primary`, `text-muted-foreground`, `outline-ring`, `bg-success`, `text-danger`, …), Cairo as `font-sans`, line-heights from the type scale, `prefers-reduced-motion` rule.
- `src/app/page.tsx`: placeholder now shows the translated name and tagline, the LanguageSwitch and today's Cairo date (`DD/MM/YYYY`) so the acceptance criteria can be checked by hand.
- `src/lib/dates.ts`: `todayCairo(now?)` → `YYYY-MM-DD`, `formatDate` → `DD/MM/YYYY` (throws `RangeError` on bad input), `formatNumber` (Latin digits).
- `src/lib/cn.ts`: `cn()` plus the shared `focusRing` class (2 px `--ring` outline, 2 px offset, `focus-visible` only).
- `src/components/`:
  - `Button`: variants default/outline/ghost/destructive; sizes `md` h-11, `lg` h-12, `icon` size-11; `loading` shows a spinner and disables the button.
  - `TextField`: visible label, hint, and error with icon; `aria-invalid` and `aria-describedby`.
  - `ConfirmDialog`: native `<dialog>` + `showModal()` (gives focus containment, inert background, Esc), `role="alertdialog"`, focus starts on Cancel, destructive variant, `busy`.
  - `Toast`: `ToastProvider` + `useToast().success/error(message)`; bottom-center; live regions are always mounted (`role="status"` and `role="alert"`); auto-dismiss after 3 s (success) or 6 s (error); dismiss button 44 px.
  - `EmptyState`: icon, title, body, action.
  - `PageHeader`: one `h1` (truncate, `title` and `dir="auto"`), optional back link with a chevron mirrored in RTL, actions at the end.
  - `LanguageSwitch`: shows the other language's name, calls `setLocale`, then `router.refresh()`.
- Tests: `tests/unit/dates.test.ts` (Cairo day vs UTC around midnight, year boundary, DD/MM/YYYY, no Arabic-Indic digits, bad input) and `tests/unit/messages.test.ts` (ar/en have the same keys and no empty strings).
- Grep check: no `ml-/mr-/pl-/pr-/left-/right-/text-left/right` in `src/`.

### How to verify
```bash
npm install                # adds next-intl; commit package-lock.json
npm run lint
npm run typecheck
npm test                   # expect 4 files: env-example (2), dates (7), messages (2)
npm run build              # needs internet: next/font fetches Cairo at build time
npm run format:check
npm run dev
```
Manual checks (http://localhost:3000):
1. In a private window, the page is Arabic, `<html lang="ar" dir="rtl">`, and the font is Cairo.
2. Click "English": the page becomes LTR English. Reload: it stays English (cookie `NEXT_LOCALE=en`, HttpOnly). Click "العربية" to switch back.
3. The date under the tagline is `DD/MM/YYYY` with digits 0–9 in both languages.
4. Press Tab: the language button shows a visible indigo focus ring and is at least 44 px tall.

### Known limitations and risks
- **Not executed.** Main risks: the next-intl major version (`^4`; peer range must include Next 16) and the typed-messages augmentation in `src/global.d.ts`. If that augmentation causes typecheck errors, delete the file; it is optional.
- Reading the cookie makes every route dynamic. That is expected here because the data pages are client-side anyway.
- `cn()` does not merge conflicting Tailwind classes (no `tailwind-merge`). Pass `className` only to add classes, not to override variants.
- The design spec mentions lucide-react and sonner, but architecture §5 allows no UI kit. Icons are inline SVG and the toast is custom. Later tasks can copy the SVG pattern.
- Print CSS (`@page`, `@media print`) is left to the dashboard/PDF task.
- No component tests: vitest runs in `node` and there is no `@testing-library/react`. Focus, 44 px targets and RTL are covered by the manual checks above and by QA.

### New dependencies
- `next-intl` (MIT, actively maintained, the i18n library named in the architecture).

### Follow-ups
- TASK-003 builds the app header (app name, LanguageSwitch, Log out) in `(app)/layout.tsx`. Auth pages should place LanguageSwitch the same way `page.tsx` does now.

## 2026-12-01 · TASK-004 · Firestore rules + indexes + emulator tests

Status: **Implemented, NOT verified.** The developer session had no shell again, so `npm install`, the emulator and the rules tests were **not run**. Nothing in this entry has been executed. There is no git repo, so there is no `feat/TASK-004-firestore-rules` branch or commit. "Deploy to dev" was skipped on purpose (Andrew does it manually, command below).

Implements REQ-008, NFR-001 (BR-02) · US-005 · TC-017, TC-018, TC-033 (rules part).

### Files
- `firestore.rules`: final rules from architecture §3.2, with these changes:
  - Sessions: `allow read` is split into `get` (a missing session in your own class returns "not exists") and `list` (requires `where('ownerUid','==',uid)`). This keeps a query without the owner filter from slipping through the `resource == null` branch.
  - `nameOk` also requires `name.trim().size() >= 1`, so whitespace-only names are denied.
  - `validDate` uses `d.split('-')` + `int()` instead of `d[0:4]` slicing (`split` is a documented string method; slicing was the less certain part). The regex now also checks month 01–12 and day 01–31.
  - New `idOk(categoryId)`: `^[A-Za-z0-9]{1,40}$` (the shape of Firestore auto-IDs). It keeps `/` and `_` out of the session ID and the `exists()` path.
  - The documented fallback (regex-only date check) is described in a comment next to `validDate`.
- `firestore.indexes.json`: the two composite `sessions` indexes from architecture §3.1 (`ownerUid+date`, `ownerUid+categoryId+date`).
- `vitest.rules.config.ts`: `tests/rules/**/*.test.ts`, node env, `fileParallelism: false` (one shared emulator), 20 s test timeout.
- `tests/rules/helpers.ts`: test env for `demo-5edma`, Alice/Bob/anonymous contexts, seed data (one class each, Alice's member/category/session, Bob's category).
- `tests/rules/classes.test.ts`, `tests/rules/named-subcollections.test.ts` (members + categories via `describe.each`, limits 80/40), `tests/rules/sessions.test.ts`. They cover the following:
  - Owner CRUD as allowed by SRS: classes create/get/list; members and categories create/get/list/rename/delete; sessions create/get/list (both dashboard queries)/re-save/member-cascade `deleteField`/delete.
  - Another user is denied get/list/create/update/delete, including creating in a foreign class with either uid.
  - Unauthenticated users are denied everything.
  - A foreign `ownerUid` on create is denied, and so is a foreign or missing category on a session.
  - Changing `ownerUid` is denied, as is changing a session's `date`/`categoryId` or `createdAt`.
  - Bad lengths (max and max+1, Arabic at the max), empty or whitespace names, non-string names, extra or missing keys, and client-chosen `createdAt`/`updatedAt` are denied.
  - Non-bool, null or non-map marks are denied, as are more than 500 marks.
  - A session ID that is not `{categoryId}_{date}`, malformed dates, and future dates (today+3 days, 2999-01-01) are denied. Today (Cairo) is allowed.
  - Class rename/delete is denied, even for the owner.
  - `getDoc` on a missing own session is allowed (`exists() === false`).
  - Also covered: default deny for unknown paths, collection-group queries denied, and list without the ownerUid filter denied.
- `package.json`:
  - New scripts: `test:rules` (`firebase emulators:exec --only firestore --project demo-5edma "npm run test:rules:vitest"`) and `test:rules:vitest` (`vitest run --config vitest.rules.config.ts`, only useful inside the emulator).
  - New deps: `firebase ^12` (dependency, because TASK-003 needs it at runtime anyway), `@firebase/rules-unit-testing ^5` and `firebase-tools ^14` (devDependencies).
  - Nothing from TASK-001/002 was removed.
- `.github/workflows/ci.yml`: the rules step now runs `npm run test:rules`. Before, it wrapped `test:rules` in a second `emulators:exec`. The `hashFiles` guard stays, so the step is now active.
- `README.md`: "Firestore rules" section (how to test, how to deploy to dev).

### How to verify
```bash
npm install                 # adds firebase, @firebase/rules-unit-testing, firebase-tools; commit package-lock.json
npm run typecheck           # tests/rules is covered by tsconfig's **/*.ts
npm run lint
npm test                    # unit tests only; rules tests are excluded from the default config
npm run test:rules          # needs Java 21 and port 8080 free
npm run format              # the test files were formatted by hand
npm audit --audit-level=high
```
First things to check if `test:rules` fails:
1. **Future-date check** (`sessions.test.ts` › "denies a future date" or "can save a session for today"). If the rules engine rejects `int()`/`timestamp.date()`/`let`, apply the documented fallback. Replace the body of `validDate` with `return d is string && d.matches('^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');` and set `FUTURE_DATE_CHECK_IN_RULES = false` at the top of `sessions.test.ts`. TASK-008's `max=today` picker plus a client check are then the only guard. Record that in this log.
2. **Arabic at the max length**. This assumes `string.size()` counts characters, not UTF-8 bytes. If it counts bytes, Arabic names would be limited to about half the length. Raise it as a question; don't silently double the limits.
3. **`name.trim()`**. If this is not supported, remove the trim clause and the whitespace-only test cases. The client still trims.
4. **Peer-dependency conflict** between `@firebase/rules-unit-testing` and `firebase`. Align the majors with `npm view @firebase/rules-unit-testing peerDependencies`.

### Deploy to dev (manual, Andrew)
Replace the `dev` alias in `.firebaserc` with the real project ID (it must start with a letter, so not `5edma-dev`). Then run:
```bash
npx firebase login
npx firebase deploy --only firestore:rules,firestore:indexes --project dev
```
Composite indexes take a few minutes to build. Check them in Console → Firestore → Indexes.

### Known limitations and risks
- **Not executed.** None of the rules behaviour above is confirmed until `npm run test:rules` passes.
- **Future-date tolerance is +1 day (as documented).** `request.time` is UTC, so in the Cairo evening the rules also accept "tomorrow". BR-07 is fully enforced only by the client. A tighter bound is `<= request.time + duration.value(3, 'h')`, which matches Cairo UTC+2/+3 exactly. That is an architecture change, so it is left as a proposal for Andrew/architect.
- `idOk` requires alphanumeric category IDs. That works as long as categories are created with `addDoc`/auto-IDs (TASK-007). The architecture sample `cat_02` would be rejected. This is intended and noted for TASK-007/008.
- Category-name uniqueness (BR-03) cannot be enforced in rules. This is an accepted risk per architecture §3.
- Rules do not check that `marks` keys are existing members. This is defensive on the dashboard (unknown IDs are ignored).
- `firebase-tools` as a devDependency adds a large transitive tree to `npm audit` (CI fails on high). If audit flags it, options are `npm audit --omit=dev` in CI or dropping the devDep and pinning `npx firebase-tools@14`. That is Andrew's/release-manager's call.

### New dependencies
- `firebase` (Apache-2.0, Google, actively maintained): client SDK, used by the tests now and by the app from TASK-003.
- `@firebase/rules-unit-testing` (Apache-2.0, Google): rules test harness.
- `firebase-tools` (MIT, Google): emulator + deploy CLI.

### Follow-ups
- Run the verification above (together with TASK-001/002), then commit on `feat/TASK-004-firestore-rules`.
- Andrew: deploy rules and indexes to dev (command above).
- Proposal: tighten the future-date tolerance from +1 d to +3 h (needs architect/Andrew). Done in the TASK-003 entry below.

## 2026-12-01 · TASK-003 · Firebase init + auth (sign up, log in, log out, guard)

Status: **Implemented, NOT verified.** No shell again: `npm install`, lint, typecheck, unit tests, rules tests, build and the browser flow were **not run**. Andrew reported the build for TASK-001/002/004 passes; nothing else is confirmed. No git repo, so no `feat/TASK-003-auth` branch or commit.

Implements REQ-001…005 · US-001, US-002, US-003.

### Files
- `src/lib/firebase-config.ts` (pure): reads the 4 `NEXT_PUBLIC_FIREBASE_*` values plus `NEXT_PUBLIC_USE_FIREBASE_EMULATORS`. Returns `{ok:false, missing:[names]}` when any value is empty. With the emulator flag set and no real values, it falls back to demo placeholders (`demo-5edma`), so the emulators work with zero env.
- `src/lib/firebase.ts`: `getFirebase()` is lazy, browser-only and memoised, and returns `null` when config is missing or on the server. **No Firebase call runs at import time.** `initializeAuth(app, { persistence: browserLocalPersistence })` (no popup resolver), Firestore with `memoryLocalCache()`, and emulator connect (auth 127.0.0.1:9099, firestore 8080) when the flag is `"true"`. Both inits have a `try/catch` fallback to `getAuth`/`getFirestore` for Fast Refresh.
- `src/lib/auth.ts`: `signUp`, `logIn`, `logOut`. If Firebase is not configured they throw an error with code `app/config-missing`.
- `src/lib/auth-context.tsx`: `AuthProvider` + `useAuth()` with states `loading | config-missing | signed-out | signed-in`. Mounted in the root layout inside `ToastProvider`. Initial state is `config-missing` when the env is empty, so Firebase is never touched.
- `src/lib/errors.ts` (pure): `authErrorKey(error, mode)` and `dataErrorKey(error)` return typed message keys. Login maps `invalid-credential`, `wrong-password`, `user-not-found`, `invalid-email`, `user-disabled` and `missing-password` to the single generic message (REQ-005). Sign-up maps `email-already-in-use`, `weak-password` and `invalid-email`. Both map `network-request-failed`, `too-many-requests` and config-missing. `permission-denied` and `not-found` map to `class.notFound` (for TASK-005+).
- `src/lib/validation.ts` (pure): `validateEmail` (trim, simple shape, max 254), `validatePassword(value, mode)`. Sign-up needs at least 8 characters. **Login only requires a non-empty password**; this is a deliberate choice so an existing account is never blocked by a client rule and the form does not hint at the policy. Say if you want the 8-character check on login too.
- Components: `AuthForm` (SCR-001, both modes, validates on blur and on submit, Alert above the fields for auth/network errors, values kept on error, button spinner, `autocomplete`, `dir="ltr"` inputs), `AuthGuard` + `GuestGuard`, `AppHeader` (sticky h-14: app name link, LanguageSwitch, Log out with the text hidden below `sm` and `aria-label` kept; logout calls `signOut` then `router.replace('/login')`), `Alert`, `ConfigMissing`, `LoadingScreen`.
- Routes: `src/app/(auth)/layout.tsx` (+ `login/page.tsx`, `signup/page.tsx`), `src/app/(app)/layout.tsx` (guard + header), `src/app/(app)/classes/page.tsx` (**minimal placeholder** with title + empty state, so the auth flow has a landing page; TASK-005 replaces it), `src/app/page.tsx` now just `redirect("/classes")`.
- `messages/ar.json`, `messages/en.json`: added `err.auth.tooMany`, `err.unknown`, `err.config.title`, `err.config.body`, `common.loading`.
- Tests (new): `tests/unit/errors.test.ts`, `tests/unit/validation.test.ts`, `tests/unit/firebase-config.test.ts`. The errors test also checks that every returned key exists in both languages.

### Firestore rules change (separate, agreed with Andrew)
- `firestore.rules` `validDate`: margin changed from `duration.value(1, 'd')` to `duration.value(3, 'h')`, comment updated. `timestamp.date()` is midnight UTC and Cairo is UTC+2/+3, so +3 h allows today in Cairo and rejects tomorrow.
- Known gap: in winter (UTC+2) the +3 h margin lets "tomorrow" through during the last hour of the Cairo day (23:00 to 24:00). The client-side `max=today` block (TASK-008) still covers it.
- `tests/rules/sessions.test.ts`: kept the "+3 days" and "2999" denial and added "denies tomorrow in Cairo (+3 h margin)". It is skipped when the current UTC hour is 21 or later, to avoid a flaky run in that window. Not run.

### How to verify
```bash
npm run lint && npm run typecheck && npm test      # expect 6 files; new: errors, validation, firebase-config
npm run test:rules                                  # needs Java 21; checks the +3 h rule change
npm run build                                       # must pass with NO .env.local (empty env)
npm run format                                      # new files were formatted by hand
```
Manual checks:
1. **Empty env** (no `.env.local`): `npm run dev`, open `/`. You are redirected to `/classes` and see the "App setup is incomplete" message. `/login` and `/signup` show the same message. No crash.
2. **Emulators**: in `.env.local` set `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true`. Run `npx firebase emulators:start --only auth,firestore --project demo-5edma` and `npm run dev`.
3. US-001: sign up with a new email and 8+ characters, then land on My classes. Same email again: "already registered" and you stay. 7 characters: length error, no account created.
4. US-002: right password lands on My classes. Wrong password or unknown email: the same generic message. Logged out, open `/classes`: redirected to `/login`.
5. US-003: Log out goes to `/login`. Back does not show app data (it shows a spinner, then Login). Reload while logged in stays logged in.
6. Switch to English: LTR, labels and errors translate. At 360 px, Log out shows only its icon and is at least 44 px.

### Known limitations and risks
- **Not executed.** Highest risks: type errors on the typed `t(key)` calls in `AuthForm` (keys come from the `ErrorKey` union), `firebase ^12` import paths, and the `(auth)`/`(app)` route groups next to a root `page.tsx` redirect.
- The old TASK-002 placeholder home (tagline plus today's date) was removed because `/` now redirects. The date format is still covered by `tests/unit/dates.test.ts`.
- Email enumeration protection and the Auth password policy are Firebase console settings (architecture §7), not code. With enumeration protection on, the exact codes returned on login may differ; all the likely ones map to the generic message and anything unknown shows "Something went wrong".
- Sign-up with the emulator flag and real env values both set will use the real values with emulators connected (fine).
- The guard is UX only. Back after logout relies on client-side navigation (no bfcache for SPA navigation) and on `children` not rendering unless signed in; the Firestore cache is memory-only.
- No component tests (no testing-library, as in TASK-002), so the guard, form and header are covered by the manual steps above and by QA.
- Nothing in earlier tasks looked broken on reading. Not run, so this is not a confirmation.

### New dependencies
None (`firebase` was added in TASK-004).

### Follow-ups
- Andrew: create the Firebase dev project, enable Email/Password and email enumeration protection, set the 4 env vars locally and in Vercel (Preview), and add the Vercel domains to Authorized domains.
- TASK-005 replaces `(app)/classes/page.tsx`.
- Security headers/CSP (architecture §7) are still not in `next.config.ts`; the `connect-src` list there already covers the Auth and Firestore hosts used here.

## 2026-12-01 · TASK-005 · Classes: create + list + class hub

Status: **Implemented, NOT verified.** No shell: lint, typecheck, unit tests, build and the browser flow were **not run**; I re-read the code for type errors only. No git repo, so no `feat/TASK-005-classes` branch or commit.

Implements REQ-006, REQ-007, REQ-008 (UI side) · US-004, US-005.

### Files
- `src/lib/names.ts` (pure): `CLASS_NAME_MAX` (60), `normalizeName` (trim), `nameLength` (code points), `validateName(value, max)` → `err.name.required | err.name.max | null` on the trimmed value, `sortByName(items, locale)` (`Intl.Collator`, `sensitivity: "base"`, returns a new array), `isDocId` (same shape as the rules' `idOk`; a malformed URL ID becomes "not found" instead of a thrown invalid-path error).
- `src/lib/data/classes.ts`: `createClass(uid, name)` (`addDoc`, fields exactly `name`, `ownerUid`, `createdAt: serverTimestamp()` as the rules require, trims and validates first), `listClasses(uid)` (`where ownerUid == uid`, no `orderBy`), `getClass(id)`. Missing Firebase config throws `app/config-missing`.
- `src/components/CreateClassDialog.tsx`: native `<dialog>`, field with trim + 1–60 validation on submit, counter hint from 50 characters, spinner while saving, Alert on failure, Esc and Cancel close it, opens the new class on success (`router.push`). No `maxLength` on the input, so 61 characters give the max-length error (US-004).
- `src/app/(app)/classes/page.tsx` (replaces the TASK-003 placeholder, now a client component): loading skeleton, error Alert + Retry, empty state with "Create class", Collator-sorted list of whole-row links (h-14, truncate, `dir="auto"`, chevron mirrored in RTL). The header "Create class" button shows only when the list is not empty.
- `src/app/(app)/classes/[classId]/page.tsx`: hub. Header with the class name and back link; 2x2 grid of links: Take attendance (primary), Dashboard, Members, Categories. `permission-denied`, `not-found`, a null doc or a malformed ID show "Class not found" plus a link back; network errors show an Alert + Retry.
- Placeholders `[classId]/members|categories|attendance|dashboard/page.tsx` via `src/components/ClassSubPagePlaceholder.tsx` (title, back link to the hub, "Coming soon.").
- `messages/ar.json`, `messages/en.json`: one new key, `common.comingSoon`. Everything else reuses existing keys.
- `tests/unit/names.test.ts`: validation (empty, spaces-only, 60 ok, 61 rejected, Arabic, emoji, trimming), sorting (A, B, C; case; Arabic; no mutation; stable ties; empty) and `isDocId`.

### How to verify
```bash
npm run lint && npm run typecheck && npm test     # expect 7 files; new: names
npm run build
npm run format                                    # new files were formatted by hand
```
Manual (emulators as in the TASK-003 entry):
1. Sign up, open `/classes`: empty state and "Create class". Submit empty or spaces-only: "Name is required", nothing created. 61 characters: "Maximum 60 characters". Create "أسرة مارمرقس": the hub opens with that title.
2. Create "B" then "A": the list shows A, B. Sign up as a second user: the list does not show them.
3. While signed in as user 2, open user 1's `/classes/<id>`: "Class not found". Same for `/classes/doesnotexist` and `/classes/a%2Fb`.
4. The hub's four links open placeholders with a working back link. Check Arabic RTL and English LTR at 360 px; the chevrons mirror.

### Known limitations and risks
- **Not executed.** Main risks: typed `t()` calls with the root translator (keys come from a union or literals), the `useParams<{ classId: string }>()` generic, and `react-hooks` lint rules around effects (state is only set in async callbacks and event handlers, not synchronously in effects).
- The hub shows Members and Categories as links to sub-routes (`/classes/[id]/members`, `/categories`) rather than the tabs with `?tab=` in design-spec SCR-003. The task text says "links to"; TASK-006/007 can either fill those routes or turn them into tabs on the hub. Needs a decision when TASK-006 starts.
- Class IDs from `addDoc` are alphanumeric, so `isDocId` never rejects a real class.
- The hub does not recheck `ownerUid` on the client; the rules do (a foreign class returns permission-denied).
- No component tests (no testing-library). The dialog, list and hub are covered by the manual steps and QA (TC for US-004/005, incl. the S2 URL test).
- `createClass` failures map through `dataErrorKey`; `permission-denied` on create is shown as the generic error.

### Issues found in earlier tasks
None. Nothing in TASK-001..004 looked broken on reading (still not run).

### New dependencies
None.

### Follow-ups
- TASK-006/007 fill the members/categories routes; TASK-008 and TASK-010 replace the attendance and dashboard placeholders (delete `ClassSubPagePlaceholder` when the last one is gone).
- Andrew: run the verification commands for TASK-001..005 together.

## 2026-12-02 · TASK-006 · Members: add, list, rename, delete (cascade)

Status: **Implemented, NOT verified.** No shell: lint, typecheck, unit tests, build and the browser flow were **not run**. I re-read the code for type errors only. No git repo, so no `feat/TASK-006-members` branch or commit.

Implements REQ-009…012, BR-08, BR-10 · US-006, US-007.

### Files
- `src/lib/batch.ts` (pure): `BATCH_LIMIT = 450` and `chunk(items, size = 450)`. It throws `RangeError` for a size that is not a positive integer.
- `src/lib/names.ts`: added `MEMBER_NAME_MAX = 80` (same as `newNamed(80)` and `renameOnly(80)` for members in `firestore.rules`) and `MEMBER_NAME_COUNTER_FROM = 70`.
- `src/lib/data/members.ts`:
  - `listMembers(classId, uid)`: `where ownerUid == uid` on `classes/{classId}/members`.
  - `addMember(classId, uid, name)`: `addDoc` with fields exactly `name`, `ownerUid`, `createdAt: serverTimestamp()`. It trims and validates 1..80 first.
  - `renameMember(classId, memberId, name)`: `updateDoc({ name })` only, which is what `renameOnly` allows.
  - `deleteMember(classId, uid, memberId)`: queries sessions (`ownerUid == uid`), keeps those whose `marks` has the member as an own key, and in chunks of at most 450 runs `writeBatch.update(ref, { "marks.<id>": deleteField(), updatedAt: serverTimestamp() })`. It deletes the member last. A retry after a partial failure is safe.
  - IDs are checked with `isDocId` before building paths.
- `src/app/(app)/classes/[classId]/members/page.tsx` (replaces the placeholder, now a client component):
  - It loads `getClass` first, then the members. A members query on a foreign class returns an empty list, not permission-denied, so this keeps the "Class not found" behaviour (US-005 S2).
  - Add form: label "Member name", `dir="auto"`, trim and 1..80 validation, counter from 70 characters, duplicates allowed. The input is cleared and refocused after an add.
  - List: sorted with `sortByName(members, locale)`. Each row shows the name (truncated, `title`, `dir="auto"`), a rename icon button and a delete icon button (44 px, aria-labels from `common.rename.aria` and `common.deleteItem.aria`).
  - Inline rename: the row turns into an input with Save and Cancel. Enter saves, Esc cancels, and validation is the same. An unchanged name makes no write. On failure a toast appears and the typed value stays.
  - Delete: `ConfirmDialog` (destructive, focus on Cancel, busy state). Cancel changes nothing. On failure the member stays and a toast shows the error.
  - Empty state: `members.empty` plus an "Add member" button that focuses the input.
  - Loading skeleton, error + Retry, and the "Class not found" state.
- `messages/ar.json`, `messages/en.json`: one new key, `members.add` ("Add member" / "إضافة مخدوم"). Everything else reuses existing keys.
- `tests/unit/batch.test.ts`: empty input, one chunk, the split, an exact multiple (no empty trailing chunk), the default 450 (451 and 900 items), no mutation, and invalid sizes. The Firestore calls themselves are not unit-tested (no emulator run).

### How to verify
```bash
npm run lint && npm run typecheck && npm test     # expect 8 files; new: batch
npm run build
npm run format                                    # new files were formatted by hand
```
Manual (emulators as in the TASK-003 entry, or the dev project):
1. Open a class, then Members: the empty state shows. "Add member" focuses the input. Submit empty or spaces-only: "Name is required". Add "مينا عادل" twice: both are listed. 81 characters: "Maximum 80 characters".
2. Add "B", "A", "ب", "أ": the order follows the locale (switch the language and check it). Reload: the data persists.
3. Rename a member: Save updates the row. Empty name: error. Esc cancels.
4. Take attendance for a member in a session (needs TASK-008; until then, create a session doc in the emulator UI with `marks.<memberId>: true`). Delete that member and confirm: the member is gone and `marks.<memberId>` is removed from the session. `updatedAt` changes. Cancel changes nothing.
5. As another user, open `/classes/<id>/members` of the first user's class: "Class not found".
6. Check RTL and LTR at 360 px.

### Known limitations and risks
- **Not executed.** Main risks: `ref` passed through `TextField` (relies on React 19 `ref` as a prop, the same pattern as `Button` in `ConfirmDialog`), `autoFocus` lint rules, and typed `t()` calls with ICU arguments.
- The cascade is not atomic across batches: a failure partway leaves the member listed with some sessions already cleaned. Retrying is safe (the architecture accepts this).
- The cascade loads all of the class's sessions for the owner (one year of data at about 100 sessions is fine; a very large history is read-heavy). Acceptable at v0.1 volume.
- The session `update` rule requires `marksOk()` on the result and `updatedAt == request.time`; the batch uses `serverTimestamp()`, so this should pass. It is untested against the emulator. `tests/rules` already covers the `deleteField` cascade update.
- Members are shown on their own route (`/classes/[id]/members`) as decided by TASK-005's hub links, not as tabs. This is a deviation from the SCR-003 wording and was not changed.
- The row actions are icon buttons, not the "rename dialog" mentioned in the SCR-003 state list; the task text asks for inline rename.
- The add form is a single input with a button beside it. At 360 px the label height is assumed (`mt-7` aligns the button); check visually.
- No component tests (no testing-library). Attendance and Dashboard absence after a delete must be re-checked once TASK-008 and TASK-010 land.

### Issues found in earlier tasks
None found on reading.

### New dependencies
None.

### Follow-ups
- Andrew: run the verification commands for TASK-001..006 together.
- TASK-007 can copy the members page structure for categories (add form, inline rename, ConfirmDialog).

## 2026-12-02 · TASK-007 · Categories: add, rename, delete (cascade)

Status: **Implemented, NOT verified.** No shell: lint, typecheck, unit tests, build and the browser flow were **not run**. I re-read the code for type errors only. No git repo, so no branch or commit.

Implements REQ-013…015, BR-03, BR-08 · US-008, US-009.

### Files
- `src/lib/names.ts`: added `CATEGORY_NAME_MAX = 40` (same as `newNamed(40)` / `renameOnly(40)` for categories in `firestore.rules`), `CATEGORY_NAME_COUNTER_FROM = 30`, and the pure `isDuplicateName(name, existing, exceptId?)`: trimmed, `toLocaleLowerCase` comparison against the list; `exceptId` skips the category being renamed so a case-only change of its own name is allowed.
- `src/lib/data/categories.ts`:
  - `listCategories(classId, uid)`: `where ownerUid == uid`.
  - `addCategory`: `addDoc` (auto-ID, as the rules require) with fields exactly `name`, `ownerUid`, `createdAt: serverTimestamp()`; trims and validates 1..40.
  - `renameCategory`: `updateDoc({ name })` only. Sessions reference the ID, so counts are unchanged after a rename.
  - `deleteCategory`: queries sessions `ownerUid == uid AND categoryId == id`, batch-deletes in chunks of at most 450 (`chunk` from `batch.ts`), then deletes the category last. A retry after a partial failure is safe.
- `src/app/(app)/classes/[classId]/categories/page.tsx` (replaces the placeholder): same structure as the members page. It reads the class first ("Class not found" for a foreign class), has an add form with a placeholder and counter from 30 characters, a locale-sorted list, inline rename (Enter/Esc), delete through `ConfirmDialog`, the empty state, and loading/error/retry. A duplicate shows `categories.duplicate` inline on add and on rename. No default categories are seeded.
- `messages/ar.json`, `messages/en.json`: one new key, `categories.add`. The other category keys already existed.
- `tests/unit/names.test.ts`: category max 40/41, and `isDuplicateName` (whitespace, case, Arabic, new name, empty list, `exceptId`, another item while renaming, inner whitespace).

### How to verify
```bash
npm run lint && npm run typecheck && npm test
npm run build
```
Manual:
1. Open a class, then Categories: the empty state shows. Add "القداس": it is listed. Add " القداس " or "liturgy" after "Liturgy": "Category already exists". 41 characters: "Maximum 40 characters".
2. Rename a category (Enter saves, Esc cancels). Renaming to another category's name shows the duplicate error.
3. With a session saved for the category (needs TASK-008, or create a session doc in the emulator UI with the right `categoryId`), delete the category and confirm: the sessions and the category are gone. Cancel changes nothing.
4. As another user, open the URL of someone else's class: "Class not found".

### Known limitations and risks
- **Not executed.** Same risks as TASK-006 (`ref` through `TextField`, `autoFocus` lint rule, typed `t()` with ICU arguments). `FieldError` mixes `NameError` with `"categories.duplicate"`; both are valid message keys.
- The sessions query uses two equality filters, which should use automatic index merging (architecture §4); not tested against the real project. If Firestore asks for an index, the console error will show a link.
- The duplicate check runs only against the loaded list, so two open tabs can still create duplicates (accepted in the architecture; rules cannot enforce it).
- The cascade is not atomic across batches. Retrying is safe.
- Categories are on their own route, not a tab (same deviation as TASK-006).
- Attendance and Dashboard absence after a delete must be re-checked once TASK-008 and TASK-010 land.

### Issues found in earlier tasks
None found on reading.

### New dependencies
None.

### Follow-ups
- Andrew: run the verification commands for TASK-001..007 together.

## 2026-12-02 · TASK-009 · Dashboard aggregation (pure function + unit tests)

Status: **Implemented, NOT verified.** No shell: lint, typecheck and Vitest were **not run**. I re-read the code and the expected values by hand only. No git repo, so no branch or commit.

Implements REQ-024, REQ-025, BR-06 · US-012 (logic only; the UI is TASK-010).

### Files
- `src/lib/dashboard.ts` (pure, no Firebase import):
  - `aggregate(members, sessions, locale)` → `{ rows, sessionCount }`. Row = `{ id, name, present, absent, pct }`. `sessionCount = sessions.length`.
  - `pct` is `number | null`. `null` means no records, and the UI renders "–" (BR-06). A member with 0 present / n absent is `0`, not null.
  - Starts one row per current member, counts `true`/`false` marks only, and ignores IDs that are not current members. A `Map` is used, so keys like `constructor` are not picked up. Non-boolean values are ignored.
  - Rows are sorted with the existing `sortByName` (`Intl.Collator`, `sensitivity: "base"`) from `lib/names.ts`.
  - `percentage(present, absent)` is exported (`Math.round(present / total * 100)`, so halves round up).
  - Inputs are not mutated. `DashboardSession` only needs `marks`, so TASK-010 can pass the Firestore docs mapped to that shape.
- `tests/unit/dashboard.test.ts`: 3 present / 1 absent = 75; no records = null (also no sessions, no members); 0% vs null; 100%; rounding (1/3 = 33, 2/3 = 67, 12.5 = 13, 62.5 = 63); unknown member IDs ignored; prototype-key IDs ignored; a member added later is not penalised (and one added after all sessions is null); several members independent; non-boolean marks ignored; no mutation; Arabic sort order, English case-insensitive sort, and counts stay with the right member after sorting.

### How to verify
```bash
npm test -- dashboard     # all tests in tests/unit/dashboard.test.ts
npm run lint && npm run typecheck && npm run format
```

### Known limitations and risks
- **Not executed.** The Arabic sort test needs Node with full ICU (the default in current Node). `tests/unit/names.test.ts` already depends on the same behaviour.
- "–" is not produced here. TASK-010 must render `pct === null` as "–" and the number otherwise (with `%`).
- The function trusts the caller to pass sessions already filtered by date range and category (architecture section 4).

### Issues found in earlier tasks
None. I did not touch any other source file.

### New dependencies
None.

### Follow-ups
- TASK-010 consumes `aggregate`; Export PDF is disabled when `sessionCount === 0`.

## 2026-12-02 · TASK-008 · Attendance: take + edit session

Status: **Implemented, NOT verified.** No shell: lint, typecheck, unit tests, build and the browser flow were **not run**. I re-read the code for type errors only. No git repo, so no branch or commit.

Implements REQ-016…021, BR-04, BR-05, BR-07 · US-010, US-011.

### Files
- `src/lib/attendance.ts` (new, pure, no Firebase import): `sessionId(categoryId, date)` = `{categoryId}_{date}`; `isIsoDate` (real calendar date); `isSelectableDate(value, today)` (valid and not after today); `initialMarks(memberIds, saved|null)` (one entry per current member; missing = absent; stale IDs dropped); `buildMarks` (the map that is stored: exactly one boolean per current member); `countPresent`; `isDirty(memberIds, marks, baseline)`; `parseStoredMarks`.
- `src/lib/data/sessions.ts` (new): `getSessionMarks(classId, categoryId, date)` (one `getDoc`; null when not saved) and `saveSession(classId, uid, categoryId, date, marks)` (one `setDoc` with exactly `{ ownerUid, categoryId, date, marks, updatedAt: serverTimestamp() }` on `sessions/{categoryId}_{date}`). This matches the create keys and the update rule (`diff` only `marks` + `updatedAt`; `ownerUid`, `categoryId`, `date` are rewritten with the same values, so they are not in the diff). Re-saving overwrites the same document. Because `setDoc` replaces the whole map, marks of deleted members disappear on the next save.
- `src/app/(app)/classes/[classId]/attendance/page.tsx` (replaces the placeholder): reads the class (foreign or missing = "Class not found"), members and categories. Category `<select>` (first by name preselected) and `<input type=date max=today>` (default `todayCairo()`). A typed empty or future date is ignored. Rows are `button role="switch" aria-checked`, min height 56 px, name plus a state pill with a symbol (not colour alone). Badge "New session" / "Saved session". Sticky bottom bar with "Present p of n" (Western digits) and Save (spinner, disabled while saving). Success toast keeps the screen and flips the badge to saved. Failure: error toast, marks kept, Save enabled again. No categories and/or no members: alert plus link to `/classes/[id]/categories` / `/members`. Changing category or date with unsaved marks opens the "Discard unsaved changes?" `ConfirmDialog` (Keep editing / Discard); the selects stay on the old value until Discard.
- `tests/unit/attendance.test.ts` (new): session ID, date validity and the future-date block, default absent, member added later is absent, stale marks dropped, 100-member map, present count, dirty detection, stored-marks parsing.
- Messages: no new keys needed; all `att.*` keys already existed in `ar.json` and `en.json` and are used as they are.

### How to verify
```bash
npm run lint && npm run typecheck && npm test -- attendance
npm run build
npm run test:rules   # sessions rules (unchanged)
```
Manual (real dev project):
1. With members and a category, open Attendance: badge "New session", everyone Absent, counter "Present 0 of n". Tap two rows, Save: success toast, badge "Saved session", `sessions/{categoryId}_{today}` exists with `marks` for every member.
2. Reload: the same marks load. Toggle one, Save again: still one document, `updatedAt` changes.
3. Toggle a row, then change the category or the date: the discard dialog shows. "Keep editing" leaves everything as is. "Discard" switches and loads that session. Without a toggle, switching asks nothing.
4. Add a member in Members, return: the new member is Absent in a saved session (badge still "Saved", the counter counts them as absent).
5. Date: tomorrow is not selectable in the picker. A class with no categories or no members shows the alert and link.
6. Offline (DevTools Network offline), toggle, Save: error toast, marks still there; go online, Save works.
7. Delete a member then reopen a saved session: the member is gone from the list (closes the TASK-006 re-check for Attendance).

### Known limitations and risks
- **Not executed.** Risks to check first: the `react-hooks/set-state-in-effect` lint rule (the session effect calls `setSession({ status: "loading" })` at its start); the `eslint-disable-next-line react-hooks/exhaustive-deps` comment in the first effect (it deliberately leaves out `locale`; remove it if lint reports it unused); `useMemo` ordering with `state`.
- Offline: without Firestore persistence a `setDoc` does not reject, it waits. `saveSession` therefore fails immediately when `navigator.onLine === false` and after 15 s (`SAVE_TIMEOUT_MS`) otherwise, with code `unavailable`. The SDK may still send the queued write once the connection returns (same marks the user saw), so a user who retries may write twice; the result is the same single document.
- All save errors show the one `att.saveErr` message (no per-code text).
- Rules limit `marks` to 500 members; a class above that cannot save (shows the generic save error). Not in the SRS limits; flag to Andrew if a class could exceed it.
- Winter rule gap (tomorrow allowed 23:00-24:00 Cairo) is blocked client-side by `max=today` and `isSelectableDate`. `today` is fixed when the page mounts, so a screen left open past midnight keeps the old day until reopened.
- Members and categories are loaded once per visit; changes made in another tab are not seen until reload. Switching the language does not reload data or drop marks.
- `ClassSubPagePlaceholder` is still used by the dashboard placeholder (TASK-010); delete it there.
- No component tests (no testing-library); only the pure logic is unit-tested.

### Issues found in earlier tasks
None found on reading.

### New dependencies
None.

### Follow-ups
- Andrew: run the verification commands for TASK-001..008 together, and the rules emulator tests.
- TASK-012: check the sticky bar and the 56 px rows at 360 px in RTL and with large text.

## 2026-12-02 · TASK-010 · Dashboard UI: filters + table

Status: **Implemented, NOT verified.** No shell: lint, typecheck, unit tests, build and the browser flow were **not run**. I re-read the code for type errors only. No git repo, so no branch or commit. Work was done in `D:\WORK\Agency\5edma`.

Implements REQ-022…026 · US-012.

### Files
- `src/lib/dashboard-filter.ts` (new, pure): `ALL_CATEGORIES` ("all"), `firstOfMonth(today)`, `defaultRange(today)`, `rangeStatus(from, to)` ("ok" only for two real dates with From <= To).
- `src/lib/data/sessions.ts`: added `listSessions(classId, uid, from, to, categoryId?)`. Query = `ownerUid ==`, `date >=`, `date <=`, plus `categoryId ==` when given (architecture §4). Served by the two existing composite indexes (ownerUid+date, ownerUid+categoryId+date); no index change. Validates IDs and range before the call. Returns `{ marks }[]` (`DashboardSession`) using `parseStoredMarks`.
- `src/app/(app)/classes/[classId]/dashboard/page.tsx` (replaces the placeholder): reads class (foreign/missing = "Class not found"), members, categories. Filters: From / To (`type=date`, `max=today`, default 1st of month → today in Cairo; empty or impossible typed values are ignored) and a category select ("All categories" default, others sorted by name). Results apply on change, no Apply button. From > To: error under the fields (`role=alert`, `aria-invalid`), query skipped, previous results stay and Export is disabled. Shows "Sessions: n" (Western digits), a skeleton while loading, an error Alert + Retry on a failed query, and `aggregate()` rows: Name / Present / Absent / % with `pct === null` shown as "–". The table sits in an `overflow-x-auto` container (min width 22 rem so it scrolls inside the card at 360 px); the name cell truncates (`max-w-0 w-full truncate`, `dir=auto`, full name in `title`). Zero sessions: empty state message, Export PDF disabled with helper text "Nothing to export". Export PDF is a **stub** (no onClick behaviour); TASK-011 adds `window.print()`.
- `tests/unit/dashboard-filter.test.ts` (new): default range, month start, range check (equal dates, reversed, empty, impossible date, year boundary).
- Messages: no new keys; `dash.*` and `att.category` already existed in `ar.json` and `en.json`.

### Design notes
- No synchronous setState in effects. "Loading" for the query is derived: the last settled result carries a `key` (`from|to|category|attempt`) and loading = valid range and `result.key !== currentKey`. State is only set inside promise callbacks and event handlers.
- Stale responses are dropped with a `cancelled` flag; changing a filter mid-flight cannot show old data.

### How to verify
```bash
npm run lint && npm run typecheck && npm test -- dashboard
npm run build
```
Manual (real dev project; the sessions composite indexes must be deployed, otherwise the query fails with `failed-precondition`, which shows the generic error):
1. Open Dashboard: range 1st of this month → today, "All categories", skeleton then table and "Sessions: n".
2. Save attendance for a member present 3 / absent 1 in one category, filter that category: Present 3, Absent 1, 75%, sessions 4. A member with no records shows "–".
3. Set From after To: error under the fields, table keeps the last results, no new request in the Network tab. Fix it: query runs again.
4. Pick a range/category with no sessions: empty message, Export PDF disabled, helper "Nothing to export".
5. 360 px: filters fit, table scrolls horizontally inside its box, page does not scroll sideways. Switch language: RTL columns mirror, numbers stay Western digits.
6. Open a class you do not own: "Class not found".

### Known limitations and risks
- **Not executed.** Check first: lint (`react-hooks/set-state-in-effect`, `exhaustive-deps` on the query effect), the `query(ref, ...constraints)` spread typing in `listSessions`, and `max-w-0` truncation widths in a real browser.
- The 3 s performance target (100 members, 10 categories, 1 year) was not measured.
- The date range is not capped at `today` for typed future dates beyond `max` (browsers may still allow typing); a future To is harmless (just no sessions).
- Members and categories are loaded once per visit; changes in another tab show after reload.
- `src/components/ClassSubPagePlaceholder.tsx` is now unused. I have no shell to delete it; remove it (and the `common.comingSoon` key, if nothing else uses it) in a cleanup.
- No component tests (no testing-library); only the pure helpers are unit-tested. The `listSessions` query is not covered by an emulator test.

### Issues found in earlier tasks
- Checked the Members and Categories pages for the `set-state-in-effect` pattern: their effects only call `setState` inside promise callbacks, and `retry()` sets state from an event handler. No change needed. The Attendance page already defers its "loading" setState with `queueMicrotask`; that works but is a workaround. A derived-key approach (as used here) would be cleaner; left as is (follow-up, not changed).

### New dependencies
None.

### Follow-ups
- TASK-011: wire Export PDF (`window.print()`, `document.title`, print header). The filters block already carries `print:hidden`.
- Andrew: run the verification commands for TASK-001…010 together.

---

## TASK-011 · PDF export via print stylesheet (2026-12-02)

Implements REQ-027, REQ-028 · US-013 · SCR-006. No shell: nothing was run (no lint, typecheck, test, build). No git branch created (the folder is not a git repo in my session).

### What changed
- `src/app/(app)/classes/[classId]/dashboard/page.tsx`
  - Export PDF calls `onExport()`: sets `document.title` to `5edma-<class>-<from>-<to>` (file name; `\/:*?"<>|` replaced by `-`), adds an `afterprint` listener that restores the title, then `window.print()`.
  - New print-only block (`hidden print:block`): report title (`print.title`, which includes the app name), class, category (or "All categories"), period, print date, session count. All dates via `formatDate` (DD/MM/YYYY). Values are wrapped in `<bdi>`.
  - On-screen page header, class name, helper text, session count and filters are `print:hidden`. Table wrapper loses `overflow-x-auto`, border, radius and `min-w` in print; name cells wrap instead of truncating.
- `src/app/globals.css`: `@page { size: A4 portrait; margin: 15mm }`, print rules (white bg, black text, 11pt), `thead { display: table-header-group }`, `tr { break-inside: avoid }`, 0.5pt grey cell borders.
- `src/app/(app)/layout.tsx`: `<main>` gets `print:max-w-none print:p-0`. The AppHeader already had `print:hidden`.
- Messages: the `print.*` and `dash.export*` keys already existed in `messages/ar.json` and `messages/en.json`; none added.
- Direction and language follow the page (`<html dir>`), nothing forced.

### How to test manually
1. Dashboard with sessions, click Export PDF: the print preview shows only the report header and the table. Check the suggested file name.
2. Switch to Arabic, repeat: RTL, columns mirrored, Western digits.
3. 60 members: the table spans pages, header row repeats, no row is cut between pages.
4. Chrome desktop, Android Chrome (Save as PDF), iOS Safari (Share > Print).

### Known limitations and risks
- Not executed. Check lint and typecheck first.
- Print date uses `today` fixed at page mount (Cairo date); a tab left open past midnight prints the old date.
- iOS Safari: `afterprint` is unreliable, so the document title may stay as the file name until navigation; `document.title` is also ignored for the file name in some mobile browsers.
- Browsers may add their own header/footer (URL, page numbers) unless the user turns it off; CSS cannot disable it.
- Page ranges, the repeated header and the A4 size are browser-dependent; need real-browser checks.
- No automated test (pure CSS and a browser API).

## CR-001 · Dashboard: multi-select category filter (2026-12-02)

Request: "In the dashboard table, I need to filter by multiple categories." No shell: nothing was run (no lint, typecheck, test, build). No git branch (not a repo in my session).

### What changed
- `src/lib/dashboard-filter.ts`: new pure helpers `filterByCategories` (empty selection = all; union of selected), `toggleCategory`, `effectiveSelection` (drops categories no longer in the list, and duplicates). `ALL_CATEGORIES` kept (still tested, now unused by the page).
- `src/lib/data/sessions.ts`: `listSessions(classId, uid, from, to)` no longer takes a categoryId. It queries `ownerUid ==` + date range only (existing (ownerUid, date) index, rules unchanged) and returns `ListedSession` = `{ categoryId, marks }`. The (ownerUid, categoryId, date) index is now unused by the app but left in place.
- Dashboard page: the `<select>` is replaced by a native `<details>` with a checkbox list (rows min-h 44px, logical CSS only) plus an "All categories" reset button. Summary shows "All categories" or "N selected". Selection is state of IDs; the effective selection is derived with `useMemo` (no setState in an effect). Toggling a category does not refetch; the query key is now `from|to|attempt` and filtering is client-side before `aggregate()`. Session count = sessions in the selection.
- Print header: category names joined with `Intl.ListFormat(locale)`, or "All categories".
- Messages: new `dash.categoriesSelected` ("{n} selected" / "تم اختيار {n}") in en and ar.
- `tests/unit/dashboard-filter.test.ts`: tests for the new helpers and for `aggregate` over a category union.

### How to test manually
1. Dashboard with sessions in 3 categories: nothing selected shows all; tick 2 and the table and session count cover only those; summary reads "2 selected".
2. Export PDF: the header lists the 2 names (Arabic: joined with the Arabic "و").
3. Arabic/RTL, keyboard (Tab, Space on checkboxes, Enter on summary), 360px width.

### Known limitations and risks
- Not executed. Check first: lint, typecheck (`Intl.ListFormat` needs lib ES2021+; the `tsconfig` target was not verified), tests.
- Fetching by date range only reads sessions of every category, so reads grow with categories; fine at this scale.
- The `dash.empty` text still says "period and category" (singular); left as is.
- The open `<details>` does not close on outside click.
- Categories are loaded once per page visit, so "category disappears" is handled defensively (derived), not live.

## CR-002 · Attendance: select multiple categories (2026-12-02)

Request: "While taking the attendance also I need to select multiple categories." No shell: nothing was run (no lint, typecheck, test, build). No git branch.

### What changed
- New shared `src/components/CategoryMultiSelect.tsx` (`<details>` + checkbox list, rows min-h 44px, logical CSS, optional "clear" row, `disabled`). The dashboard now uses it (same look and behaviour; the "All categories" reset is passed as `clear`).
- `src/lib/attendance.ts`: new pure helpers `startingMarks` (1 category: its saved marks or all-absent; several: all-absent), `sameSelection`, `selectionKey`, `pruneSelection`.
- `src/lib/data/sessions.ts`: `saveSession` replaced by `saveSessions(classId, uid, categoryIds, date, marks)` (one `writeBatch`, same marks and same field set per doc `{categoryId}_{date}`, `updatedAt` = serverTimestamp, same offline/timeout handling); new `getExistingSessions(classId, categoryIds, date)` (parallel `getDoc`, returns categoryId -> marks | null). Rules, indexes and data model unchanged.
- Attendance page: category control is the multi-select, default = first category by name. Save disabled with nothing selected (hint shown). Several selected: nothing pre-filled and a notice "Saving will overwrite the saved attendance for: names" when some sessions exist. The unsaved-changes confirm triggers on selection or date change while dirty. Baseline resets after a successful save; failure shows the error toast and keeps the marks.
- The `queueMicrotask` workaround is gone: "loading" is derived from a result key (selection + date + reload counters), like the dashboard.
- Messages (en, ar): `att.categoriesSelected`, `att.selectCategory`, `att.selectCategoryHint`, `att.overwriteNotice`.
- `tests/unit/attendance.test.ts`: tests for the new helpers.

### How to test manually
1. One category: same as before (saved marks load, or all-absent).
2. Tick 2-3 categories: marks all-absent; with a saved session in one of them the notice names it. Mark members, Save: every selected category has a session with the same marks (check Firestore); the notice then lists all of them.
3. Mark, then tick/untick a category or change the date: the discard confirm appears.
4. Go offline and Save: error toast, marks kept, no doc written.
5. Arabic/RTL, 360px width, keyboard.

### Known limitations and risks
- Not executed. Check first: `npm run lint` (react-hooks/set-state-in-effect), typecheck, `npm test`, build.
- Not covered by automated tests: the page and `saveSessions` (needs the Firestore emulator; the rules tests still cover a single doc).
- Going back to a previously loaded selection before the new fetch finishes briefly shows the earlier marks until the refetch replaces them.
- With several categories saved once, the next load of one category alone shows its saved marks; the sessions are independent docs afterwards.

## CR-003 · Installable PWA (2026-12-02)

Request: make 5edma an installable PWA, no new dependencies. No shell: nothing was run (no lint, typecheck, test, build). No git branch.

### What changed
- `src/app/manifest.ts`: name/short_name "5edma", lang ar, dir rtl, start_url and scope "/", standalone, theme #4338CA, background #F8FAFC, icons 192, 512 and maskable 512.
- `src/app/icons/[name]/route.tsx`: static route handler (`ImageResponse`, `generateStaticParams`) for `/icons/192`, `/icons/512`, `/icons/180` (apple-touch, full-bleed), `/icons/maskable`. Indigo tile with a Latin "5", no custom font.
- `src/app/layout.tsx`: metadata `icons` (icon + apple touch), `appleWebApp`, `applicationName`; `viewport.themeColor`; mounts `<ServiceWorkerRegistrar />`.
- `src/components/ServiceWorkerRegistrar.tsx`: registers `/sw.js` in an effect (no setState); guarded by `shouldRegisterServiceWorker`.
- `src/lib/pwa.ts` + `tests/unit/pwa.test.ts`: registration guard and `isCacheableAsset`. `public/sw.js` mirrors the latter (cannot import); keep in sync.
- `public/sw.js`: cache `5edma-static-v1`; precaches offline page and icons; install `skipWaiting`, activate deletes other `5edma-*` caches and `clients.claim()`. Only GET same-origin is handled; cross-origin requests are not intercepted at all. Navigations: network-first, never stored, fallback `/offline.html`. Static assets (`/_next/static/*`, icons, offline page): cache-first. Everything else (API, app pages, RSC payloads) goes straight to the network. To force a refresh, bump `VERSION`.
- `public/offline.html`: self-contained; ar/en by `navigator.language`, sets `lang`/`dir`, Retry button (reloads).
- `next.config.ts`: `headers()` for `/sw.js`: `Cache-Control: no-cache, no-store, must-revalidate`, `Service-Worker-Allowed: /`, JS content type.

### CSP note (for TASK-013)
No CSP exists yet in the config, so none was added. When it is added it must include `worker-src 'self'` and `manifest-src 'self'` (plus `img-src 'self'` for the icons). Also `/icons/*` and `/manifest.webmanifest` must not be blocked by any auth guard or rewrite.

### Logout and shared devices
Logout is unaffected: auth is Firebase client-side (IndexedDB) and the worker never touches Firebase/Google traffic. No authenticated HTML or data is stored in Cache Storage (only public static assets), so a later user of a shared device cannot read the previous user's data from the worker cache. Firestore offline persistence is separate and unchanged. An installed app on a shared device stays a normal browser profile: logging out clears the session as before.

### Manual PWA checks
1. `npm run build && npm start` (the worker registers in production only). Chrome DevTools > Application: Manifest shows no errors and the 3 icons; Service Workers shows `sw.js` activated; Cache Storage has `5edma-static-v1` with only static/offline entries.
2. Lighthouse (Chrome) PWA/installability check passes (needs HTTPS or localhost).
3. Android Chrome: install prompt / "Install app"; opens standalone with the indigo theme colour and a correct (maskable) icon.
4. iOS Safari: Share > Add to Home Screen; check the icon and the standalone launch.
5. Offline: in DevTools set Network to Offline and reload a page: the Arabic/English offline page appears; Retry works when back online.
6. Deploy a change, reload twice: new worker takes over; old cache is gone. Log out/in works normally.
7. Confirm in the Network tab that Firebase/Firestore requests show no "from ServiceWorker".

### Known limitations and risks
- Not executed. Check first: lint, typecheck, `npm test`, build (especially `ImageResponse` JSX in a route handler and the `[name]` params typing).
- Whether `generateStaticParams` + `force-static` works for an `ImageResponse` route in this Next 16 build was not verified.
- Offline fallback only for navigations; no offline use of the app itself (by design).
- The cached icon/offline entries are cache-first with no URL versioning: a changed icon needs a `VERSION` bump.
- The (not yet existing) auth guard might redirect the offline fallback; it is a static file so it should not.

## TASK-019 · Fixed class URLs (2026-12-03)

Implements the prerequisite for REQ-040 (ADR-002). No shell: nothing was run (no lint, typecheck, test, build). No git branch (not a repo in my session).

### What changed
- New routes: `src/app/(app)/class/page.tsx` (hub, `/class?c=<id>`), `class/members|categories|attendance|dashboard/page.tsx`. Same behaviour as before; each old page body is now a `...View({ classId })` component, and the default export is `<ClassIdGate>{(id) => <View classId={id} />}</ClassIdGate>`.
- `src/lib/use-class-id.ts`: `useClassId()` reads `?c=` with `useSearchParams()` and returns the id or null (`isDocId`).
- `src/components/ClassIdGate.tsx`: wraps the screen in the required `<Suspense>` (skeleton fallback) and shows "Class not found" (+ link to `/classes`) for a missing or malformed id, before any Firestore call (the view is not mounted).
- `src/lib/class-url.ts`: `classHref(id, section?)` builds every class URL (id URL-encoded). Used by the class list link, the redirect after creating a class (`CreateClassDialog`), the hub links, all back links and the attendance "add categories / members" links.
- `tests/unit/class-url.test.ts`: tests for `classHref`.
- Docs: `test-cases.md` (TC-008), `test-plan.md`, `design-spec.md` (SCR-003/004/005 routes), `architecture.md` folder tree, `tasks.md` (TASK-005 note and TASK-019 status). Older dev-log entries keep the old URLs as history.

### Could not delete (no shell): please delete manually
- The whole directory `src/app/(app)/classes/[classId]/` (5 files: `page.tsx`, `members/page.tsx`, `categories/page.tsx`, `attendance/page.tsx`, `dashboard/page.tsx`). I overwrote each with a stub that calls `notFound()`, so the old URLs answer 404 and no content remains, but the `[classId]` segment still exists until the directory is deleted. Acceptance ("no `[classId]` segment remains") is NOT met until then.
- `src/components/ClassSubPagePlaceholder.tsx` (now an empty module `export {}`, unused). The `common.comingSoon` message key may now be unused too.

### How to test manually
1. Create a class: you land on `/class?c=<id>`. From the list, open a class: same URL.
2. Hub: each of the four links opens its screen at `/class/<section>?c=<id>`; back links return to the hub; the hub back link goes to `/classes`.
3. `/class`, `/class?c=`, `/class?c=a%2Fb`, `/class/members` (no id): "Class not found", and no Firestore request in the Network tab.
4. Another user's id: "Class not found" as before. Old `/classes/<id>` URLs: 404.
5. Reload a sub-page: it still loads (id comes from the query string).

### Known limitations and risks
- Not executed. Check first: `npm run lint` (`react-hooks/set-state-in-effect`: the effects were moved unchanged), typecheck, `npm test`, `npm run build` (the build must prerender the five pages with `useSearchParams` inside Suspense; the `[classId]` stubs call `notFound()` in a dynamic route).
- The not-found state of the sub-pages exists twice (gate, for a bad id; view, for a missing or foreign class). Unchanged behaviour, slightly duplicated markup.
- Not changed (out of scope): `public/sw.js` and `src/lib/pwa.ts` do not reference class URLs yet (TASK-020).

## CR-005 · Attendance: per-category check beside each name (2026-12-03)

Request: "beside the name I need to check the attended category; remove the category field from top." Supersedes the CR-002 selector. No shell: nothing was run (no lint, typecheck, test, build). No git branch.

### What changed
- `src/app/(app)/class/attendance/page.tsx`: rewritten. Top has only the date picker. Each member row = name on top, wrapping chips below (one `<label>` + sr-only checkbox per category, min-h 44px, visible check icon, `aria-label` "member — category", locale-sorted categories). On load for the date it fetches the sessions of ALL categories (`getExistingSessions`, parallel `getDoc`; no rules/index change) and prefills the grid. Loading is derived from a key (`date|attempt|sessionAttempt`), no setState in effect bodies. Save is disabled while loading/saving or with nothing to save; success toast + baseline reset; failure toast, marks kept. Discard confirm only on date change while dirty. Empty states (no categories / no members) unchanged.
- `src/lib/attendance.ts`: new `Grid`, `buildGrid`, `toggleCell`, `countChecked`, `isGridDirty`, `sessionsToWrite`. Removed dead `startingMarks`, `sameSelection`, `selectionKey`, `pruneSelection`.
- `src/lib/data/sessions.ts`: `saveSessions(classId, uid, date, sessions)` takes a categoryId -> marks map; still one `writeBatch`, same fields, `serverTimestamp()`, offline/timeout handling.
- Messages (en, ar): removed `att.categoriesSelected`, `selectCategory`, `selectCategoryHint`, `overwriteNotice`, `new`, `saved`, `present`, `absent`; added `att.chipLabel`; changed `att.counter` to "Attendance marks: {n}". `att.category` kept (dashboard). `CategoryMultiSelect` and `dashboard-filter` untouched.
- `tests/unit/attendance.test.ts`: CR-002 tests for removed helpers replaced by tests for the new ones (grid prefill, toggle, count, dirty, which sessions are written, 10 x 100 size).
- Docs: design-spec SCR-004, project-state CR-005 row.

### How to test manually
1. Open attendance: only the date at the top; each member shows chips for every category. Check some, Save: Firestore has `{categoryId}_{date}` only for categories with a check.
2. Reload / change date back: grid prefilled. Uncheck all of a saved category and Save: that session is overwritten with all false. Class with no saved session and no checks: Save disabled.
3. Check, change the date: discard confirm. Offline Save: error toast, marks kept.
4. 360px, Arabic/RTL, keyboard (Space toggles, focus outline), 1 and ~10 categories, 100 members.

### Known limitations and risks
- Not executed. Check first: `npm run lint`, typecheck, `npm test`, build. Tailwind `has-[:focus-visible]:` variant is used for the chip focus ring (needs Tailwind v4 or 3.4+; not verified).
- The page and `saveSessions` have no automated tests (need the emulator). The bottom-bar counter text changed meaning (total checks, not present of N).
- A saved session whose category was later deleted is ignored by the grid (cascade deletes it anyway).
- TCs for REQ-016..020/032 in `docs/06-qa` were not updated (QA's job).

## CR-006 · Floating "Install app" button (2026-12-03)

Request: "need to add floating button for installing the app." (REQ-045, REQ-046, US-018). No shell: nothing was run (no lint, typecheck, test, build). No git branch. CR-004 / offline tasks untouched.

### What changed
- `src/lib/install.ts` (new, pure, no globals): `isStandalone`, `isIos` (UA, or MacIntel + touch for iPadOS), `isDismissed(now, stored)` (bad/absurd values = not dismissed), `dismissUntil(now)` (now + 7 days), key and constant.
- `tests/unit/install.test.ts` (new): the four functions.
- `src/components/InstallButton.tsx` (new, client): standalone/iOS detection and the dismissal flag go through `useSyncExternalStore` (server snapshot renders nothing, so no hydration mismatch). `beforeinstallprompt` / `appinstalled` listeners are in an effect that only calls setState inside the callbacks. Click on Chromium: `prompt()`, await `userChoice`, event discarded (button hides). iOS: native `<dialog>` with the localized steps. Dismiss "x" (44 px, aria-label) stores the "hidden until" timestamp in localStorage (try/catch, in-memory fallback). `print:hidden`.
- `src/app/layout.tsx`: mounts `<InstallButton />` inside the providers.
- Messages (en, ar): new `install` block (`button`, `dismiss`, `iosSteps`); `common.close` reused.

### Placement decision
Fixed at `end-4` (RTL-aware) with `bottom-[calc(6rem+env(safe-area-inset-bottom))]` on every page. The sticky Save bar is about 68 px, so 96 px always clears it; no per-page logic or CSS variable. z-40: under toasts (z-50) and the dialog top layer. Trade-off: on pages without a bottom bar the button floats slightly higher than strictly needed.

### How to test manually (production build: `npm run build && npm start` over HTTPS or localhost)
1. Android Chrome: the button appears; tap it, accept the system prompt, the app installs and the button disappears. Cancel the prompt: the button hides until the next page load/event.
2. iOS Safari (iPhone and iPad): the button shows; tap it, the dialog says "Tap Share, then Add to Home Screen" (ar and en); Close and Esc close it.
3. Open the installed app (standalone): no button. Desktop Firefox: no button.
4. Tap "x": the button disappears and stays hidden after reload; in DevTools set `5edma.installDismissedUntil` to a past number: it returns. Private mode: no crash.
5. Attendance page at 360 px, RTL (ar) and LTR (en): the button sits at the end corner above the Save bar and never covers Save. Toasts and dialogs stay on top. Print preview: hidden. Keyboard: Tab reaches both buttons with a visible focus ring.
6. `npm run dev`: no console errors, no hydration warning.

### Known limitations and risks
- Not executed. Check first: `npm run lint` (set-state-in-effect: no setState in effect bodies, only in listeners), typecheck, `npm test`, `npm run build`. `tests/unit/messages.test.ts` should confirm ar/en key parity.
- If `beforeinstallprompt` fires before React hydrates, the event is missed until the next navigation/reload (the layout mounts early, so rare).
- After the Chromium prompt is cancelled the event is spent; the button returns only when the browser fires a new event.
- iOS Chrome/Firefox (WebKit) also get the Safari instructions; the Share menu wording is the same on current iOS.
- The component has no automated test (pure logic is tested).

## TASK-013 · Vercel deploy readiness: code and docs part (2026-12-03)

Implements the repo side of TASK-013 (NFR-001, NFR-004). No shell: nothing was run (no lint, typecheck, test, build, audit). No cloud resources created, nothing deployed. No git branch. The manual console steps are in `docs/07-release/deploy-checklist.md` and are NOT done.

### What changed
- `next.config.ts`: headers for `/:path*`: CSP, HSTS (2 years, includeSubDomains, preload), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `X-Frame-Options: DENY` (per architecture §7). `poweredByHeader: false` kept. The `/sw.js` rule is kept (keys do not overlap with the global rule, so both apply). Each choice is commented in the file.
- CSP: `default-src 'self'`; `script-src 'self' 'unsafe-inline'` (+ `'unsafe-eval'` only when `NODE_ENV=development`); `style-src 'self' 'unsafe-inline'`; `img-src 'self' data: blob:`; `font-src 'self' data:`; `connect-src 'self'` + `identitytoolkit`, `securetoken`, `firestore` `.googleapis.com` + `https://www.googleapis.com` (+ emulator hosts and `ws://localhost:*` in dev only); `frame-src 'none'`; `worker-src 'self'`; `manifest-src 'self'`; `object-src 'none'`; `base-uri 'self'`; `form-action 'self'`; `frame-ancestors 'none'`.
- Deviation from the brief: `frame-src 'none'` instead of allowing `*.firebaseapp.com`, because `src/lib/firebase.ts` uses `initializeAuth` with no popup/redirect resolver, so no auth iframe is loaded. If a popup or redirect sign-in is ever added, add `frame-src https://<project>.firebaseapp.com` and `https://apis.google.com` in `script-src`.
- Deviation from architecture §7 text: `img-src` adds `blob:` and `font-src` adds `data:` (as requested), `connect-src` adds `www.googleapis.com`. Architecture §7 was not edited; update it if you want it to match.
- `.github/workflows/ci.yml`: order is now lint, typecheck, unit tests, rules tests, build, audit. The single audit step was split in two.
- `README.md`: "Deploy to Vercel" is now a numbered manual checklist. New `docs/07-release/deploy-checklist.md` (Andrew-only vs automated, smoke test, production approval gate, rollback).

### npm audit options (firebase-tools devDependency)
`firebase-tools` pulls a large tree and often has findings that never ship. Options: (a) `npm audit --audit-level=high` on everything (previous; can fail CI on dev-only issues), (b) `npm audit --omit=dev --audit-level=high` (production only; misses dev issues), (c) both, with a lower bar for dev. Applied (c): production at high, everything at critical. If the critical step fails on a dev-only advisory with no fix, upgrade `firebase-tools`, or as a last resort document and accept it here; do not drop the production step. Not run, so the current result is unknown.

### Browser CSP verification (must be done on the Preview URL, and again on prod)
The CSP can break Firebase calls and I could not test it. Steps, with DevTools open (Console and Network, "Preserve log" on):
1. Open the preview URL with a hard reload. Expected: no console errors. A message like `Refused to connect to 'https://...' because it violates the following Content Security Policy directive: "connect-src ..."` means an endpoint is missing; the URL is in the message.
2. Sign up a new account, log out, log in. Expected requests (all 200): `identitytoolkit.googleapis.com/v1/accounts:signUp` / `signInWithPassword` / `accounts:lookup`; `securetoken.googleapis.com/v1/token` after about an hour or on reload.
3. Create a class, add a member, save attendance, open the dashboard. Expected: `firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel` and `/Listen/channel` (or `documents:commit` / `batchGet`) requests, status 200, no CSP messages.
4. Reload while logged in: session persists, no CSP messages.
5. Expected harmless messages: none from CSP. Inline-script and inline-style violations must NOT appear (they would mean `'unsafe-inline'` is not applied).
6. PWA: Application → Service Workers shows `sw.js` activated, Manifest loads, icons load (`img-src`, `manifest-src`, `worker-src`). Install button works.
7. Print preview: no CSP messages.
8. If Firestore falls back to long polling it still uses `firestore.googleapis.com`. If Auth calls something not listed (for example reCAPTCHA if reCAPTCHA Enterprise protection is enabled in the Firebase project: `www.google.com`, `www.gstatic.com`, `recaptchaenterprise.googleapis.com`), the console names it. Fallback for unknown Google API endpoints: replace the four hosts with `https://*.googleapis.com` (still scoped to Google APIs) and log it.
9. On Vercel previews, the Vercel toolbar (`vercel.live`) may be blocked by the CSP; harmless, or disable the toolbar.
10. Local check: `npm run build && npm start`, then `curl -I http://localhost:3000` and compare headers (HSTS is only honoured over https).

### Checks done by reading (not by running)
- `next.config.ts` re-read against the `NextConfig` type: `headers()` returns `{ source, headers: { key, value }[] }[]`, which matches. `NODE_ENV` is read at config load; `next dev` sets it to `development`.
- Secrets grep (excluding node_modules, .next, docs): no `AIza`, no private keys, no real `apiKey:`. The only hits are `apiKey: "demo-api-key"` in `src/lib/firebase-config.ts` (emulator placeholder) and test fixtures. `.env`, `.env.local` exist in the working folder but contain empty values only (names checked, values not read); `.gitignore` ignores `.env*` except `.env.example`. There is no git repo in this folder, so tracked state could not be confirmed. `.env.example` needed no change.

### Known limitations and follow-ups
- Not executed: lint, typecheck, build, CI. Please run `npm run build` first.
- Still manual (Andrew): everything in `deploy-checklist.md` section B, the smoke test, and the production approval.
- TASK-012 was running in parallel; the checklist's smoke test assumes its polish is merged.
- `'unsafe-inline'` scripts stay as an accepted risk (architecture §7). A nonce-based CSP via middleware would remove it; candidate for a later hardening task.
- Offline-first (v0.2) must re-check the CSP if it adds new origins (it should not).

## TASK-012 · RTL / mobile / a11y polish (2026-12-03)

Review and fix pass by reading all of `src/app` and `src/components` against design-spec §5 to §7. No shell: lint, typecheck, tests and build were NOT run, and nothing was viewed in a browser or on a device. No git branch. `next.config.ts` and `README.md` untouched. The stub under `src/app/(app)/classes/[classId]` was ignored. No message keys were added or changed (ar/en parity unchanged).

### Checked, no change needed
- Logical CSS: grep for `ml-|mr-|pl-|pr-|left-|right-|text-left|text-right|rounded-l|rounded-r|border-l|border-r` and `margin-/padding-(left|right)` found nothing (only `inset-x-0`, which is symmetric). Chevrons (PageHeader back, class list row) and the logout icon already have `rtl:-scale-x-100`. The install button uses `end-4`, `rounded-s-full`, `rounded-e-full`.
- `<html lang dir>` comes from the locale cookie. One h1 per screen (PageHeader or the AuthForm title); dialogs use h2. The dashboard print header uses `<p>`, not a second h1.
- Hard-coded text: grep for JSX text, `aria-label`, `placeholder`, `title`, `alt` attributes found no literals outside `t()`. Only decorative glyphs remain (aria-hidden): the check mark, circle, caret, cross and warning sign.
- Dialogs are native `<dialog>` with `showModal()`: focus is trapped and restored by the browser, Esc closes (through `onCancel`). Icon-only buttons (logout at 360 px, row rename/delete, toast close, install dismiss) have `aria-label`. Attendance chips are real checkboxes (sr-only input, focus ring through `has-[:focus-visible]`). The category multi-select is `<details>`/`<summary>` plus checkboxes: Enter/Space/Tab work natively. The install button is a real `<button>`.
- Contrast from the tokens: primary on white 7.9:1 (indigo-700), muted-foreground (#475569) on white 7.6:1 and on #f8fafc 7.2:1, danger #b91c1c on white 6.5:1 and on danger-soft ~6:1, success #15803d with white text 5.0:1, input border #64748b on white 4.8:1 (3:1 needed for UI). All AA. Computed by hand from the hex values, not with a tool.
- Present/absent is never colour alone: chips show a check or circle glyph and are checkboxes (state announced); the dashboard shows numbers in labelled columns.
- lint hazard `react-hooks/set-state-in-effect`: every effect only sets state inside promise callbacks, event listeners or `onAuthStateChanged` callbacks (classes, hub, members, categories, attendance, dashboard, auth-context, install). The install env/dismissed values use `useSyncExternalStore`. No synchronous setState in an effect body was found.

### Fixed
- Long names: PageHeader h1, class list rows, member and category rows, dashboard class-name line, ConfirmDialog title/body, EmptyState and Alert text now wrap with `break-words` (and `min-w-0` where they are flex children) instead of truncating, so the full name is readable on a touch screen (a `title` tooltip is not available there). Rows grow (`min-h-14 py-2`) instead of fixed `h-14`. All name cells keep `dir="auto"`.
- Attendance chips: `max-w-full` so a long category name wraps inside the chip instead of widening the page.
- Date inputs (attendance, dashboard): `min-w-0` so iOS Safari's intrinsic date-input width cannot overflow the 2-column grid at 360 px.
- Members and categories inline rename: at 360 px the input shared one row with Save and Cancel and was about 110 px wide. It now stacks (input, then the two buttons) below `sm` and stays one row from `sm` up.
- Add-form button offset corrected from `mt-7` (28 px) to `mt-[1.875rem]` (the label line is 26 px plus a 4 px gap).
- Class hub links: `min-h-12 py-2` instead of fixed `h-12`, so a longer label wrapping to two lines in the 2-column grid does not overflow.
- Dashboard table: the scroll container is now `role="region"` with an accessible name and `tabIndex=0` with a focus ring, so keyboard users can scroll it (the one allowed horizontal scroll).
- TextField error text now has `role="alert"` (plus the existing `aria-describedby`), so a submit-time error is announced even though focus does not move. The icon aligns to the first line.
- Dialogs (confirm, create class, iOS install steps): `max-h-[calc(100dvh-2rem)] overflow-y-auto` so they stay usable in landscape and at large text sizes.

### Found, not fixed (and why)
1. Dashboard table name column still truncates with a `title` (it must stay one row per member in a scroll container, and wrapping would break the print layout). Full names are visible in the print report and on the attendance and members screens.
2. `CategoryMultiSelect` does not close on Esc or on outside click (native `<details>`). Not required by the spec; a custom popover is a larger change.
3. `CategoryMultiSelect` when `disabled`: only `pointer-events-none`, the summary can still be opened by keyboard (options inside are disabled). The dashboard never passes `disabled`, so no user impact today.
4. No "skip to content" link. Not in design-spec §7; the header has three controls, so the cost is small. Candidate for a later task.
5. `manifest.ts` is static (`lang: "ar"`, `dir: "rtl"`, name "5edma" in both). A per-locale manifest would need a route handler reading the cookie; defer.
6. The percent cell shows "–" for no data; screen readers may skip it. Could use an sr-only "no data" key (needs a new ar/en message); defer.
7. Inputs with `dir="ltr"` (email, password) keep text at the left in RTL, as design-spec asks; the hint and error text below follow the page direction.
8. Rename/delete `aria-label`s embed the user name without a bidi isolate; a mixed-script name can be read in an odd order by some screen readers. Low impact.
9. Arabic and Eastern digit rendering of native `type="date"` depends on the browser/OS locale and cannot be controlled from CSS.

### Needs a real-device check (not done)
- 360 px width in ar and en: no horizontal scroll anywhere except the dashboard table; the two-line wrapping of the hub links, long names (Arabic only, English only, mixed, one 60-character word without spaces) in the classes list, members, categories, attendance chips, header and delete dialog.
- Samsung Internet, Safari iOS (date inputs, `<dialog>`, `100dvh`, safe-area padding under the sticky Save bar and install button), Firefox and Edge: `has-[:focus-visible]` on chips, `<details>` marker hidden, sticky Save bar vs install button overlap.
- Keyboard-only run: Tab through each screen, open and Esc-close each dialog and check focus returns to the trigger; toggle chips with Space; operate the category multi-select and the install button; scroll the dashboard table with arrow keys.
- Screen reader smoke (TalkBack, VoiceOver): error announcements, chip names, dialog titles.
- Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`. A `//` comment sits inside a JSX ternary branch in the dashboard page (valid JS, but verify the build).

## BUG-013 · "Export PDF" does nothing useful on iPhone (2026-12-07)

Defect against REQ-027 / US-013 (registered as BUG-013 in `docs/06-qa/bugs.md`; the requester called it BUG-012, which was already taken by the npm audit finding). No shell and no git: lint, typecheck, tests and build were NOT run, `npm install` was NOT run, and nothing was tried in a browser or on a device. The code was only re-read.

### Cause
`onExport` only did `window.print()`. On iOS that is a no-op in an installed PWA and an unclear print preview in Safari.

### What changed
- `src/lib/pdf-export.ts` (new, pure): `chooseExportStrategy({ios, standalone})` ("print" | "client-pdf"), `chooseDelivery({canShareFiles})` ("share" | "download"), `pdfFileName` (`5edma-<class>-<from>-<to>.pdf`, illegal/control/bidi characters replaced, class part capped at 60 characters), `chunkByHeight` (page split at row boundaries from measured row heights), `chooseCanvasScale` (max 2, max 12 M px per page canvas) and the `PdfReport` type.
- `src/lib/pdf-export-client.ts` (new, browser only, loaded with `import()` on click, and it loads `html2canvas` and `jspdf` the same way): builds an off-screen A4 layout (794 x 1123 px, 15 mm padding, white, black, `dir`/`lang` from the locale, Cairo through `var(--font-cairo)`), measures every row with the real font, splits into pages, builds one page element per chunk (report header on page 1, table header on every page), rasterises each page (JPEG 0.92, canvas freed right after) and writes it into a jsPDF A4 page. Arabic is shaped by the browser; jsPDF's text API is not used. All text is set with `textContent` (names are never parsed as HTML). `deliverPdf` shares the file when `navigator.canShare({files})` is true, does nothing on `AbortError`, otherwise downloads through an anchor (or `window.open(blobUrl)` when the anchor has no `download` support). Object URLs are revoked after 60 s.
- `src/app/(app)/class/dashboard/page.tsx`: `onExport` picks the strategy (iOS via `isIos`, or standalone via `isStandalone`) and keeps the old print path unchanged for the rest. The button shows `loading` (disabled, `aria-busy`, spinner, "Preparing the PDF…"), plus a `role="status"` live region and an error toast on failure.
- Safari only allows `share()` right after a tap, and rendering takes seconds. If the share is refused with `NotAllowedError`, the file is kept and a "PDF is ready / Save PDF" button appears; its click calls `share()` directly (module already loaded, no `await` before it), and falls back to a download if that fails too. The saved file is only offered while the same filter is on screen.
- `messages/en.json`, `messages/ar.json`: `dash.exportPreparing`, `dash.exportError`, `dash.exportReady`, `dash.exportSave`.
- `package.json`: `html2canvas ^1.4.1` (last release; it is no longer actively maintained), `jspdf ^3.0.3` (both MIT). Not installed yet; the lockfile is not updated.
- `tests/unit/pdf-export.test.ts` (new): strategy, delivery, file name, page chunking (60 rows, oversized row, bad heights), canvas scale.

### CSP / service worker
No change to `next.config.ts` expected, not verified in a browser:
- No `eval`/`new Function` is needed by these libraries for this use (`script-src` has no `unsafe-eval` in production).
- Download and `window.open` use `blob:` URLs; `img-src` is not involved (jsPDF reads the JPEG data URL itself, no `<img>` is loaded). The Blob goes to the OS PDF viewer or Files.
- html2canvas renders in a hidden same-origin iframe it creates without a URL (`about:blank`). `frame-src 'none'` should not apply to that, but if the console shows a `frame-src` violation on the device, report it; the fix would be `frame-src 'self'` with a comment, and it needs Andrew's OK.
- The libraries load as same-origin `/_next/static/` chunks, which the service worker already caches (cache-first). Offline and never loaded before = the chunk fails to load = the error toast.

### Known limitations and risks
- The PDF made on iOS/installed apps is a picture of the text (not selectable or searchable); desktop/Android print still gives text PDFs. File size is roughly 100-250 KB per page (estimate).
- Table borders are horizontal rules only (so measured row heights add up exactly); the print CSS draws a full grid.
- html2canvas 1.4.1 cannot parse modern CSS colour functions (`oklch`, `color-mix`) that Tailwind v4 uses in some utilities. The off-screen layout uses only inline hex colours, so it should be fine, but if the device throws "unsupported color function", swap the dependency for `html2canvas-pro` (drop-in) and change one import.
- In an installed app the anchor-download fallback may leave the app (no browser back button). It only happens when file sharing is unavailable.
- `jspdf` pulls in optional dependencies (`canvg`, `dompurify`, ...) that are not used here. Run the dependency audit (see below) before the next release.
- Installed Android PWAs now also use the client PDF (standalone rule from the task), not `window.print()`.

### How to test manually (needs a real device)
1. `npm install`, `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm audit --omit=dev --audit-level=high` (compare with BUG-012; only new findings from html2canvas/jspdf matter here).
2. iPhone Safari (browser tab): dashboard with sessions, tap "Export PDF". Expect the button to show "Preparing the PDF…", then the share sheet with "Save to Files"; the file opens in Files/Preview with the right text. If the "PDF is ready" row appears instead, tap "Save PDF" and the share sheet must open.
3. iPhone installed PWA (Add to Home Screen): same as 2.
4. Cancel the share sheet: no error toast, button back to normal.
5. Android Chrome (browser tab): still opens the print dialog and the file name is `5edma-<class>-<from>-<to>`.
6. Desktop Chrome: print dialog as before; with Chrome device emulation of iPhone the client PDF path can be tried (download or share).
7. Arabic (RTL) and English (LTR): header text, column order (name first at the reading start), digits 0-9, dates DD/MM/YYYY.
8. A class with 60 members over several pages: no row cut in half, table header on every page, report header on page 1 only; long names (wrapping, one long word), mixed Arabic/English names; one or several categories selected (category line wraps).
9. Turn the network off after the page loaded and tap export: the libraries may not be cached yet, so the error toast "Could not create the PDF" is the expected result.
10. Watch the console for CSP violations during export.

### Follow-ups
- If html2canvas misbehaves on iOS, evaluate `html2canvas-pro` (maintained) as the replacement.
- Page numbers in the PDF footer (not asked for).

## v0.1.1 · Bug-fix release (2026-12-07)

Fixes BUG-001 to BUG-012 as listed below; BUG-013 (iOS PDF) was already fixed and confirmed working by Andrew. No shell and no git in this session: `npm run lint`, `typecheck`, `npm test` and `npm run build` were NOT run, nothing was tried in a browser or on a device. Everything was re-read only. Version bumped to 0.1.1 in `package.json`.

### What changed, per bug
- **BUG-001** (unsaved-changes guard): new `src/lib/unsaved-guard.ts` (pure: `shouldInterceptLinkClick`, `GUARD_SELECTOR`) and `src/lib/use-unsaved-guard.ts` (hook). While the grid is dirty: `beforeunload` (reload, tab close); a capture-phase document click handler holds back clicks on same-origin `<a href>` and on `[data-unsaved-guard]` elements (the Log out button), opens a second `ConfirmDialog` (`att.discard.*` texts) and, on Discard, replays the click with `el.click()`; a sentinel history entry plus `popstate` handles the browser Back button/gesture (Keep pushes the sentinel again, Discard calls `history.back()`). State is set only from event handlers, never in an effect body. `attendance/page.tsx` uses it with `dirty`; `AppHeader.tsx` marks Log out with `data-unsaved-guard`. Limitation: the sentinel entry stays in the history after a save or after leaving by link, so one extra Back press can land on the same screen again; forward gestures are not intercepted; the language switch is not guarded (it keeps the page state).
- **BUG-011**: `InstallButton.tsx`: `<dialog onClick>` closes when `e.target === e.currentTarget`; padding moved to an inner `div` so taps inside never hit the dialog element; Esc and Close kept; focus is returned to the trigger in `onClose` (explicit, for iOS Safari).
- **BUG-003**: new key `class.backToClass` ("Back to class" / "العودة إلى الفصل") used on members, categories, attendance and dashboard; `class.back` stays for the hub and the not-found links (they do go to the list). The SCR-004 wireframe shows the class name as the label; "Back to class" was chosen because members/categories/attendance do not hold the class name. Follow-up if Andrew wants the name.
- **BUG-004**: `saveSessions` now rejects with `SAVE_UNCONFIRMED_CODE` (`errors.ts`) on the 15 s timeout (offline pre-check keeps `unavailable`, since nothing was queued). The page shows the new neutral `att.saveUnconfirmed` toast, keeps the marks, then `confirmPendingSave` (`sessions.ts`: `waitForPendingWrites` + re-read) replaces only the baseline and the saved-state when the connection returns: clean grid + "Saved" toast if the batch was committed, still dirty + "Not saved" toast if it was dropped. Answers for another date are ignored (`keyRef`).
- **BUG-005**: `MIN_DATE = "2020-01-01"` and `isCompleteDate` in `attendance.ts`; `isSelectableDate` requires it; the dashboard handler uses `isCompleteDate`; both date inputs get `min`. Product assumption to confirm: no attendance before 2020.
- **BUG-006**: `ci.yml` push trigger is `[main, master]` (plus `pull_request`).
- **BUG-009**: a `DD/MM/YYYY` text (via `formatDate`, `dir="ltr"`) under the attendance date and the dashboard From/To. Searched `src/` for `toLocale*`, `Intl.DateTimeFormat`, `toISOString`: the only other date output is `formatDate` (print header, PDF).
- **BUG-010**: `next.config.ts` sets `env.NEXT_PUBLIC_BUILD_ID = VERCEL_GIT_COMMIT_SHA ?? Date.now()`; `ServiceWorkerRegistrar` registers `/sw.js?v=<id>` (`swUrlForBuild`); `public/sw.js` reads `?v=` from `self.location.search` (same sanitising pattern as `sanitizeBuildId`), names its cache `5edma-static-<id>` and still deletes other `5edma-*` caches on activate. `pwa.ts` + `pwa.test.ts` updated. The `/sw.js` header rule matches by path, so the query does not affect it.
- **BUG-008**: `AppHeader.tsx`: `window.location.replace("/login")` after `signOut` (no `useRouter`).
- **BUG-002 (temporary, replaced by v0.2)**: `src/lib/write-timeout.ts` (`withWriteTimeout`: offline fails at once, else 15 s) wraps `createClass`, `addMember`, `renameMember`, `addCategory`, `renameCategory` and the commits/deletes of the two delete cascades. `src/lib/use-online.ts` + `src/components/OfflineNotice.tsx` + key `err.offline`: while offline, create class (button and dialog Create), Add, rename (pencil, Save), delete (trash) are disabled with the notice. Dialogs and spinners now always end within about 15 s. Caveat: after a timeout the SDK may still deliver the write later (an item can appear after a reload); this is exactly what v0.2 removes. Delete this file set when TASK-014+ lands.

### Not done on purpose
- **BUG-007**: needs Firebase console setup; options written in `docs/07-release/handover.md` section 8 (open decision for Andrew).
- **BUG-012**: package.json untouched. Andrew runs, in `D:\WORK\Agency\5edma`: `npm audit fix` (non-breaking; fixes `websocket-driver`), then `npm ls @grpc/grpc-js` and `npm audit --omit=dev --audit-level=high`. If `@grpc/grpc-js` is still 1.9.x: `npm update @grpc/grpc-js`; if the `~1.9` pin of `@firebase/firestore` blocks it, add `"overrides": { "@grpc/grpc-js": "^1.14.7" }` to package.json, `npm install`, then `npm test`, `npm run test:rules`, `npm run build`. Never `npm audit fix --force` (proposes firebase 9). Reachability notes are in BUG-012. If an override is not wanted, document accepted risk and let CI ignore the two advisory IDs.
- **BUG-013**: unaffected. `pdf-export*.ts` untouched; the dashboard changes only touch the date fields and the back label; the service worker still caches `/_next/static/` chunks, now per build.

### New and updated tests
`tests/unit/unsaved-guard.test.ts` (new), `write-timeout.test.ts` (new, fake timers), `pwa.test.ts` (build id, URL, search parsing, cache name), `attendance.test.ts` (`isCompleteDate`, partial years), `errors.test.ts` (`SAVE_UNCONFIRMED_CODE`, `err.offline` in both languages). `messages.test.ts` guards ar/en parity for `err.offline`, `class.backToClass`, `att.saveUnconfirmed`. The hooks and components have no unit tests (the vitest environment is `node`).

### How to test manually
1. Attendance: tick a chip, then tap the back link / the app name / Log out / the Back gesture / reload: each asks (Keep = nothing changes and marks stay; Discard = leaves). Save first, then leave: no prompt. Open it in a new tab with Ctrl+click: no prompt.
2. iPhone Safari: Install app, tap the dark area: closes, focus back on the button; Esc and Close still work.
3. Back link on Members/Categories/Attendance/Dashboard reads "Back to class" and opens the hub.
4. DevTools Slow 3G or throttle then block network after pressing Save: after 15 s the "Couldn't confirm" toast, marks stay; restore the network: the screen settles and "Saved" (or "Not saved") appears.
5. Desktop Chrome: type the year digit by digit in the attendance date with unsaved marks: no dialog until the year is 2020 or later; same on dashboard From/To (no extra queries in the Network tab).
6. Push to `master` on GitHub: the CI workflow starts.
7. Date text under the fields shows DD/MM/YYYY with 0-9 on an en-US and an ar device.
8. After two deploys: Application > Cache Storage shows only the `5edma-static-<sha>` of the latest deploy; `/sw.js?v=<sha>` is the registered script.
9. Log out: full page load of `/login` (Network tab shows a document request).
10. Offline (DevTools Offline): "You're offline" notice, create/add/rename/delete disabled; throttle to "Offline" after pressing Add: the spinner ends with a connection error within about 15 s.
11. `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

### Things to check first when the commands run
- Lint (`react-hooks`) on `use-unsaved-guard.ts` (refs read in handlers only) and on the `keyRef` effect in the attendance page.
- Type check of `event.returnValue = ""` and of `shouldInterceptLinkClick(event, ...)` with a `MouseEvent`.
- Next.js `pushState` / `popstate` behaviour of the sentinel entry in the real App Router (not tried).
