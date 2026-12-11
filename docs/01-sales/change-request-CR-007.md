# CR-007: Class sharing (join code + QR for a second servant)

Internal document (English). Status: **draft impact analysis, 2026-12-11, awaiting Andrew's answers to section 9**. Nothing sent to anyone.
Author: account-manager. Next in flow: requirements-analyst (SRS v1.7), then architect (ADR-003, rules, tasks).
Inputs: `docs/project-state.md` (approvals row CR-007), `docs/02-requirements/srs.md` v1.6, `docs/04-architecture/architecture.md`, `docs/decisions/ADR-002-offline-first.md`, `docs/04-architecture/tasks.md` (plan v1.2).

## 1. Scope summary

Approved by Andrew in chat on 2026-12-11 (3 decisions, see the CR-007 approvals row):

| # | Decision | Detail |
|---|----------|--------|
| 1 | Roles | A second servant (**member** of the class) sees the SAME class: members, categories, sessions, dashboard. They can take attendance and add/rename/delete members and categories. They cannot delete the class (class delete/rename do not exist in v0.1, so the rule is for the future). Andrew's account stays the **owner**. |
| 2 | Joining | Owner generates a short code. A QR encodes a join link carrying the code. The code is valid 48 h, single use, and the owner can revoke it. The joiner types the code or opens the link while ONLINE. |
| 3 | Servants list | Owner sees who has joined and can remove anyone. |
| - | Offline | After joining, the class works offline like any other class (ADR-002 applies unchanged). |

**In scope**
- Owner: "Share class" (generate code, show code + QR, copy link, see time left, revoke), servants list, remove servant.
- Joiner: "Join a class" entry on My classes (type code), `/join` page for the QR link, return-to-join after login or sign-up.
- Shared classes appear in the joiner's My classes list and open like their own.
- Firestore rules, data model, tests, ar/en strings, SRS/architecture/test-case updates.

**Out of scope (explicit)**
- In-app QR scanner (the phone camera opens the link; deferred per Andrew).
- Read-only or other roles, ownership transfer, multiple owners.
- Class delete/rename (still out of scope per SRS).
- Notifications (no push or email when someone joins).
- Join-requests/approval flow and a class directory (Q-01 old option).
- Offline join, offline code generation, offline revoke, offline remove (all need a connection, see 3.4).
- Attendance audit trail UI ("who marked"): see optional item in section 5.
- Any new backend: still Spark, no Cloud Functions (ADR-001).

**Note on history.** This reverses the 2026-11-30 decision to drop BA-01 (join code). It was explicitly re-requested, so no conflict; the SRS "Out of scope" line must be updated.

## 2. Impact on schedule and effort

| Item | Value |
|------|-------|
| Andrew's estimate | about 10-14 h, +2-3 working days on v0.2 |
| Bottom-up check (section 2.1) | **13.5 h build + test** (upper end of the range), plus about 2 h of documents (SRS v1.7, ADR-003, tasks) done by requirements-analyst / architect |
| Contingency 15% | about 2 h |
| Optional +2 h | per-member attendance merge (open question 1) |
| Price | n/a, own project. If ever re-used as a quote: hours x {{RATE}} = {{RATE}} |

### 2.1 Bottom-up estimate (hours)

| Work | h |
|------|---|
| Rules rewrite (class membership on every subcollection, `invites`, join and removal paths) + emulator tests incl. the access-call limit | 3.0 |
| Data layer: code generation, redeem transaction, servants list, remove/leave, classes list (owned + joined), queries no longer filtered by the caller's uid, warm-up and sentinel cover joined classes | 3.0 |
| UI: Share dialog (code, QR, copy, countdown, revoke), servants list + remove confirm, Join entry + `/join` page, login/sign-up return-to, join-screen privacy line, role hint | 3.5 |
| Shell: `/join` document added to the service worker list (8 to 9), QR library, CSP check, ar/en keys | 1.0 |
| Removed-while-away handling (detect denied class, hide, purge cache, failed-change wording) | 1.0 |
| Unit tests + device pass for share/join/remove | 2.0 |
| **Total** | **13.5** |

### 2.2 Dates (today is Fri 2026-12-11; plan is Mon-Sat, Sundays off)

