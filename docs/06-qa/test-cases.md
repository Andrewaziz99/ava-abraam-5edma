# 5edma — Test Cases v0.1

Version 2.0 · 2026-12-03 · Traced to user-stories (US-001…018) / SRS v1.6. Plan: `test-plan.md`.
Changes in v2.0: CR-001 (dashboard multi-category), CR-005 (attendance grid, supersedes CR-002), CR-003 (PWA), CR-006 (install button), TASK-019 (class URLs). TC-031…040, TC-016, TC-041/042, TC-048, TC-056 rewritten in place. New TCs: TC-064…093 (v0.1). TC-094…113 are **v0.2 only (CR-004), not in the v0.1 release gate**. A v0.1 TC that CR-004 will change is tagged "Superseded in v0.2 by TC-xxx": it stays valid and in the gate for v0.1.
**Run status (2026-12-07):** the v0.1 set (TC-001…093) was assessed by QA without a shell: 68 Pass, 3 Fail, 22 Blocked. The per-TC status and evidence are in the "Status register v0.1" at the end of this file and in `test-report-v0.1.md`; bugs are in `bugs.md`. TC-094…113 (v0.2) stay **Not run**.
Priority: **P1** = release blocker, **P2** = must pass or have a filed bug, **P3** = nice to have. Mode: **A** = automated (Vitest / rules / Playwright), **M** = manual.
Accounts: **S1** and **S2** (see the plan, §3). Unless a TC says otherwise, run it in ar RTL. For P1 UI cases, repeat once in en LTR at 360 px.

## Account (US-001…003)
| TC | Title | US | REQ | Pri | Mode | Steps → Expected |
|----|-------|----|-----|-----|------|------------------|
| TC-001 | Sign up success | US-001 | REQ-001 | P1 | A | Sign-up → new email + 8-char password → submit → lands on "My classes" empty state |
| TC-002 | Email already registered | US-001 | REQ-005 | P1 | A | Sign up with S1's email → "This email is already registered" (localised), stays on Sign-up |
| TC-003 | Short password | US-001 | REQ-001, REQ-005 | P1 | A | 7-char password → length error, no account created (check the Auth emulator) |
| TC-004 | Invalid email format | US-001 | REQ-005 | P2 | M | `abc@`, `abc` → format error, no request sent |
| TC-005 | Double-submit sign up | US-001 | REQ-001 | P3 | M | Double-tap Submit fast → one account, no error toast, button disabled while pending |
| TC-006 | Login success | US-002 | REQ-002 | P1 | A | Correct credentials → "My classes" |
| TC-007 | Wrong password / unknown email | US-002 | REQ-005 | P1 | A | Wrong password, then a non-existent email → same generic "Incorrect email or password" for both |
| TC-008 | Auth guard | US-002 | REQ-004 | P1 | A | Logged out, open `/classes`, `/class?c=<id>`, `/class/members?c=<id>`, `/class/categories?c=<id>`, `/class/attendance?c=<id>`, `/class/dashboard?c=<id>` → redirect to Login. Superseded in v0.2 by TC-113 (a stored session is not redirected while offline) |
| TC-009 | Session persists | US-002 | REQ-002 | P2 | M | Log in, close the tab, reopen → still logged in |
| TC-010 | Logout | US-003 | REQ-003 | P1 | A | From each app page, tap Log out → Login. Press Back → no class/member data shown (redirect to Login). In v0.2 extended by TC-105…107 (unsynced-changes warning, local data wipe) |

