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
