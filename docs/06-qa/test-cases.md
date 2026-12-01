# 5edma — Test Cases v0.1

Version 1.0 · 2026-12-01 · Traced to user-stories v1.0 / SRS v1.0. Plan: `test-plan.md`.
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
| TC-008 | Auth guard | US-002 | REQ-004 | P1 | A | Logged out, open `/classes`, `/classes/<id>`, `/classes/<id>/attendance` → redirect to Login |
| TC-009 | Session persists | US-002 | REQ-002 | P2 | M | Log in, close the tab, reopen → still logged in |
| TC-010 | Logout | US-003 | REQ-003 | P1 | A | From each app page, tap Log out → Login. Press Back → no class/member data shown (redirect to Login) |

## Classes (US-004, US-005)
| TC | Title | US | REQ | Pri | Mode | Steps → Expected |
|----|-------|----|-----|-----|------|------------------|
| TC-011 | Create class | US-004 | REQ-006 | P1 | A | Create "أسرة مارمرقس" → appears in the list, opens its page |
| TC-012 | Blank name | US-004 | REQ-006 | P1 | A | Submit "" and "   " → "Name is required", nothing created |
| TC-013 | Length bounds | US-004 | REQ-006 | P2 | M | 60 chars → accepted. 61 chars → max-length error. "  X  " → saved as "X" |
| TC-014 | List own classes, sorted | US-005 | REQ-007 | P1 | A | S1 creates "B", "A". S2 creates "C". S1 sees "A","B" only. Arabic names sort correctly |
| TC-015 | Empty state | US-005 | REQ-007 | P2 | M | New account → empty message + "Create class" button |
| TC-016 | Direct URL access blocked | US-005 | REQ-008 | P1 | A | S2 opens S1's class URL (hub, members, attendance, dashboard) → "Class not found", no S1 data in the DOM or network responses |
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
| TC-031 | Take new attendance | US-010 | REQ-016, REQ-018, REQ-020 | P1 | A | Class with 3 members, "القداس", today → mark 2 present → Save → "Saved" toast. Data has 2 present + 1 absent for today |
| TC-032 | Default absent | US-010 | REQ-017 | P1 | A | Open a new session → all members Absent. Date defaults to today (Cairo) |
| TC-033 | Future date blocked | US-010 | REQ-016 | P1 | M | Date picker → dates after today not selectable (Android, iOS, desktop). Typing a future date manually is rejected, and the rules deny it |
| TC-034 | No members / no categories | US-010 | REQ-021 | P2 | M | Class without members → message + link to Members. Class without categories → message + link to Categories |
| TC-035 | Save fails offline | US-010 | REQ-020 | P1 | M | Mark members → DevTools offline / airplane mode → Save → error toast, marks still on screen, Save enabled. Go back online → Save succeeds |
| TC-036 | Edit existing session, no duplicate | US-011 | REQ-019 | P1 | A | Session saved with "مينا" absent → reopen the same category + date → saved values load → mark present → Save → exactly one record/session doc, now present |
| TC-037 | Member added after session | US-011 | REQ-019 | P2 | M | Add "بيتر" after the 01/12 session → open 01/12 → "بيتر" shows Absent (unsaved). Dashboard has no record for him until saved |
| TC-038 | Unsaved changes warning | US-010 | REQ-016 | P2 | M | Toggle marks, change the category or date → "Discard unsaved changes?" Cancel keeps the marks. Confirm loads the other session |
| TC-039 | Double-tap Save | US-010 | REQ-018 | P3 | M | Double-tap Save → one save, button disabled while saving, no duplicate |
| TC-040 | 100-member save perf | US-010 | REQ-018 (NFR-004) | P2 | M | 100 members, 4G throttle → save < 2 s |

## Dashboard and PDF (US-012, US-013)
| TC | Title | US | REQ | Pri | Mode | Steps → Expected |
|----|-------|----|-----|-----|------|------------------|
| TC-041 | Default filter | US-012 | REQ-022, REQ-023 | P1 | A | Open the dashboard → From = 1st of month, To = today (DD/MM/YYYY), "All categories" |
| TC-042 | Counts and % | US-012 | REQ-024, REQ-025 | P1 | A | "مينا" has 3 present + 1 absent in "القداس" → filter "القداس" → P 3, A 1, 75%, sessions = 4 (aggregate is also unit-tested) |
| TC-043 | No records shows "–" | US-012 | REQ-024 | P1 | A | Member with no records in range → "–" (not 0%) |
| TC-044 | Rounding and later member | US-012 | REQ-024 | P2 | A | Unit: 2/3 → 67%. Member added mid-range is not penalised for earlier sessions |
| TC-045 | Invalid range | US-012 | REQ-022 | P1 | M | From > To → error, results not updated, no query fired |
| TC-046 | Empty result | US-012 | REQ-026 | P1 | M | Range with no sessions → empty state, Export PDF disabled |
| TC-047 | Dashboard perf | US-012 | REQ-024 (NFR-004) | P3 | M | 1 year, 100 members, 10 categories → result < 3 s |
| TC-048 | Print PDF Arabic | US-013 | REQ-027, REQ-028 | P1 | M | ar UI → Export PDF → print dialog. Preview is RTL with app name, class, category, range, print date (DD/MM/YYYY), table. Nav/buttons hidden. Run on Chrome desktop, Android Chrome, iOS Safari |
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
| TC-056 | Network error keeps input | all | REQ-005, REQ-020 | P2 | M | Offline during create class / add member / add category → localised error, typed text kept |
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

**Totals:** 63 TCs. P1: 42 · P2: 17 · P3: 4. Automated (A or A + M): 26. TC IDs are back-filled into the TC column of `srs.md` §8.