## Classes (US-004, US-005)
| TC | Title | US | REQ | Pri | Mode | Steps → Expected |
|----|-------|----|-----|-----|------|------------------|
| TC-011 | Create class | US-004 | REQ-006 | P1 | A | Create "أسرة مارمرقس" → appears in the list, opens its page |
| TC-012 | Blank name | US-004 | REQ-006 | P1 | A | Submit "" and "   " → "Name is required", nothing created |
| TC-013 | Length bounds | US-004 | REQ-006 | P2 | M | 60 chars → accepted. 61 chars → max-length error. "  X  " → saved as "X" |
| TC-014 | List own classes, sorted | US-005 | REQ-007 | P1 | A | S1 creates "B", "A". S2 creates "C". S1 sees "A","B" only. Arabic names sort correctly |
| TC-015 | Empty state | US-005 | REQ-007 | P2 | M | New account → empty message + "Create class" button |
| TC-016 | Direct URL access blocked | US-005 | REQ-008 | P1 | A | S2 opens S1's class id on all five URLs (`/class?c=<id>`, `/class/members`, `/class/categories`, `/class/attendance`, `/class/dashboard`, each with `?c=<id>`) → "Class not found" with a link to `/classes`, no S1 data in the DOM or network responses |
| TC-017 | Direct Firestore access blocked | US-005 | REQ-008 | P1 | A + M | Rules tests (CI). Then manually, from the S2 console: read/list/write S1's class, members, categories, sessions → `permission-denied` |
| TC-018 | Write tampering denied | US-005 | REQ-008 | P1 | A | Rules tests: foreign ownerUid on create, ownerUid change, extra keys, class update/delete, anonymous → denied |

## Members (US-006, US-007)
| TC | Title | US | REQ | Pri | Mode | Steps → Expected |
|----|-------|----|-----|-----|------|------------------|
| TC-019 | Add member, sorted | US-006 | REQ-009, REQ-010 | P1 | A | Add "مينا عادل", "أندرو", "بيتر" → list is in Arabic alphabetical order |
| TC-020 | Duplicate name allowed | US-006 | REQ-009 | P2 | M | Add "مينا عادل" twice → both shown |
| TC-021 | Blank / too long name | US-006 | REQ-009 | P1 | M | "" / spaces → "Name is required". 80 chars → OK. 81 → error |
| TC-022 | Members empty state | US-006 | REQ-009 | P2 | M | New class → empty message + "Add member" |
| TC-023 | Rename member propagates | US-007 | REQ-011 | P1 | M | Rename "مينا" → "مينا عادل" → new name shows in Members, Attendance and Dashboard |
| TC-024 | Delete member cascades | US-007 | REQ-012 | P1 | A | Member with records → Delete → confirm → gone from Members, Attendance and Dashboard. Session count unchanged; other members' counts unchanged |
| TC-025 | Cancel delete | US-007 | REQ-012 | P2 | M | Delete → cancel (and Esc) → nothing changes |

## Categories (US-008, US-009)
| TC | Title | US | REQ | Pri | Mode | Steps → Expected |
|----|-------|----|-----|-----|------|------------------|
| TC-026 | Add category | US-008 | REQ-013 | P1 | A | Add "القداس" → in the category list and in the Attendance picker |
| TC-027 | Duplicate category | US-008 | REQ-013 | P1 | M | "التسبحة" exists → add " التسبحة " → "Category already exists". "Liturgy" exists → "liturgy" → same error |
| TC-028 | Category length | US-008 | REQ-013 | P3 | M | 40 chars OK, 41 → error, blank → required |
| TC-029 | Rename keeps history | US-009 | REQ-014 | P1 | M | "درس" has sessions → rename to "درس الكتاب" → dashboard shows the same counts under the new name |
| TC-030 | Delete category cascades | US-009 | REQ-015 | P1 | M | Delete "الإيشارب" → confirm → gone from the picker and Dashboard, and its sessions are removed. Cancel → nothing changes |

