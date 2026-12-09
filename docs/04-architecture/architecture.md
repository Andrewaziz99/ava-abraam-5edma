# 5edma — Architecture (v0.1)

Version 1.0 · 2026-11-30 · Status: **awaiting Andrew plan approval**
Inputs: `docs/02-requirements/srs.md` v1.0, `user-stories.md` v1.0, `docs/01-sales/solution-outline.md` (context; hosting/Functions superseded by ADR-001). Screens: per `docs/03-design/design-spec.md`.
Decision record: `docs/decisions/ADR-001-vercel-firebase-spark-no-functions.md`.

## 1. Principles
- **Very simple.** One Next.js app on Vercel and one Firebase project per environment on the **Spark (free) plan**. No server code that touches data, no Cloud Functions, no Admin SDK, no extra services.
- **The browser talks straight to Firebase.** It uses Firebase Auth (email/password) and Firestore through the client SDK. **Firestore security rules are the only security boundary.** The route guard only improves UX.
- **ar first.** Arabic is the default (RTL) and English is the alternative (LTR). Every string lives in `messages/*.json`.

## 2. Overview

```mermaid
flowchart LR
  U["Servant (browser, mobile-first)"]
  subgraph Vercel
    N["Next.js App Router (TS, Tailwind, next-intl)<br/>static/client pages + security headers"]
  end
  subgraph Firebase["Firebase project (Spark plan)"]
    A["Firebase Auth<br/>email/password"]
    F[("Cloud Firestore<br/>+ security rules")]
  end
  U -- HTTPS: HTML/JS --> N
  U -- "Auth SDK (ID token)" --> A
  U -- "Firestore SDK (rules check ownerUid == auth.uid)" --> F
```

- **Rendering.** The root layout is a server component. It reads the `NEXT_LOCALE` cookie and sets `<html lang dir>`. All data pages are client components (`"use client"`) that call Firebase directly.
- **Auth state.** An `AuthProvider` wraps `onAuthStateChanged`. The `(app)` route group layout shows a spinner until auth resolves, then redirects to `/login` if there is no user (REQ-004). After logout it calls `router.replace('/login')`. ~~The Firestore cache is memory-only.~~ **Changed by CR-004 (ADR-002):** the Firestore cache is now persistent (IndexedDB, multi-tab). Logout wipes it (flush or warn, `terminate()` + `clearIndexedDbPersistence()`, hard reload to `/login`), so Back or a shared device cannot show data after logout (US-003, REQ-041). See section 9.
- **Auth init.** Use `initializeAuth(app, { persistence: browserLocalPersistence })` with no popup/redirect resolver. This avoids the auth iframe and keeps the CSP tight.
- **i18n.** next-intl is set up **without i18n routing**: no `/ar` URL prefixes. `src/i18n/request.ts` reads the `NEXT_LOCALE` cookie (default `ar`). The language switch calls a server action that sets the cookie (1 year), then `router.refresh()` (REQ-030).
- **Formats (REQ-031, BR-09).** `lib/dates.ts` provides:
  - `todayCairo()`, which uses `Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' })` and returns `YYYY-MM-DD`.
  - `formatDate('YYYY-MM-DD')`, which returns `DD/MM/YYYY`.
  - Numbers via `Intl.NumberFormat('en')` (or locale `ar-EG-u-nu-latn`) so digits are always 0–9.
- **Sorting.** Use `Intl.Collator(locale, { sensitivity: 'base' })` on the client for classes, members and dashboard rows (REQ-007, REQ-010). Queries have no `orderBy`, so fewer indexes are needed.
- **Errors.** Firebase error codes map to message keys in `lib/errors.ts`. `auth/invalid-credential`, `auth/wrong-password` and `auth/user-not-found` all map to one generic "Incorrect email or password" (REQ-005). `permission-denied` and `not-found` on a class render a "Class not found" state (US-005).
- **Logging and analytics.** None in v0.1 (out of scope). Use `console.error` in dev only. Vercel runtime logs are enough.

## 3. Firestore data model

Each class owns its data as subcollections. **Every document carries `ownerUid`**, so rules can check `resource.data.ownerUid == request.auth.uid` directly, and every query must include `where('ownerUid', '==', uid)`.

```mermaid
erDiagram
  CLASS ||--o{ MEMBER : "members/"
  CLASS ||--o{ CATEGORY : "categories/"
  CLASS ||--o{ SESSION : "sessions/"
  CATEGORY ||--o{ SESSION : categoryId
  CLASS { string name  string ownerUid  timestamp createdAt }
  MEMBER { string name  string ownerUid  timestamp createdAt }
  CATEGORY { string name  string ownerUid  timestamp createdAt }
  SESSION { string ownerUid  string categoryId  string date  map marks  timestamp updatedAt }
```

