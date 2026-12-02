# ADR-002 — Offline-first with automatic sync (CR-004)

- Status: **Proposed** (awaiting Andrew approval) · Date: 2026-12-02 · Author: architect
- Relates to: ADR-001 (stays valid: Vercel + Firebase Spark, no Functions, client SDK). Requirements: SRS v1.4 REQ-036…044, NFR-008 (US-016+ per user-stories.md).
- Supersedes: the "memory-only Firestore cache" decision (architecture §2, TASK-003) and the CR-003 statement "no private data cached", **for the Firestore cache only**. The service worker still never stores private data.

## Context
Andrew: "the app must run offline, then sync when the phone is online." After one online login the installed PWA must open offline, read synced data, take attendance, add/rename/delete members, add/rename categories, create classes, queue those changes, and sync them on reconnect, with a visible status. Sign-up and first login need a connection. Last-write-wins per document. Still Spark, no Functions, no new backend.

## Decision (summary)
1. **Use the Firestore SDK's own offline machinery.** `persistentLocalCache({ tabManager: persistentMultipleTabManager() })` replaces `memoryLocalCache()`. The SDK keeps a durable write queue and sends it in order on reconnect. We do not build our own outbox or sync engine.
2. **Never await a write for UI purposes.** Offline, write promises resolve only after the server acknowledges. The data layer applies the write locally (instant), tracks the promise in a small `SyncTracker`, and returns.
3. **Status UI** comes from a `SyncProvider`: browser online/offline events, a journal of unacknowledged logical changes (count N, in `localStorage`), `waitForPendingWrites()`, and a failed-changes list.
4. **App shell offline** = a hand-written service worker that caches navigation documents (network-first with a 3 s timeout, cache fallback) and the `/_next/static` files they reference. To make this deterministic, **class pages stop using a dynamic URL segment** (`/classes/[classId]/…` becomes `/class/…?c=<classId>`), so the set of URLs is fixed and all of them are cached at install.
5. **Logout wipes the device**: flush if possible, warn if not, `terminate()` + `clearIndexedDbPersistence()`, clear the journal, hard-reload to `/login`.
6. **A different uid logging in on the same device wipes the previous user's cache first.**

## 1. Firestore persistent cache

**Config.** In `src/lib/firebase.ts`:
```ts
initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
```
Fall back to `memoryLocalCache()` when a feature probe says IndexedDB is unusable (open and delete a throwaway DB; covers Firefox private mode and locked-down WebViews). In that case the UI shows the NFR-008 notice "Offline use is unavailable on this browser". Also call `navigator.storage.persist()` once after login and ignore the result.

**Multi-tab vs single tab.** NFR-008 accepts single tab, but we choose `persistentMultipleTabManager`. Reason: the installed PWA window and a normal browser tab share the same origin storage on Android and desktop. With the single-tab manager, the second one fails to get the lease and the app would silently behave differently in two places. Multi-tab costs no extra code; the only downside is that wiping on logout needs the other tabs closed (handled in section 5).