## Attendance (US-010, US-011)
| TC | Title | US | REQ | Pri | Mode | Steps → Expected |
|----|-------|----|-----|-----|------|------------------|
| TC-031 | Take new attendance (grid) | US-010 | REQ-016, REQ-017, REQ-018, REQ-020 | P1 | A | Class with 3 members, categories "القداس" and "التسبحة", today → check "القداس" for 2 members → Save → "Saved" toast. A "القداس" session exists with 2 present + 1 absent. No "التسبحة" session exists for today |
| TC-032 | Default unchecked | US-010 | REQ-016, REQ-017 | P1 | A | Open a date with no saved session → every chip unchecked (absent), date = today (Cairo), no category selector at the top |
| TC-033 | Future date blocked | US-010 | REQ-016 | P1 | M | Date picker → dates after today not selectable (Android, iOS, desktop). Typing a future date manually is rejected, and the rules deny it |
| TC-034 | No members / no categories | US-010 | REQ-021 | P2 | M | Class without members → message + link to Members. Class without categories → message + link to Categories |
| TC-035 | Save fails offline (v0.1 behaviour) | US-010 | REQ-020 | P1 | M | Check chips → DevTools offline / airplane mode → Save → error toast, checks and date still on screen, Save enabled, nothing written. Back online → Save succeeds. **Superseded in v0.2 by TC-096** (offline save succeeds locally and is queued) |
| TC-036 | Edit existing session, no duplicate | US-011 | REQ-019 | P1 | A | "القداس" saved with "مينا" absent → reopen the same date → grid shows the saved state → check "مينا" "القداس" → Save → exactly one `{categoryId}_{date}` doc, now present; other categories unchanged |
| TC-037 | Member added after session | US-011 | REQ-019 | P2 | M | Add "بيتر" after the 01/12 session → open 01/12 → all of his chips are unchecked (unsaved). Dashboard has no record for him until saved |
| TC-038 | Unsaved warning on date change | US-010 | REQ-032 | P2 | M | Toggle chips, change the date → "Discard unsaved changes?". Cancel keeps the previous date and the chips. Confirm loads the new date's saved state. Leaving the class while dirty also warns. No warning when nothing changed or right after a successful save |
| TC-039 | Double-tap Save | US-010 | REQ-018 | P3 | M | Double-tap Save → one save, button disabled while saving, no duplicate |
| TC-040 | 100-member save perf | US-010 | REQ-018 (NFR-004) | P2 | M | 100 members × 10 categories, 4G throttle → grid usable, Save < 2 s |

## Dashboard and PDF (US-012, US-013)
| TC | Title | US | REQ | Pri | Mode | Steps → Expected |
|----|-------|----|-----|-----|------|------------------|
| TC-041 | Default filter | US-012 | REQ-022, REQ-023 | P1 | A | Open the dashboard → From = 1st of month, To = today (DD/MM/YYYY), nothing selected, summary reads "All categories" |
| TC-042 | Counts and % (one category) | US-012 | REQ-024, REQ-025 | P1 | A | "مينا" has 3 present + 1 absent in "القداس" → select only "القداس" → P 3, A 1, 75%, sessions = 4 (aggregate is also unit-tested) |
| TC-043 | No records shows "–" | US-012 | REQ-024 | P1 | A | Member with no records in range → "–" (not 0%) |
| TC-044 | Rounding and later member | US-012 | REQ-024 | P2 | A | Unit: 2/3 → 67%. Member added mid-range is not penalised for earlier sessions |
| TC-045 | Invalid range | US-012 | REQ-022 | P1 | M | From > To → error, results not updated, no query fired |
| TC-046 | Empty result | US-012 | REQ-026 | P1 | M | Range with no sessions → empty state, Export PDF disabled |
| TC-047 | Dashboard perf | US-012 | REQ-024 (NFR-004) | P3 | M | 1 year, 100 members, 10 categories → result < 3 s |
| TC-048 | Print PDF Arabic | US-013 | REQ-027, REQ-028 | P1 | M | ar UI → Export PDF → print dialog. Preview is RTL with app name, class, category value (selected names or "All categories", see TC-067), range, print date (DD/MM/YYYY), table. Nav/buttons hidden. Run on Chrome desktop, Android Chrome, iOS Safari |
| TC-049 | Print PDF English | US-013 | REQ-028 | P1 | M | en UI → preview in English, LTR |
| TC-050 | Long list paging | US-013 | REQ-028 | P2 | M | 60 members → table spans pages, header repeated, no row cut in half, no clipped scroll container |