| Path | Fields | Notes |
|------|--------|-------|
| `classes/{classId}` | `name` (1–60), `ownerUid`, `createdAt` | Create only. Rename and delete are out of scope (OQ-2). |
| `classes/{classId}/members/{memberId}` | `name` (1–80), `ownerUid`, `createdAt` | Only the name is stored (BR-10). |
| `classes/{classId}/categories/{categoryId}` | `name` (1–40), `ownerUid`, `createdAt` | Uniqueness (case-insensitive, trimmed) is checked on the client against the loaded list (BR-03). Rules cannot enforce it, and that is an accepted risk. |
| `classes/{classId}/sessions/{categoryId}_{date}` | `ownerUid`, `categoryId`, `date` (`YYYY-MM-DD`, Cairo), `marks: { [memberId]: boolean }`, `updatedAt` | **One document per class × category × date.** Each map entry is one logical attendance record (member × category × date). The deterministic ID means re-saving overwrites and never duplicates (BR-04, REQ-018/019). Saving is one `setDoc` (NFR-004: under 2 s for 100 members). |

Sample session:
```json
// classes/c_01/sessions/cat_02_2026-12-04
{ "ownerUid": "k3Jd...", "categoryId": "cat_02", "date": "2026-12-04",
  "marks": { "m_07": true, "m_08": false, "m_09": false },
  "updatedAt": "<serverTimestamp>" }
```

**Write flows**
- **Save attendance (REQ-018).** (CR-004: the write is queued locally and **not awaited**; the 15 s timeout and the "fails when offline" check are removed, see section 9.) `setDoc(sessionRef, { ownerUid, categoryId, date, marks: <every current member → bool, default false>, updatedAt: serverTimestamp() })`.
- **Delete member (REQ-012, BR-08).**
  1. Query the class's sessions (`ownerUid == uid`).
  2. For each session where `marks[memberId]` exists, `updateDoc(…, { ['marks.' + memberId]: deleteField(), updatedAt })` in `writeBatch` chunks of at most 450 writes.
  3. Delete the member last. If a run fails partway, it can be retried safely.
- **Delete category (REQ-015).**
  1. Query sessions with `ownerUid == uid AND categoryId == id`.
  2. Batch-delete them in chunks.
  3. Delete the category last.
- **Rename** changes only `name`. Session docs reference IDs, so history is kept (REQ-014).

**Retention.** Data is kept until the servant deletes it. There is no account deletion in v0.1. Backups: Spark has no managed backups, so `gcloud firestore export` is not available. Andrew can run a manual JSON export script later if needed (out of scope).

### 3.1 Required indexes (`firestore.indexes.json`)

Single-field queries (`ownerUid ==` on classes, members and categories, and `ownerUid == AND categoryId ==` for the category cascade) use automatic indexes. The dashboard range queries need two composite indexes:

```json
{
  "indexes": [
    { "collectionGroup": "sessions", "queryScope": "COLLECTION",
      "fields": [ { "fieldPath": "ownerUid", "order": "ASCENDING" },
                  { "fieldPath": "date", "order": "ASCENDING" } ] },
    { "collectionGroup": "sessions", "queryScope": "COLLECTION",
      "fields": [ { "fieldPath": "ownerUid", "order": "ASCENDING" },
                  { "fieldPath": "categoryId", "order": "ASCENDING" },
                  { "fieldPath": "date", "order": "ASCENDING" } ] }
  ],
  "fieldOverrides": []
}
```