- v0.2 target: **Wed 2026-12-16** (Thu 17 with contingency). Important: TASK-014, 015, 016, 018, 020 are written but **unverified** (no shell), so v0.2 can still slip. CR-007 slides with it.
- CR-007 code starts after the v0.2 device pass (TASK-023) is green. Then +2-3 working days:
  - **Target: Sat 2026-12-19** (v0.2 on Wed 16).
  - **Worst case: Mon 2026-12-21** (v0.2 on Thu 17, or one rework day).
- Release as **v0.3**, a separate deploy and smoke test (about 1.5 h, not in the 13.5 h). Production deploy still needs Andrew's "yes".
- v0.2 itself does not move: nothing in CR-007 enters the v0.2 branch.

## 3. Impact on requirements, architecture, tests and security

### 3.1 Requirements (requirements-analyst, SRS v1.7)

New, next free IDs start at REQ-047 (names indicative):
- Generate code (48 h, single use, one active code per class; a new code revokes the old one); QR + join link; revoke.
- Join by code or link (online only), idempotent if already a member, not allowed for the owner's own code.
- Shared permissions: member can read class data, take attendance, add/rename/delete members and categories; cannot change class name/owner/membership or delete the class.
- Servants list (owner), remove servant (owner, online), leave class (member). Leave is my assumption, 0.5 h, see section 8.
- Removed servant loses access on next contact with the server; unsynced changes of a removed servant fail and appear in the failed list.
- Connection required for generate, revoke, join, remove, leave (localised "Connection needed", as REQ-044).
- Shared class works offline after join (reuses REQ-036 to REQ-043, no new rule).

Changed existing items:
- SRS section 1 out-of-scope line ("class sharing / join code (BA-01, dropped)"): remove.
- Section 2 roles table: split "Servant" into **Class owner** and **Class member** columns.
- REQ-006/007 (list shows owned **and joined** classes), REQ-008 and BR-02 (access = owner or member, not creator only), NFR-001 (data now cached on more devices), BR-12 (two real writers, see 3.6).
- User stories: new US for share, join, manage servants. Glossary: join code, member of class vs class member (the word "member" already means the served child, so use **"servant with access"** / "co-servant" in UI and docs; Arabic term to be fixed in `glossary.md`).
- Traceability and TCs: about 18-22 new TCs (TC-114 onwards), most automated in rules tests. Existing isolation TCs (TC-016/017/018/063/091/092) still hold for a non-member and must be re-run.

### 3.2 Architecture and data model (architect, ADR-003)

Today every document carries the creator's `ownerUid`, every query filters `ownerUid == auth.uid`, and rules compare with `request.auth.uid`. That cannot work for a second servant. Recommended approach (architect to confirm, all client-side, no Functions):

- **Class doc** gets an optional `memberUids` array (joined servants, not the owner, capped at about 20). Missing field = owner only, so **no migration of existing classes**.
- **Subdocs keep `ownerUid` = the class owner's uid** (immutable). On create by a joined servant the rule checks `ownerUid == class.ownerUid`, not `auth.uid`. Read/write rules switch from `isOwner(resource.data)` to `canAccess(classId)`: owner or `auth.uid in class.memberUids`, using one cached `get()` on the class.
- **Queries** drop the `where('ownerUid','==',uid)` filter (rules are not filters, and a `get()`-based rule is evaluated per query, not per document). The existing composite indexes stay valid; verify in the emulator. My classes = two queries: `ownerUid == uid` and `memberUids array-contains uid`.
- **Invites**: top-level `invites/{code}` with `classId, ownerUid, className, createdAt, expiresAt, usedBy, usedAt, revoked`. Doc id = the code. `get` by any signed-in user (no list); `list` only for the owner's own invites. `expiresAt` must equal `request.time + 48 h` on create (server time, not the phone clock).
- **Join (single use)**: one transaction (not a queued batch, so it cannot run later offline) that sets `usedBy` on the invite and adds the uid to `class.memberUids`. Rules bind the two with `getAfter()`: invite unused, not revoked, not expired, same classId. Two people redeeming at once: one transaction loses.
- **Servants list**: subcollection `classes/{id}/servants/{uid}` with `joinedAt` and `email` (rule checks it equals `request.auth.token.email`), because the client cannot read other users' emails from Auth. Owner reads it; owner removes a servant by deleting that doc and removing the uid from `memberUids`.
- **Existing rules that change**: class `allow update, delete: if false` becomes a narrow set of updates (join, owner removal, member leave; nothing else, `name`/`ownerUid`/`createdAt` immutable, delete still denied for everyone).
- **Rules access-call limit.** Batched writes allow 20 access calls. A multi-category attendance batch already does `exists(category)` per session (up to 10 categories); adding the class `get()` (cached once per request) lands near 11-12. Must be tested with 10 categories, otherwise attendance save breaks.
- **App shell**: `/join` becomes the 9th precached document (`src/lib/pwa.ts` URL list and its tests, `public/sw.js`, which TASK-020 owns). Return-to after login must accept only a same-origin `/join` path (no open redirect).
- **Warm-up and sync**: `warmUp()` and the sentinel listener must include joined classes. Class list reads while offline use the cache of both queries.
- **Join link format**: recommend `/join#c=<code>` (fragment): the code does not reach Vercel logs or the server. The architect decides.
- **QR**: client-side generation with a small library (new dependency, must pass `npm audit`; BUG-012 is still open) or a minimal in-repo encoder. Dependency choice is the architect's call.