## Language (US-014)
| TC | Title | US | REQ | Pri | Mode | Steps → Expected |
|----|-------|----|-----|-----|------|------------------|
| TC-051 | Default Arabic | US-014 | REQ-029 | P1 | A | Clear cookies → Login is Arabic, `<html dir="rtl" lang="ar">` |
| TC-052 | Switch and persist | US-014 | REQ-030 | P1 | A | Switch to English on Login and on an app page → all text English, LTR. Reload → stays English. Switch back → Arabic |
| TC-053 | Formats | US-014 | REQ-031 | P1 | M | Both locales: dates DD/MM/YYYY, numbers and % in 0–9 (no ٠–٩) in UI and print |

## Cross-cutting (common edge cases, run once per screen SCR-001…006)
| TC | Title | US | REQ | Pri | Mode | Steps → Expected |
|----|-------|----|-----|-----|------|------------------|
| TC-054 | 360 px layout both locales | all | NFR-003 | P1 | M | Every screen at 360 px, ar and en → no horizontal scroll (dashboard table scrolls in its container only), mirrored layout, touch targets ≥ 44 px |
| TC-055 | Long and mixed-bidi names | all | NFR-002 | P2 | M | 80-char Arabic name, "Mina مينا 2" → ellipsis + full name on title. Correct bidi order in list, attendance, dashboard, print |
| TC-056 | Network error keeps input (v0.1 behaviour) | all | REQ-005, REQ-020 | P2 | M | Offline during create class / add member / add category → localised error, typed text kept. **Superseded in v0.2 by TC-098 / TC-099** (these actions succeed locally and are queued) |
| TC-057 | XSS in names | all | NFR-001 | P1 | M | Names `<img src=x onerror=alert(1)>`, `"><script>alert(1)</script>` → rendered as text everywhere, no script runs |
| TC-058 | Accessibility basics | all | NFR-006 | P2 | M | Keyboard-only full flow, visible focus, labelled fields, contrast ≥ 4.5:1 (axe), 200% zoom usable |
| TC-059 | Browser smoke | all | NFR-005 | P2 | M | Firefox, Edge, Samsung Internet: login → attendance save → dashboard → print preview |

## Release / security (NFR-001; run on preview, then on prod)
| TC | Title | US | REQ | Pri | Mode | Steps → Expected |
|----|-------|----|-----|-----|------|------------------|
| TC-060 | No secrets in repo | – | NFR-001 | P1 | M | `git grep -iE "api[_-]?key|secret|password|private_key"` → only the placeholder in `.env.example` and test fixtures. `.env*` is git-ignored |
| TC-061 | Security headers | – | NFR-001 | P1 | M | securityheaders.com ≥ A. CSP, HSTS, nosniff, Referrer-Policy, frame-ancestors present |
| TC-062 | Dependency audit | – | NFR-001 | P1 | A | `npm audit --audit-level=high` → 0 high/critical |
| TC-063 | Prod 2-account isolation | US-005 | REQ-008 | P1 | M | On the prod URL, repeat TC-016 + TC-017 with S1/S2 |

## CR-001: Dashboard multi-category filter (US-012, US-013)
| TC | Title | US | REQ | Pri | Mode | Steps → Expected |
|----|-------|----|-----|-----|------|------------------|
| TC-064 | Two categories = union | US-012 | REQ-023, REQ-024, REQ-025 | P1 | A | "مينا": "القداس" 3P/1A (4 sessions), "التسبحة" 1P/1A (2 sessions) → select both → P 4, A 2, 67%, sessions = 6. Unit test of `aggregate` over the union plus one Playwright run |
| TC-065 | One category, and clear = all | US-012 | REQ-023, REQ-024 | P1 | A | Select only "القداس" → rows, % and session count cover it only. Then "All categories" reset → summary "All categories", results cover every category. Toggling a category does not refetch (Network tab) |
| TC-066 | Selected category without sessions | US-012 | REQ-023, REQ-025, REQ-026 | P2 | M | "القداس" has sessions, "الإيشارب" none → select both → "القداس" results only, count excludes "الإيشارب". Select only "الإيشارب" → empty state, Export PDF disabled |
| TC-067 | Print header lists selected categories | US-013 | REQ-028 | P1 | M | Select "القداس" + "التسبحة" → Export PDF → header lists both (ar joined with "و", en with "and"). Nothing selected → "All categories" / «كل الفئات». 10 long names wrap without clipping. Check ar and en |