### 3.2 `firestore.rules` (draft, to be finalised and tested in TASK-004)

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function signedIn() { return request.auth != null; }
    function isOwner(data) { return signedIn() && data.ownerUid == request.auth.uid; }
    function req() { return request.resource.data; }
    function ownsClass(classId) {
      return signedIn() &&
        get(/databases/$(database)/documents/classes/$(classId)).data.ownerUid == request.auth.uid;
    }
    function nameOk(max) { return req().name is string && req().name.size() >= 1 && req().name.size() <= max; }
    function newNamed(max) {           // create shape for class/member/category
      return req().keys().hasOnly(['name', 'ownerUid', 'createdAt'])
          && req().keys().hasAll(['name', 'ownerUid', 'createdAt'])
          && isOwner(req()) && nameOk(max) && req().createdAt == request.time;
    }
    function renameOnly(max) {
      return isOwner(resource.data)
          && req().diff(resource.data).affectedKeys().hasOnly(['name']) && nameOk(max);
    }
    function validDate(d) {            // YYYY-MM-DD, not in the future (+1 day tolerance for Cairo TZ)
      return d is string && d.matches('^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
          && timestamp.date(int(d[0:4]), int(d[5:7]), int(d[8:10])) <= request.time + duration.value(1, 'd');
    }
    function marksOk() {
      return req().marks is map && req().marks.size() <= 500
          && req().marks.values().hasOnly([true, false]);
    }

    match /classes/{classId} {
      allow read:   if isOwner(resource.data);
      allow create: if newNamed(60);
      allow update, delete: if false;                     // out of scope v0.1

      match /members/{memberId} {
        allow read:   if isOwner(resource.data);
        allow create: if newNamed(80) && ownsClass(classId);
        allow update: if renameOnly(80);
        allow delete: if isOwner(resource.data);
      }

      match /categories/{categoryId} {
        allow read:   if isOwner(resource.data);
        allow create: if newNamed(40) && ownsClass(classId);
        allow update: if renameOnly(40);
        allow delete: if isOwner(resource.data);
      }

      match /sessions/{sessionId} {
        // getDoc on a not-yet-saved session must return "not exists", not "denied"
        allow read: if (resource == null && ownsClass(classId))
                    || (resource != null && isOwner(resource.data));
        allow create: if isOwner(req()) && ownsClass(classId)
          && req().keys().hasOnly(['ownerUid', 'categoryId', 'date', 'marks', 'updatedAt'])
          && req().keys().hasAll(['ownerUid', 'categoryId', 'date', 'marks', 'updatedAt'])
          && sessionId == req().categoryId + '_' + req().date
          && exists(/databases/$(database)/documents/classes/$(classId)/categories/$(req().categoryId))
          && validDate(req().date) && marksOk() && req().updatedAt == request.time;
        allow update: if isOwner(resource.data) && isOwner(req())
          && req().diff(resource.data).affectedKeys().hasOnly(['marks', 'updatedAt'])
          && marksOk() && req().updatedAt == request.time;
        allow delete: if isOwner(resource.data);
      }
    }
    // Everything else: denied by default.
  }
}
```
Notes:
- `ownerUid` and the parent class are checked on create. `ownerUid` is immutable because update rules only allow `name`, or `marks` + `updatedAt`.
- The `int(d[0:4])` date check must be confirmed in the emulator. If it fails, fall back to the regex-only check and keep the client-side future-date block (low risk: it is the servant's own data).
- Storage is not used, so there are no Storage rules. Leave Storage disabled.

## 4. Dashboard aggregation (REQ-022…026)
All work happens on the client. There is one query per filter change:

```ts
let q = query(collection(db, 'classes', classId, 'sessions'),
  where('ownerUid', '==', uid), where('date', '>=', from), where('date', '<=', to));