**Reads offline.**
- `getDocs`/`getDoc` (default source) while the SDK believes it is online try the server first. If the network is dead but the browser has not noticed ("lie-fi"), they wait up to about 10 s before falling back to the cache. When the SDK knows it is offline they answer from the cache at once.
- `getDocs` on a query the cache cannot answer returns an **empty result, not an error**. `getDoc` on a document not in the cache **throws `unavailable`**.
- A query is answered from any cached documents that match, regardless of which earlier query fetched them. So the cache serves the dashboard for date ranges not viewed before, but only for documents it already holds.
- Decision: a small `readDocs(query)` / `readDoc(ref)` helper in the data layer. If `navigator.onLine === false` or the sync state is offline, use `getDocsFromCache` / `getDocFromCache`; otherwise use `getDocs` with a 4 s race that falls back to the cache. A `getDoc` failure with `unavailable` offline is treated as "not saved on this device" and the page shows a notice.
- `onSnapshot` with `includeMetadataChanges: true` exposes `metadata.fromCache` and `hasPendingWrites`. We use one sentinel listener (the user's `classes` query) only to learn whether the SDK is connected (`fromCache && !hasPendingWrites` means offline or not yet synced). Pages keep using one-shot reads plus a refetch after local writes, as today; moving all pages to listeners is not needed.
- **Cache warm-up.** The cache only holds what was read while online. After login and on each online launch (at most once per 12 h per class), a `warmUp()` job reads, for each class: members, categories and the last 90 days of sessions (index `(ownerUid, date)` already exists), and stores `warmedAt` in `localStorage`. The status details show "Ready for offline" once this has finished. Cost: about 2k reads per class per warm-up, fine for the Spark 50k/day quota. Older ranges are available offline only if they were viewed online before.

## 2. Offline writes and the "pending" state
- `setDoc`, `addDoc`, `updateDoc`, `deleteDoc` and `batch.commit()` apply to the local cache **synchronously** and queue a mutation. Their promises resolve only when the backend acknowledges (or reject if it refuses). Offline this can be hours. Today `addMember` does `await addDoc(...)` and `saveSessions` races a 15 s timeout; both would hang or fail offline.
- New pattern for every write in `src/lib/data/*`:
  1. Build the ref with a client-generated id (`doc(collection(...))`; `addDoc` becomes `setDoc`).
  2. Start the write and **do not await it** for the UI. Return as soon as it is queued.
  3. Pass the promise to `syncTracker.track({ id, kind, label }, promise)`. The tracker adds the change to the journal, removes it when the promise resolves, and moves it to the failed list when it rejects.
- Remove `navigator.onLine === false => unavailable` and the 15 s `SAVE_TIMEOUT_MS` in `saveSessions`. Validation errors (bad name, bad id) still throw before anything is written.
- **Pending state.** Per document, `snapshot.metadata.hasPendingWrites` (only on listeners). For the app-level indicator we use the journal count N, because the SDK does not expose its queue length. `waitForPendingWrites()` is called after each tracked write and on reconnect; when it resolves, the journal is cleared and the state becomes "All changes synced" for 3 s. `onSnapshotsInSync` is used only to refresh visible data after an ack.
- **Journal.** `localStorage` key `5edma.journal`, entries `{ id, kind, label, at }` (`label` is a short localized description such as the member name). It survives a reload so the pill can show N after the app is reopened. After a reload we cannot tell which entries the SDK already sent; `waitForPendingWrites()` resolving clears them all (see the rejection gap below). Cleared on logout.
- One logical change = one journal entry: a multi-category attendance save is one batch (REQ-038), a member delete with cascade is one entry even though it is several batches.

## 3. Gotchas

| Topic | Behaviour | Decision |
|-------|-----------|----------|
| `serverTimestamp()` while pending | Local snapshots return `null` (or an estimate with `{ serverTimestamps: 'estimate' }`) for `createdAt` / `updatedAt` until the server sets them. | The app never displays or sorts by these fields (names are collator-sorted). Keep it that way; if a screen ever reads them, pass `serverTimestamps: 'estimate'`. |
| Rules run at sync time, not at save time | `createdAt == request.time` / `updatedAt == request.time` hold because the server time is substituted. The future-date check (`date <= request.time + 3 h`) cannot fail for a past date. It can fail if the **device clock is set days ahead**: the Cairo date computed on the phone is then in the future. | Accept; surfaces as a failed change (below). `todayCairo()` stays device-based. The class `ownsClass()` / `exists(category)` rule checks pass because the queue is ordered (a class or category created offline is applied before the session that references it). |
| `ownerUid` checks | Set from `auth.currentUser.uid` at write time and checked against the auth token at sync time. If the same device later syncs under another uid, the SDK keeps mutation queues per uid, so writes go out only for the user who made them. | No change to rules. Section 6 wipes the cache when the uid changes. |
| `writeBatch` atomicity | Atomic locally and at the server (all or nothing), also after queuing. A rejected batch drops entirely, and the local view rolls back. | Keep multi-category attendance as one batch (REQ-038). |
| Cascade deletes offline | The cascade reads sessions to find affected docs. Offline it only sees **cached** sessions (warm-up covers the last 90 days). Older sessions keep orphan marks or an orphan session of a deleted category. The member cascade is several batches (not atomic across batches), applied in order. | Accepted. `aggregate()` already ignores unknown member ids. **Fix required:** the dashboard must also ignore sessions whose `categoryId` is not in the current category list (today, with nothing selected, orphan sessions would be counted in "All categories" and in the session count). |
| Rejected write (e.g. `permission-denied`) after reconnect | The server rejects the mutation; the SDK discards it, rolls back the local view and **rejects the original promise**, but only if the page that issued it is still alive. After a reload the promise no longer exists, the write is dropped, and the SDK only logs to the console. | In-session: the tracker catches it, shows "Sync error" and lists the change with a localized reason and Retry / Discard (REQ-042). **Gap:** a rejection that happens after an app restart cannot be reported by the SDK. Mitigation: on restart the journal entry is cleared by `waitForPendingWrites()`; to detect a dropped write we would need to compare with the server (`getDocFromServer`). Not planned for v0.1. Likelihood is very low: single-owner data, owner-only rules, validated input, no class delete. Needs Andrew's acceptance (decision D3). |
| Uniqueness checks offline | Category name uniqueness is a client check against the loaded list (BR-03; rules cannot enforce it). Offline it uses the cached list. Two devices that add the same name offline both succeed. | Accepted: duplicates appear after sync and the servant renames or deletes one. No server repair. |
| Last-write-wins | Whole-document `set` for sessions: the last sync overwrites marks. Member rename and category rename touch only `name`. Attendance offline for a session that exists on the server but is not cached would show "not saved yet" and overwrite it on sync. | Accepted (REQ-043). Warm-up of the last 90 days makes this rare; the existing overwrite notice only works for cached sessions. |
| Dashboard / print offline | Works from the cache. Empty cache for a range shows the empty state, which can be misleading. | Banner "Showing data saved on this device" when offline. |

## 4. App shell offline (Next 16 App Router)

Facts about this app: the root layout reads the `NEXT_LOCALE` cookie (next-intl), so every page is rendered per request (dynamic); the HTML and RSC payloads contain no user data (all user data is fetched client-side from Firestore); route guards are client-side; there is no Server Action on a data path (only `setLocale`).

| Option | Works offline for | Fails for | Verdict |
|--------|------------------|-----------|---------|
| A. SW caches navigations + RSC payloads, stale-while-revalidate, runtime only | Pages already visited | Unvisited URLs and routes whose JS chunks were never loaded; **a class created offline** (new id, no cached page); RSC cache keys depend on Next-internal headers/`_rsc` hashes (fragile across Next versions); stale HTML after a deploy points at old action ids and chunks | Reject as sole approach |
| B. Build-time precache (e.g. Serwist) | All static files | Still has the dynamic `/classes/[id]` URL problem; adds a build plugin that must support Turbopack; more moving parts | Fallback if the spike fails |
| C. Client-only shell (static export + SPA fallback) | Everything | Loses cookie-based next-intl and the `setLocale` action; large rewrite | Reject |
| **D (recommended).** Fixed URLs + SW document cache, precached at install | All routes, including classes created offline | See failure modes | **Chosen** |

**Option D in detail.**
1. **Fixed URL set.** Move `src/app/(app)/classes/[classId]/{page,members,categories,attendance,dashboard}` to `src/app/(app)/class/{page,members,categories,attendance,dashboard}` and read the id with `useSearchParams().get("c")` inside `<Suspense>`. Resulting URLs: `/`, `/login`, `/signup`, `/classes`, `/class`, `/class/members`, `/class/categories`, `/class/attendance`, `/class/dashboard`. Nine documents cover the whole app, and a class created offline works immediately. The app is not released yet, so no old URLs need redirects. Update links, tests and TC references.
2. **Service worker (`public/sw.js`, v2).**
   - **Install:** fetch the nine documents and store them (key = pathname, search ignored). Scan each HTML text for `/_next/static/...` and `static/(chunks|css|media)/...` references and fetch those into the existing static cache, so route chunks never visited are still available. The scan is a short regex; **validate it in the spike** (TASK-014). If it misses chunks, fall back to option B.
   - **Navigations:** network-first with a 3 s timeout; on success (status 200, not redirected, same origin) refresh the cached copy; on failure or timeout serve the cached document by pathname; if none, `/offline.html`. Network-first (rather than stale-while-revalidate) keeps the online experience on the newest deploy and limits deploy skew.
   - **Soft navigations:** an RSC fetch that fails offline makes Next fall back to a hard navigation, which the SW then answers from the document cache. This costs a page reload but avoids caching RSC payloads. **Verify on a device.**
   - **Static assets:** keep cache-first for `/_next/static/*`. Cache name carries the build id (`5edma-static-<buildId>`), the old caches are deleted on activate.
   - Firebase and other cross-origin traffic is still never intercepted.
3. **Auth redirects:** guards are client-side, so the cached HTML is identical for signed-in and signed-out users and holds no user data. The SW must not store redirected or non-200 responses.
4. **Failure modes and handling.**
   - *Unvisited class URL offline:* no longer exists; `/class?c=<unknown id>` renders the existing "Class not found" state.
   - *Locale cookie variance:* cached HTML has `lang`, `dir` and messages for the locale in effect when it was cached. The language switch calls a Server Action, which cannot work offline. Decision: disable the language switch while offline (tooltip text) and, after a successful online switch, the page sends `postMessage('refresh-shell')` so the SW re-fetches and replaces the nine documents.
   - *Deploy skew / updates:* the SW file is `no-cache` (already). A new SW installs, precaches the new documents and chunks, and then `skipWaiting` + `clients.claim()`. If a user is offline during a deploy they stay on the old, internally consistent set (old HTML + old chunks, both cached). On the next online launch they update. A tab that was open during the switch may request a chunk from the old build that is now deleted; the existing static cache fallback (try the cache, then network) covers it, and a single reload fixes any mismatch.
   - *First launch is offline:* impossible by definition (first login needs a connection, REQ-044).
   - *Storage cleared by the browser:* the app falls back to `/offline.html` and the data is gone with it; see section 7.
   - CSP (TASK-013) must include `worker-src 'self'` and `manifest-src 'self'`. Nothing else changes: Firestore uses `firestore.googleapis.com` as before.

## 5. Auth offline
- `initializeAuth(..., browserLocalPersistence)` keeps the user in `localStorage`. On start `onAuthStateChanged` fires with the stored user **without a network call**, so `AuthGuard` lets the servant in offline (REQ-004 as updated). `signIn`/`signUp` offline fail with `auth/network-request-failed`; map this to the REQ-044 "Connection needed" message in `errors.ts`.
- The ID token lasts 1 h and is refreshed lazily when Firestore needs it. Offline, Firestore keeps working from the cache with an expired token; on reconnect the SDK refreshes the token first and then sends the queue.
- If the refresh token is no longer valid (password changed elsewhere, account disabled or deleted), the Auth SDK signs the user out on reconnect. `AuthGuard` then redirects to `/login`. The Firestore cache and the queued writes **are not wiped** by this: the queue is stored per uid. The login page shows "Your session ended. Sign in again to sync your changes" when the journal is not empty. Signing in as the same uid resumes the queue; signing in as a different uid wipes it after a confirm (section 6).
- A clock far off the real time can break token validation; nothing to do beyond the failed-change surface.

## 6. Logout and shared devices
- **Logout sequence** (`src/lib/auth.ts`):
  1. If online and the journal is not empty: `waitForPendingWrites()` with a 5 s timeout.
  2. If N > 0 remain (offline or still waiting or failed): confirm dialog "N changes have not been synced and will be lost" with Cancel (stay) and Log out anyway (REQ-041).
  3. Set `localStorage['5edma.wipe'] = '1'`, `terminate(db)`, `clearIndexedDbPersistence(db)`, `signOut(auth)`, clear the journal and `warmedAt`, remove the flag, then `location.replace('/login')` (a full reload gives a fresh SDK instance; a terminated instance cannot be reused).
  4. If `clearIndexedDbPersistence` rejects (typically `failed-precondition` because another tab holds the database), leave the flag set. At startup, before `initializeFirestore`, `getFirebase()` sees the flag and clears first. This needs an async "storage ready" gate in `AuthProvider` before the first Firestore call.
- **Different uid on the same device:** at login success, if `localStorage['5edma.lastUid']` differs from the new uid, run the wipe first (warn if the journal is not empty), then store the new uid.
- **Security/privacy note.** This ADR supersedes "no private data cached" for the Firestore cache: member names (and attendance) are now stored unencrypted in the device's IndexedDB for the origin, readable by anyone with access to the unlocked browser profile or by an XSS on the origin. Controls: owner-only rules unchanged; wipe on logout and on uid change; strict CSP and no third-party scripts (TASK-013); the service worker still never stores private data (it holds only public static files and HTML shells). The data is member first names of a church class, low sensitivity; do not add more personal fields without revisiting this. Document in the privacy text, and tell servants not to stay logged in on shared phones.

## 7. Platform risks
| Platform | Risk | Mitigation |
|----------|------|------------|
| iOS Safari, **not installed** | Safari's ITP deletes script-writable storage (IndexedDB, localStorage, SW caches) after 7 days without use. **Unsynced offline changes can be lost.** | Detect iOS Safari not in standalone mode and show an "Add to Home Screen" nudge; list it as a known limit. The 7-day cap does not apply to installed Home Screen apps. |
| iOS installed PWA (16.4+) | Own storage container (not shared with Safari, so the user must log in again after installing); quota is generous; background sync does not exist, so sync runs only while the app is open. | Document; the status pill makes this visible; sync on `online`, on focus and on `visibilitychange`. |
| Android Chrome / Samsung Internet | Origin storage can be evicted under disk pressure unless persistent; installed PWAs are normally granted persistence. | Call `navigator.storage.persist()`; recommend installing. |
| Desktop Chrome / Edge | Fine. Multi-tab works. | – |
| Firefox | Persistence unavailable in private windows. Firefox desktop has no PWA install. | Probe and the NFR-008 notice. |
| Quota | One year, 100 members, 10 categories is a few MB. | No action; the probe handles write errors. |
| Browser support | Firestore persistent cache needs IndexedDB. The SW needs HTTPS (Vercel) or localhost. | Probe + notice. |
| No Background Sync API on iOS | Changes sync only when the app is open and online. | Stated in the help text: "open the app to finish syncing". |

## 8. Testing
- **Automated (CI, Firestore emulator):**
  - Unit (vitest): `SyncTracker` (journal, count, failure move, clear), `readDocs` source selection, the dashboard orphan-category filter, SW helper functions in `src/lib/pwa.ts` (URL set, chunk-scan regex on fixture HTML), the logout decision function.
  - Integration against the emulator using `disableNetwork(db)` / `enableNetwork(db)` to simulate offline with a **memory cache** (IndexedDB is not available in Node): writes resolve only after `enableNetwork`, `waitForPendingWrites`, batch atomicity, a rejected write (use an invalid doc so the rules reject it) rejects the tracked promise and moves to the failed list, queue order (category then session).
  - Rules tests: add a case that a session create with `date` = today passes when sent much later (server `request.time`), and that a date more than 3 h ahead is rejected.
  - Optional E2E (Playwright, dev dependency only): production build against the emulators, `context.setOffline(true)`, reload offline, create/attendance/member flows, back online, check Firestore. It runs the real SW and IndexedDB in Chromium. Worth it for the shell logic.
- **Manual device pass** (cannot be automated): Android Chrome installed PWA; iOS Safari installed and non-installed; desktop Chrome/Edge. Scripts: airplane-mode launch from the icon, offline attendance and member/category/class changes, reconnect sync with the app open and after reopen, kill the app with pending changes, logout with pending changes (warning), second user login on the same device, expired session, deploy a new version and update, language switch offline, Arabic RTL status pill.
- All data-layer and page code written so far was **never executed** (no shell in the dev sessions). The offline work stacks on that; the first task of CR-004 must therefore also confirm the build passes.

## Consequences
- Positive: no new service and no sync engine; reuses the SDK's queue, ordering, atomic batches and last-write-wins; small amount of new code (tracker, helpers, SW, UI).
- Negative / accepted: rejected changes after an app restart cannot be reported (D3); cache holds names unencrypted; offline cascades see only cached sessions; iOS non-installed storage can be evicted; the class URL scheme changes (D2); more Firestore reads from warm-up.
- Revisit when: sharing between servants arrives (then conflicts and rules matter), or more personal data is stored (then think about encryption or shorter retention).

## Alternatives considered
- Custom outbox in IndexedDB with our own optimistic UI: more code and bugs, and it duplicates what the SDK does. Rejected.
- Workbox / Serwist / next-pwa: more dependencies; the SW here is small. Kept only as the fallback if the chunk-scan spike fails.
- Single-tab manager: simpler, but fragile when a browser tab and the PWA coexist. Rejected.
- Stale-while-revalidate for documents: weaker against deploy skew than network-first with a timeout. Rejected.