## CR-005: Attendance grid (US-010, US-011; supersedes CR-002)
| TC | Title | US | REQ | Pri | Mode | Steps → Expected |
|----|-------|----|-----|-----|------|------------------|
| TC-068 | Grid layout, no selector | US-010 | REQ-016, REQ-017, REQ-032 | P1 | M | Only the date picker is at the top. Each member row = name + one chip per category, locale-sorted. Same layout in RTL/LTR at 360 px. Class with no categories / no members → existing message + link, no grid |
| TC-069 | Write only categories with a tick or a session | US-010 | REQ-018 | P1 | A | Check only "القداس" boxes, nothing saved for the date → Save → only the "القداس" session exists. Different ticks per category (بيتر in "القداس", مارك in "التسبحة") → two sessions with different marks. Unit `sessionsToWrite` + emulator |
| TC-070 | Prefill from all categories | US-011 | REQ-017, REQ-019 | P1 | A | "القداس" and "التسبحة" saved on 01/12 with different marks → open 01/12 (and via the date picker from another date) → grid shows each category's saved ticks, no overwrite notice. Members with no mark show unchecked. Change one chip + Save → only that date's sessions change |
| TC-071 | Uncheck everyone in an existing session | US-010 | REQ-018 | P1 | A | "التسبحة" saved with مينا present → uncheck him → Save is enabled → session now all-absent (not deleted, not skipped) |
| TC-072 | Save enabled / disabled | US-010 | REQ-016, REQ-018 | P1 | A | No ticks and no session for the date → Save disabled. Tick one → enabled. Existing session and no ticks → enabled. Disabled while loading and while saving |
| TC-073 | Atomic save failure | US-010 | REQ-018, REQ-020 | P1 | M | Tick two categories; make one write fail (rules or offline) → Save → error toast, neither session saved, ticks and date stay. Check Firestore: no partial write |
| TC-074 | Chips: keyboard, a11y, scale | US-010 | REQ-017 | P2 | M | Tab to a chip, Space toggles, visible focus ring, `aria-label` "member — category", chip ≥ 44 px, check icon (not colour only). 100 members × 10 categories at 360 px and 200% zoom stays usable, no horizontal scroll |
| TC-075 | Counter text | US-010 | REQ-018 | P3 | M | Bottom bar shows "Attendance marks: n" = total ticks; updates on toggle; ar/en |

## CR-003: PWA and offline fallback (US-015)
| TC | Title | US | REQ | Pri | Mode | Steps → Expected |
|----|-------|----|-----|-----|------|------------------|
| TC-076 | Manifest, icons, installable | US-015 | REQ-033 (NFR-007) | P1 | M | Production build over HTTPS/localhost. DevTools Manifest: name "5edma", lang ar, dir rtl, standalone, theme/background colours, 192/512/maskable icons, no errors. `sw.js` activated. Lighthouse installable check passes. `/icons/*` and `/manifest.webmanifest` load while logged out |
| TC-077 | Install on Android Chrome | US-015 | REQ-035 | P1 | M | Real device: install → icon "5edma" → opens standalone, Arabic RTL (or saved language), indigo theme colour, maskable icon OK. Auth rules apply (logged out → Login) |
| TC-078 | Add to Home Screen on iOS | US-015 | REQ-035 | P2 | M | iPhone Safari: Share → Add to Home Screen → icon and name "5edma" → standalone launch, apple-touch icon correct |
| TC-079 | Offline fallback page | US-015 | REQ-034 | P1 | M | After one online visit, DevTools Network offline → open/reload a page → localised (ar/en by browser language) offline page with Retry, no class/member/attendance data. Back online → Retry reloads the app |
| TC-080 | No private data in Cache Storage | US-015 | REQ-034 (NFR-001, NFR-007) | P1 | M | Use the app logged in (classes, attendance, dashboard) → Cache Storage holds only `5edma-static-v1` with static assets, icons and the offline page. Network tab: Firebase/Auth/Firestore requests are not "from ServiceWorker" |
| TC-081 | Logout on a shared device | US-015 | REQ-035, REQ-003 | P1 | M | S1 logs out → log in as S2 on the same browser/installed app → no S1 class or data is visible, nothing S1-related in Cache Storage. Back after logout shows no data |
| TC-082 | New version after deploy | US-015 | REQ-035 | P2 | M | Deploy a change (bump `VERSION`) → reload twice online → new worker active, old `5edma-*` cache deleted, no manual clearing |
| TC-083 | PWA unit tests | US-015 | REQ-033, REQ-034 | P2 | A | Vitest: `shouldRegisterServiceWorker`, `isCacheableAsset` (static yes; API, Firestore, HTML pages no). Check `public/sw.js` mirrors `lib/pwa.ts` |