if (categoryId !== 'all') q = query(q, where('categoryId', '==', categoryId));
```
- `from` and `to` are `YYYY-MM-DD` strings, so a lexicographic compare is a correct date compare. The default is the first day of the current month (Cairo) to today. If `from > to`, show an error and do not query (US-012).
- The pure function `aggregate(members, sessions)` in `lib/dashboard.ts` (unit-tested) works like this:
  - Start one row per current member: `{ present: 0, absent: 0 }`.
  - For each session and each `[memberId, present]` in `marks`, increment the matching row. Ignore IDs that are not current members (defensive).
  - `pct = present + absent === 0 ? '–' : Math.round(present / (present + absent) * 100)` (BR-06).
  - `sessionCount = sessions.length` (REQ-025). If it is 0, show the empty state and disable Export PDF (REQ-026).
  - Sort rows by name with the locale Collator.
- Size check: 1 year × 10 categories × weekly ≈ 520 docs × 100 marks is a few hundred KB. That fits NFR-004 (under 3 s) and the Spark read quota (50k reads/day).
- **Print (REQ-027/028).** "Export PDF" calls `window.print()`. Tailwind `print:` variants plus `globals.css @media print` do the following:
  - Hide nav and buttons (`print:hidden`).
  - Show a print-only header (`hidden print:block`) with the app name, class, category, date range and print date.
  - Set `thead { display: table-header-group }` so the header repeats on each page, and `tr { break-inside: avoid }`.
  - Remove the table's scroll container in print.
  - Direction comes from `<html dir>`.

## 5. Folder structure

```
5edma/
├─ .env.example                 # placeholders only; real values in .env.local (git-ignored) and Vercel
├─ .github/workflows/ci.yml     # lint → typecheck → unit tests → rules tests (emulator) → next build
├─ firebase.json  .firebaserc   # firestore rules/indexes + emulators (auth:9099, firestore:8080)
├─ firestore.rules  firestore.indexes.json
├─ next.config.ts               # next-intl plugin + security headers
├─ messages/ ar.json  en.json
├─ src/
│  ├─ app/
│  │  ├─ layout.tsx             # <html lang dir>, fonts (next/font, self-hosted), NextIntlClientProvider, AuthProvider
│  │  ├─ globals.css            # Tailwind + @media print
│  │  ├─ page.tsx               # → /classes
│  │  ├─ (auth)/login/page.tsx  (auth)/signup/page.tsx
│  │  └─ (app)/layout.tsx       # AuthGuard + top bar (language switch, logout)
│  │     ├─ classes/page.tsx
│  │     └─ class/ page.tsx (class hub, `?c=<id>`) · members/ · categories/ · attendance/ · dashboard/
│  ├─ components/               # Button, TextField, ConfirmDialog, Toast, LanguageSwitch, EmptyState, PageHeader
│  ├─ i18n/ request.ts  actions.ts   # cookie-based locale, setLocale server action
│  └─ lib/
│     ├─ firebase.ts            # init app/auth/db from NEXT_PUBLIC_*; emulator connect when flag set
│     ├─ auth-context.tsx
│     ├─ data/ classes.ts members.ts categories.ts sessions.ts   # repository functions, typed
│     ├─ dashboard.ts  dates.ts  validation.ts  errors.ts
└─ tests/ rules/firestore.rules.test.ts   unit/dashboard.test.ts  unit/dates.test.ts
```
Packages: `next`, `react`, `typescript`, `tailwindcss`, `next-intl`, `firebase`. Dev: `eslint`, `prettier`, `vitest`, `@firebase/rules-unit-testing`, `firebase-tools`. Nothing else (no state library, no UI kit, no form library).

## 6. Environments and env vars

| Env | Firebase project (Spark) | Where |
|-----|--------------------------|-------|
| local | emulators, or `5edma-dev` | `.env.local` |
| preview | `5edma-dev` | Vercel "Preview" env vars |
| production | `5edma-prod` | Vercel "Production" env vars |

`.env.example`:
```
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
# local only: "true" to use the Auth/Firestore emulators
NEXT_PUBLIC_USE_FIREBASE_EMULATORS=
```
- The Firebase web config is public by design. Protection comes from the rules and the API-key restrictions below. Still, real values are never committed: `.env*` is git-ignored except `.env.example`. **There are no server secrets in this app.**
- Firestore location is set once when the project is created. Andrew chooses it (open decision; the solution outline suggests `europe-west1` or `me-central1/2`). Use the same region for dev and prod.
- Branches: `main` is protected, with `feat/TASK-###-slug` branches and conventional commits. Vercel deploys a Preview for each PR and Production from `main`, after Andrew's approval gate.