### 3.3 Tests

- **Rules tests (core of the CR):** matrix owner / member / outsider / removed servant x class, members, categories, sessions, servants, invites x read, create, update, delete. Invite lifecycle: expired, used, revoked, wrong class, replay by another uid, create by non-owner, tampered `expiresAt`, `list` denied, double redeem race, owner redeeming own code, member cap. Join cannot add anyone but self; member cannot touch `ownerUid`/`name`/other members' uids. All 94 existing rules tests must be re-based (many assert `ownerUid == auth.uid` on subdocs) and stay green.
- **Unit:** code alphabet and normalisation (no 0/O/1/I, case-insensitive, trim), expiry display, join-link parse and safe return-to, servants view-model, class list merge and sort.
- **Emulator integration:** join, then offline write by the joiner, reconnect, sync; removal, then the removed servant's queued write is rejected and lands in the failed list.
- **Manual/device:** QR from a second phone camera, link opening in browser vs installed PWA, login-then-join round trip, iPhone installed PWA (separate storage: the servant logs in again there, then can type the code), removed servant while offline, two phones taking attendance for the same date.
- v0.2 test debt (TCs still Blocked, unverified code) is a precondition, not part of this estimate.

### 3.4 Offline behaviour (ADR-002 consequences)

- **Joined class cache.** After join the app reads the class online, and warm-up runs for it. The joined class is "ready for offline" only after that warm-up (status details already show this). Before it, offline shows "not saved on this device", the existing ADR-002 behaviour.
- **Online-only actions.** Generate, revoke, join, remove and leave need a connection and show "Connection needed". Reason: a queued "remove servant" or "revoke" would look done on the owner's phone while the person still has access, which is false assurance on children's data. This is a deliberate exception to offline-first, limited to membership actions. Attendance and class data stay offline-capable.
- **Member removal while the removed servant is offline.** The server cannot reach their device. They keep the cached copy and can keep working locally until they reconnect. On reconnect: reads of the class return `permission-denied`, queued writes are rejected and listed as failed ("You no longer have access to this class", Discard only). Residual risk: data stays on that phone until it reconnects. Mitigation planned (1 h in the estimate): on the first `permission-denied` for a known class, hide it and, when no unsynced changes remain, run the existing wipe (`terminate` + `clearIndexedDbPersistence` + reload; warm-up refills the other classes). It cannot be forced remotely.
- **Owner removes while the owner is offline:** blocked (above).
- **Storage load.** More devices hold the same class cache; same unencrypted-IndexedDB caveat as ADR-002 section 6, now for data owned by someone else. The logout and uid-change wipes already cover it.
- **Spark quota.** Warm-up is about 2k reads per class per device per 12 h and Spark allows 50k reads/day per project. With several servants on several classes this multiplies: for example 10 devices x 2 classes x 2 warm-ups x 2k = 80k/day, over quota. Rules `get()` calls also count as reads. Needs a watch item and a lever (shorter window than 90 days, longer interval than 12 h, or Blaze). Not a blocker for a handful of servants.