## CR-006: Floating install button (US-018)
| TC | Title | US | REQ | Pri | Mode | Steps → Expected |
|----|-------|----|-----|-----|------|------------------|
| TC-084 | Chromium install via button | US-018 | REQ-045 | P1 | M | Real Android Chrome (and desktop Chrome/Edge): installable, not installed → button at the end corner (left in RTL, right in LTR), also on Login → tap → native install dialog → accept → app installs, button gone without reload. Cancel → button hides until the browser fires a new event |
| TC-085 | iOS instructions dialog | US-018 | REQ-046 | P1 | M | iPhone and iPad Safari: tap → dialog "Tap Share, then Add to Home Screen" in ar and en. Close by button, backdrop and Esc; focus moves into the dialog and returns to the button |
| TC-086 | Hidden when installed or unsupported | US-018 | REQ-045 | P1 | M | Installed/standalone launch (Android and iOS) → no button. `appinstalled` removes it live. Desktop Firefox → no button. Hidden in print preview |
| TC-087 | Dismissal for 7 days | US-018 | REQ-045 | P2 | A + M | Unit `lib/install.ts` (`isDismissed`, `dismissUntil`, bad values). Manual: tap x → hidden after reload; set `5edma.installDismissedUntil` to a past time → returns. Storage blocked / private mode → no crash, shows each visit |
| TC-088 | No overlap with Save bar | US-018 | REQ-045 | P1 | M | Attendance at 360 px and 320 px, ar and en, real Android and iPhone (safe-area inset) → button sits above the Save bar and never covers Save or a chip. Toasts and dialogs stay above it. Long Arabic label does not overflow |
| TC-089 | Button a11y | US-018 | REQ-045 | P2 | M | Tab reaches the button and the x (visible focus, accessible names, ≥ 44 px); screen reader announces both; works offline while installable |

## TASK-019: Class URLs (US-004, US-005)
| TC | Title | US | REQ | Pri | Mode | Steps → Expected |
|----|-------|----|-----|-----|------|------------------|
| TC-090 | New URLs work | US-004, US-005 | REQ-006, REQ-007 | P1 | A | `/classes` lists classes. Create a class → lands on `/class?c=<id>`. Open it from the list → same URL. Hub links open `/class/members\|categories\|attendance\|dashboard?c=<id>`. Back links return to the hub, the hub back link to `/classes`. Reloading a sub-page still loads it |
| TC-091 | "Class not found": missing or malformed id | US-005 | REQ-008 | P1 | A | `/class`, `/class?c=`, `/class?c=a%2Fb`, `/class/members` (no id), `/class?c=<random valid-shaped id>` → "Class not found" + link to `/classes`. For missing/malformed ids no Firestore request is sent (Network tab). Foreign id: see TC-016 |
| TC-092 | Old URLs return 404 | US-005 | REQ-008 | P1 | A | `/classes/<id>`, `/classes/<id>/members`, `/categories`, `/attendance`, `/dashboard` → 404, no content. Static check: the directory `src/app/(app)/classes/[classId]/` no longer exists (dev-log: could not be deleted, open) |
| TC-093 | `classHref` unit | US-005 | REQ-007 | P3 | A | Vitest: `classHref(id, section)` for each section, id URL-encoded, `isDocId` accepts/rejects odd input |