## 7. Security (ASVS L2, applicable controls)
- **Access control (V4).** Rules allow only owner reads and writes, with default deny. They are verified by emulator tests in CI (TASK-004).
- **Authentication (V2).**
  - Firebase Auth email/password. The client enforces a minimum of 8 characters (Firebase's own minimum is 6). If the console offers a password policy, set it to min 8.
  - Enable **email enumeration protection**. Firebase still reports "email already in use" on sign-up, as REQ-005/US-001 require.
  - Firebase Auth applies its own brute-force throttling.
- **Session (V3).** Firebase ID tokens (1 h) and the refresh token sit in localStorage via `browserLocalPersistence`. Logout calls `signOut()` after wiping the Firestore cache (CR-004; it was memory-only before, now IndexedDB, wiped on logout and on uid change).
- **Config (V14).** Security headers in `next.config.ts` → `headers()` for `/:path*`:
  - `Content-Security-Policy`:
    - `default-src 'self'`
    - `script-src 'self' 'unsafe-inline'` (+ `'unsafe-eval'` in dev only)
    - `style-src 'self' 'unsafe-inline'`
    - `img-src 'self' data:`
    - `font-src 'self'`
    - `connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com` (+ emulator hosts in dev)
    - `frame-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'`
  - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
  - `X-Frame-Options: DENY`
  - Accepted risk: `'unsafe-inline'` scripts, because Next.js inline bootstrap scripts need a nonce middleware otherwise. React escapes output and the app has no `dangerouslySetInnerHTML`.
  - Turn off the Vercel preview toolbar, or add `vercel.live` to the preview CSP.
- **API key restriction (Google Cloud console).** Restrict each project's browser key to HTTP referrers (`https://<prod-domain>/*`, `https://<project>-*.vercel.app/*`, `http://localhost:3000/*`) and to the Identity Toolkit, Token Service and Cloud Firestore APIs.
- **Input validation (V5).** Trim and check lengths on the client (`lib/validation.ts`), with the same limits in the rules.
- **Dependencies (V14.2).** `npm audit --audit-level=high` runs in CI and must be clean before release.
- **PII.** Servant emails live in Firebase Auth. Member names live in Firestore. Nothing else is stored, and there is no analytics or third-party script.

## 8. Vercel deploy steps
1. **Firebase (per env):**
   1. Create the project (Spark) and choose the Firestore location.
   2. Enable Authentication → Email/Password, plus email enumeration protection.
   3. Create a Firestore database in production mode.
   4. Register a Web app and copy its config.
   5. Run `firebase deploy --only firestore:rules,firestore:indexes --project <id>` from a dev machine. This works on Spark.
2. **Vercel:**
   1. Add New Project → import the GitHub repo. The framework is auto-detected (Next.js). Keep the default build `next build` and Node 20+.
3. **Env vars:** In Project → Settings → Environment Variables, set the four `NEXT_PUBLIC_FIREBASE_*` values. Use prod values for **Production** and dev values for **Preview**. Do not set `NEXT_PUBLIC_USE_FIREBASE_EMULATORS`. Then redeploy, because `NEXT_PUBLIC_*` values are inlined at build time.
4. **Authorized domains:** In Firebase console → Authentication → Settings → Authorized domains, add `<project>.vercel.app` and any custom domain (prod project), plus the preview domain(s) (dev project).
5. **API key restriction:** Add the same domains as HTTP-referrer restrictions (section 7).
6. **Smoke test on the deployed URL:**
   1. Sign up and log in.
   2. Create a class, member and category.
   3. Save attendance and view the dashboard.
   4. Print.
   5. Check the headers at securityheaders.com.
   6. Confirm a second account cannot open the first account's class URL.

## 9. Offline & sync (CR-004, ADR-002)

- **Cache.** `persistentLocalCache` + `persistentMultipleTabManager` (IndexedDB probe first; memory fallback plus a notice). `navigator.storage.persist()` is requested after login. Replaces the memory-only cache.
- **Writes.** Applied locally at once and queued by the Firestore SDK (ordered, survives restart, batches stay atomic). The data layer never awaits a write for the UI; it hands the promise to `SyncTracker` (`src/lib/sync/`), which keeps a journal in `localStorage` (count N), moves rejected changes to a failed list (retry / discard) and calls `waitForPendingWrites()` to detect "all synced". New-document IDs are generated on the client.
- **Reads.** `readDocs` / `readDoc` helpers: cache source when offline, server with a 4 s fallback to the cache when online. A `warmUp()` job after login / on online launch (at most every 12 h per class) loads members, categories and the last 90 days of sessions.
- **Status.** `SyncProvider` + a pill in `AppHeader`: Online, Offline, N waiting, All synced, Sync error (details sheet). Text plus icon, ar/en.
- **Shell.** Class pages move to fixed URLs (`/class`, `/class/members`, `/class/categories`, `/class/attendance`, `/class/dashboard`, id in `?c=`), replacing `/classes/[classId]/…`. `sw.js` v2 precaches the eight real documents (`/` is a redirect, aliased to `/classes`; see ADR-002 Revision 2026-12-09) and their `/_next/static` files (HTML, then CSS for fonts) at install, in the per-build cache (`/sw.js?v=<build id>`), serves navigations network-first (3 s timeout) with a cache fallback, keeps static assets cache-first, and still never touches cross-origin or user data.
- **Auth.** Stored session works offline; sign-up and first login need a connection (REQ-044).
- **Data impact.** No schema, rules or index change. The dashboard ignores sessions whose category no longer exists. Last-write-wins per document (REQ-043).
- **Not changed.** Spark plan, no Functions, no new services or secrets.

Note: the Vercel Hobby plan is for non-commercial use. That fits Andrew's own church project (Q-00). Switch to Pro if it ever becomes commercial.