### 3.5 Security and privacy (minors' data, PDPL)

- The class lists names of children plus a religious-service context: sensitive under Egypt PDPL 151/2020 (see BA and the open decision on hosting/consent). Sharing means more people see it. Andrew dropped the consent/privacy notice (BA-02) on 2026-11-30; this CR is the first feature that discloses the data to a person other than its creator, so I recommend revisiting a minimal notice (open question 2). I cannot give legal advice; **Andrew should have a lawyer or the church leadership confirm** who may hold member data and whether guardians must be informed.
- **Single gate = the code.** Sign-up is open to anyone, so a leaked code lets an outsider in. Controls: 48 h, single use, revoke, one active code per class, owner sees and removes every servant. A code of 8 characters from a 31-character alphabet is about 40 bits, so guessing is impractical, but Firestore has no rate limiting here (App Check is out of scope). Residual risk accepted: signed-in users can spam invite `get`s (cost: reads, not a data leak).
- **Disclosure through the invite:** the code holder sees class name only, never members. Fragment link keeps the code out of server logs. Do not log codes anywhere.
- **Least privilege:** member cannot change membership, class name or `ownerUid`; cannot delete the class; owner cannot be removed; removal is immediate on the server.
- **Servants' own data:** the owner sees each servant's email (from Auth, written at join and checked by rules). Servants should be told.
- **Accountability gap:** with two writers there is no record of who changed attendance (`updatedBy` not stored). Optional, see section 5.
- **Owner permanence:** no ownership transfer; if the owner's account is lost the class is orphaned for everyone. State it in the release notes.
- Baseline unchanged: ASVS L2 access control (V4) re-verified by the rules matrix; MASVS not applicable (web). `npm audit` must stay clean for any new dependency.

### 3.6 Last-write-wins with two writers

ADR-002 and BR-12 accepted last-write-wins because one person edited. Now two servants may take the same class on the same date. Attendance is saved as a whole `marks` map per category per date (CR-005), so servant B's sync overwrites **all** of servant A's marks for that session, including members B never touched. This is the most likely visible failure of the CR. Options (open question 1):
- **A. Keep whole-document last-write-wins** (as is, +0 h). Simple; data loss is silent.
- **B. Per-member merge (recommended, +2 h):** write marks as per-key updates (`marks.<memberId>`), so concurrent edits to different members both survive and only the same member x category x date is last-write-wins. Needs a change in `saveSessions`/`sessionsToWrite` and the session update rule, plus tests. Fits ADR-002 section 3 (still plain Firestore, no engine).

Other collisions to document, all accepted: duplicate category names added on two phones (already accepted for two devices), member deleted by one servant while the other marks them offline (orphan marks are ignored by `aggregate()`), category deleted while the other marks it offline (the dashboard ignores sessions of unknown categories, ADR-002 fix).

## 4. Risks

| # | Risk | Likelihood | Impact | Mitigation |
|---|------|-----------|--------|-----------|
| R1 | v0.2 is unverified; baseline may fail and push everything | Medium | High | CR-007 code starts only after TASK-023 is green; date is conditional |
| R2 | Rules rewrite breaks owner access or the 20-access-call limit breaks multi-category save | Medium | High | Re-base all 94 tests first; explicit 10-category batch test; deploy rules to dev project before prod |
| R3 | Silent overwrite of a colleague's attendance | High (once two people use one class) | Medium | Option B per-member merge; tell servants to split by category or by date |
| R4 | Leaked or forwarded code lets an outsider see children's names | Low-Medium | High | 48 h, single use, revoke, servants list, owner reviews it |
| R5 | Removed servant keeps cached data until reconnecting | Medium | Medium | Hide + purge on first denied read; cannot be forced remotely; document |
| R6 | Spark read quota exceeded by warm-up x servants | Low now, grows | Medium | Monitor; widen interval or shorten window; Blaze only if needed |
| R7 | iPhone: link opens in Safari, installed app has separate storage | High | Low | Typing the code inside the installed app is a first-class path; document |
| R8 | QR library adds a dependency while `npm audit` is already red (BUG-012) | Low | Low | Fix BUG-012 first; or minimal encoder; audit gate in CI |
| R9 | No owner transfer or account recovery (no password reset) | Low | Medium | State in release notes; revisit with v1.0 |
| R10 | Effort sits at the top of the range because rules and tests dominate | Medium | Low | Contingency 2 h; cut order in section 7 |