## v0.2 – not in the v0.1 release gate (CR-004 offline-first and sync, US-016/017)
Run only when the v0.2 build exists. Assumptions in CR-004 are still pending Andrew. Automated ones use Playwright offline contexts with the emulator.
| TC | Title | US | REQ | Pri | Mode | Steps → Expected |
|----|-------|----|-----|-----|------|------------------|
| TC-094 | Open offline after login | US-016 | REQ-036, REQ-040 | P1 | M | Log in online, load classes → installed app, no connection → "My classes" without Login; open a class, members, categories, dashboard from synced data |
| TC-095 | Never-synced data not shown | US-016 | REQ-036 | P2 | M | Create a class on device B after A's last sync → A offline → not listed |
| TC-096 | Take attendance offline, then sync (replaces TC-035) | US-016 | REQ-020, REQ-037, REQ-038 | P1 | A | Offline, tick 2 of 3 → Save → "Saved on this device, waiting to sync", status "1 changes waiting to sync" → online → sent with no action, "All changes synced", server has 2P/1A |
| TC-097 | Multi-category offline save is one unit | US-016 | REQ-018, REQ-038 | P1 | A | Offline, two categories ticked → Save → online → both sessions written or neither; app closed mid-save leaves no half batch |
| TC-098 | Add member offline, no duplicate (replaces TC-056 for members) | US-016 | REQ-037 | P1 | A | Offline add "مينا عادل" → in Members and Attendance at once → online → exists once on the server |
| TC-099 | Rename, delete, add category, create class offline | US-016 | REQ-037 | P2 | A | Offline: rename member, delete another (confirm), add category, create class → each shows at once, status counts N changes → all sync in order |
| TC-100 | Sync survives close/reopen | US-016 | REQ-038 | P1 | A | 2 queued changes → close and reopen offline → go online → both sent |
| TC-101 | Sign-up and first login need a connection | US-016 | REQ-044 | P2 | M | Never logged in on the device, offline → sign-up/login → localised "Connection needed", no account or session |
| TC-102 | First visit offline | US-016 | REQ-034, REQ-040 | P2 | M | App never opened online → offline page. Once the shell is cached, the offline page is not shown |
| TC-103 | Dashboard offline includes pending changes | US-016 | REQ-036 | P2 | M | Save attendance offline → dashboard offline counts include it |
| TC-104 | Status indicator states | US-017 | REQ-039 | P1 | M | Online / Offline / "N changes waiting to sync" / "All changes synced" (brief) / "Sync error" + Details. Text not colour only, ar/en, Arabic plurals, never "0 changes", hidden on Login |
| TC-105 | Logout with unsynced changes, offline | US-017 | REQ-041, REQ-003 | P1 | A | 2 queued, offline → Log out → warning "2 changes have not been synced and will be lost". Cancel → stays logged in, changes still queued. Confirm → logged out, local data deleted |
| TC-106 | Logout online flushes first | US-017 | REQ-041 | P2 | A | 1 queued, online → Log out → sent, then logout with no warning. If sending fails, the warning appears |
| TC-107 | Logout clears local data | US-017 | REQ-041, REQ-035 | P1 | A | After logout (nothing queued) → next person sees no classes, offline or online. IndexedDB/Firestore cache and queue are empty |
| TC-108 | Rejected change | US-017 | REQ-042 | P1 | A | Member added offline to a class no longer permitted → on sync "Sync error", Details lists it with a localised reason, other changes still sync, Retry and Discard work, never dropped silently |
| TC-109 | Last write wins | US-017 | REQ-043 | P1 | A | Two contexts offline, same class/category/date: A present, B absent → A syncs, then B → server holds B's marks, no prompt; A then shows B's values |
| TC-110 | Different sessions do not conflict | US-017 | REQ-043 | P2 | A | A edits "Mass", B edits "Hymns", same date → both kept |
| TC-111 | Persistence unavailable notice | US-016 | NFR-008 | P2 | M | Private mode / storage blocked → notice that offline use is unavailable; Safari iOS 16.4+ installed PWA, Chrome, Edge, Samsung Internet persist |
| TC-112 | Offline performance and cache size | US-016 | NFR-004, NFR-008 | P2 | M | Mid-range Android: offline open and offline save of 100 members < 2 s; 50 queued changes sync < 30 s after reconnect; 1 year × 100 members × 10 categories fits the local cache |
| TC-113 | Offline auth guard | US-016 | REQ-004 | P1 | A | Valid stored session, offline → app pages open (no redirect to Login). No session, offline → Login/offline page |

**Totals:** 113 TCs. P1: 74 · P2: 33 · P3: 6.
- **v0.1 (TC-001…093):** 93 TCs. P1: 63 · P2: 24 · P3: 6. Automated (A or A + M): 38, manual: 55. This set is the release gate: all P1 (see `test-plan.md` §5a).
- **New in this update:** 30 (TC-064…093). Rewritten in place: TC-016, 031, 032, 035, 036, 037, 038, 040, 041, 042, 048, 056 (and TC-008 URLs).
- **v0.2 only (TC-094…113):** 20 TCs. P1: 11 · P2: 9. Automated: 12, manual: 8. Superseded v0.1 cases: TC-008 (by 113), TC-010 (by 105…107), TC-035 (by 096), TC-056 (by 098/099), plus the "offline page only" and "cache only" assumptions in TC-079/080 (shell offline by 094/102).
- TC IDs are back-filled into the TC column of `srs.md` §8. v0.2 TCs (TC-094…113): **Not run**.

## Status register v0.1 (2026-12-07)

Codes: **PA** pass, automated test named in the report (suites not run by QA; pass per Andrew's runs: 178 unit, 94 rules) · **PM** pass per Andrew's manual run · **PS** pass by static review (code traced, file:line in the report) · **F** fail (bug) · **B** blocked, needs a device/browser/shell (steps in `test-report-v0.1.md` §5). Evidence per TC: `test-report-v0.1.md` §4.

| Group | TC → status |
|-------|-------------|
| Account | 001 PS · 002 PA · 003 PA · 004 PA · 005 PS · 006 PS · 007 PA · 008 PS · 009 PS · 010 PS |
| Classes | 011 PS · 012 PA · 013 PA · 014 PA · 015 PS · 016 PM · 017 PA · 018 PA |
| Members | 019 PA · 020 PS · 021 PA · 022 PS · 023 PS · 024 PS · 025 PS |
| Categories | 026 PS · 027 PA · 028 PA · 029 PS · 030 PS |
| Attendance | 031 PA · 032 PA · 033 B · 034 PS · 035 PS · 036 PA · 037 PA · **038 F (BUG-001)** · 039 PS · 040 B |
| Dashboard / PDF | 041 PA · 042 PA · 043 PA · 044 PA · 045 PS · 046 PS · 047 B · 048 PM · 049 B · 050 B |
| Language | 051 PS · 052 PS · 053 PS |
| Cross-cutting | 054 B · 055 B · **056 F (BUG-002)** · 057 PS · 058 B · 059 B |
| Release / security | 060 PS · 061 B · 062 B · 063 PM |
| CR-001 | 064 PA · 065 PA · 066 PS · 067 B |
| CR-005 | 068 B · 069 PA · 070 PA · 071 PA · 072 PA · 073 PS · 074 B · 075 PS |
| CR-003 | 076 B · 077 PM · 078 B · 079 B · 080 PS · 081 PS · 082 B · 083 PA |
| CR-006 | 084 B · **085 F (BUG-011)** · 086 B · 087 PA · 088 B · 089 B |
| TASK-019 | 090 PS · 091 PS · 092 PS · 093 PA |

Totals: PA 30 · PM 4 · PS 34 · F 3 · B 22 (= 93). P1 (63): 50 pass, 1 fail, 12 blocked. P2 (24): 13 pass, 2 fail, 9 blocked. P3 (6): 5 pass, 1 blocked.