## 5. Assumptions

- A-1: Exactly two roles: owner and member (servant with access). Owner is the creator, permanent, not removable.
- A-2: One active code per class; generating a new code revokes the previous one. Max about 20 servants per class.
- A-3: Existing classes need no migration (no `memberUids` = owner only).
- A-4: Join, generate, revoke, remove and leave require a connection; everything else stays offline-capable.
- A-5: A joined servant may leave a class by themselves (0.5 h, included in 13.5 h). If Andrew does not want it, remove it.
- A-6: The owner sees the joiner's email in the servants list.
- A-7: The class has no rename or delete today, so "cannot delete the class" is enforced in rules for the future and is not visible in the UI.
- A-8: Servants who share a class are trusted adults of the same church; no per-servant permissions inside a class.
- A-9: Release as v0.3 after v0.2; no change to Vercel/Firebase plan.
- A-10: Not included, can be added on request: `updatedBy` on sessions (about 0.5-1 h, gives accountability for disputes), owner-visible join history.

## 6. Options (do now / next phase / drop)

| Option | What | Effect |
|--------|------|--------|
| **Do after v0.2 (recommended)** | Docs and rules design now, code after the v0.2 device pass; ship v0.3 about Sat 19 / Mon 21 Dec | Keeps v0.2 on date; no churn in files TASK-016/017/020 own |
| Do inside v0.2 | Merge into the v0.2 branch | Not recommended: touches the same data files and `sw.js`, adds about 2-3 days to a plan that is already +11.5 h over and unverified |
| Next phase | Park until v1.0 | Possible if the 2nd servant is not needed before Christmas services; costs nothing now |
| Drop | Cancel | Servants share one login instead (bad: no accountability, and one wipe logs everyone out) |

## 7. Recommended sequencing

1. Now to Wed 16 Dec: finish v0.2 (TASK-014 baseline, 015-025). No CR-007 code.
2. In parallel, document-only work that touches no code: requirements-analyst writes SRS v1.7 + user stories; architect writes ADR-003 and the task list. Optionally the architect also drafts the new rules and emulator tests in a separate file: `firestore.rules` is not touched by v0.2, so this is safe, but deploy nothing.
3. After v0.2 device pass is green: build in this order, lane A = rules, data layer, removal handling; lane B = UI, `/join` shell, QR, strings. QA writes the TCs while developers code.
4. Rules to the dev Firebase project, device pass (two phones), then v0.3 release approval gate (Andrew's "yes").
5. If time is short, cut in this order: owner "leave class" (A-5, -0.5 h), countdown polish, QR (keep the typed code and the copy-link, -1 h), never the rules matrix, the single-use transaction, revoke, or removal.

## 8. Approval line

| Item | Value |
|------|-------|
| Scope as in section 1 | approved in chat by Andrew 2026-12-11 (3 recommendations) |
| This impact analysis (effort, dates, assumptions A-1...A-10, sequencing) | [ ] approved by Andrew: ______ date: ______ |
| Open questions in section 9 | answers below |
| Price | n/a (own project); fields kept as {{RATE}} |

## 9. Open questions for Andrew (3)

1. **Two servants editing the same attendance session.** Keep whole-document last-write-wins (+0 h, silent overwrite of a colleague's marks) or per-member merge (recommended, +2 h)?
2. **Privacy.** (a) OK that the owner sees each servant's email in the servants list? (b) Add a one-line notice on the join screen ("You will see names of class members; use them only for the service", +0.5 h, recommended) and ask the church leadership or a lawyer whether guardians need to be informed, now that more people see children's names?
3. **Dates.** Accept v0.3 as a separate release about **Sat 19 Dec (worst case Mon 21 Dec)**, conditional on v0.2 being verified, rather than adding CR-007 to v0.2?

Defaults if you do not answer: 1 = B (per-member merge), 2 = (a) yes and (b) yes, 3 = yes. Nothing starts before your answer and the v0.2 device pass.
