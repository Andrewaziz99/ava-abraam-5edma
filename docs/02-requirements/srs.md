# 5edma — Software Requirements Specification (SRS)

Version: **v1.6** · Date: 2026-12-03 · Release target: v0.1 (~2026-12-05) · Status: v1.0 signed off 2026-11-30; v1.1 (CR-001), v1.2 (CR-002), v1.3 (CR-003), v1.4 (CR-004), v1.5 (CR-005) and v1.6 (CR-006) pending Andrew confirmation of assumptions

| Version | Date | Change |
|---------|------|--------|
| v1.0 | 2026-11-30 | First version. Scope per Andrew's decisions of 2026-11-30 (single church, servant-only role, BA-01/02/03 dropped). |
| v1.1 | 2026-12-02 | CR-001: dashboard category filter becomes multi-select. Changed: REQ-023, REQ-024, REQ-025, REQ-028, BR-06 (union), US-012, US-013. Attendance taking unchanged. **Assumption (Delivery Lead decision, to be confirmed by Andrew):** nothing selected = "All categories"; stats computed over the union of sessions of the selected categories; session count = sessions in the selection. |
| v1.2 | 2026-12-02 | CR-002: attendance category control becomes multi-select. Changed: REQ-016, REQ-018, REQ-019, REQ-020, REQ-021 (unchanged text, noted), BR-04, BR-05 (unchanged); added REQ-032; US-010, US-011. Data model unchanged (one session per class × category × date). **Assumptions (Delivery Lead decision, to be confirmed by Andrew):** one marks set is applied to every selected category; save is one atomic batch (all or nothing); re-save overwrites only the selected categories; with several categories selected and differing saved marks, starting marks are all-absent plus an overwrite notice (simplification). Dashboard unchanged. |
| v1.3 | 2026-12-02 | CR-003: app becomes an installable PWA. Added: REQ-033, REQ-034, REQ-035, NFR-007, US-015; scope line "mobile app" stays out (PWA is the web app, not a store app). **Assumptions (Delivery Lead decision, to be confirmed by Andrew):** manifest name 5edma, ar/RTL, standalone, theme/background from design tokens; install on Android/desktop Chrome, Add to Home Screen on iOS; minimal service worker caching static assets + a localised offline fallback page only; Firestore/Auth/private data is never cached by the service worker (shared phones); taking attendance still needs a connection and the REQ-020 save-failure behaviour is unchanged; full offline attendance with sync is out of v0.1 (possible v1.1); logout still clears the session. (Offline parts superseded in v1.4 by CR-004.) |
| v1.5 | 2026-12-03 | CR-005: attendance screen redesigned, supersedes the CR-002 multi-select selector. Changed: REQ-016, 017, 018, 019, 020, 032, BR-04, US-010, US-011, Arabic summary item 5. Data model unchanged (one session per class × category × date, marks map member→bool); dashboard unchanged. **Assumptions (Delivery Lead decision, to be confirmed by Andrew):** (1) only a date picker at the top; each member row has one checkbox per category of the class (locale-sorted), checked = attended; (2) grid prefilled from saved sessions of all categories for the date; (3) on save, a category is written if it has at least one check or an existing session for that date; no empty session is created otherwise; (4) Save disabled when nothing to save; (5) unsaved-changes confirm on date change; CR-002 overwrite notice removed; (6) one atomic batch. |
| v1.6 | 2026-12-03 | CR-006: floating "Install app" button (extends CR-003). Added: REQ-045, REQ-046, US-018. **Assumptions (Delivery Lead decision, to be confirmed by Andrew):** button at the bottom corner on the logical end side (RTL-aware) on every screen, only when installable and not installed; Chromium uses beforeinstallprompt; iOS Safari opens an instruction dialog; hidden in standalone, after appinstalled, on non-installable browsers and in print; dismissal remembered 7 days per device; sits above sticky bottom bars (attendance Save). |
| v1.4 | 2026-12-02 | CR-004: offline use with automatic sync. Added: REQ-036…044, BR-11, BR-12, NFR-008, US-016, US-017. Changed: REQ-003, REQ-004, REQ-020, REQ-034, REQ-035, NFR-001, NFR-004, NFR-007, BR-04, scope "offline mode" moved in scope, Arabic summary item 9/10. **Assumptions (Delivery Lead decision, to be confirmed by Andrew):** (1) after one online login the installed app opens with no connection and offers read of classes/members/categories/dashboard from data already synced to the device; (2) offline writes: take attendance, add/rename/delete members, add/rename categories, create class (class rename/delete stay out of scope); (3) changes are queued on the device and sent automatically when online, no manual sync button; status shown: Online, Offline, "N changes waiting to sync", "All changes synced", plus a visible error when the server rejects a change; (4) sign-up and first login need a connection; logout clears local data and warns first if changes are unsynced, with cancel; (5) conflict policy last write wins per record, so two devices editing the same class × category × date session overwrite each other (accepted for v0.1); (6) device storage is a privacy change: data lives in the Firestore local cache, cleared on logout, a lost phone relies on the OS screen lock; this supersedes CR-003 "no private data cached" only in that private data may now be in the Firestore local cache; the service worker still never caches Firestore/Auth/API traffic or user data. |

---

## ملخص النطاق (للاعتماد)

<div dir="rtl">

**«خدمة» (5edma)** تطبيق ويب بسيط يساعد الخادم/الخادمة على تسجيل حضور وغياب المخدومين ومتابعته.

**ما يشمله الإصدار الأول (v0.1):**
1. إنشاء حساب للخادم وتسجيل الدخول والخروج بالبريد الإلكتروني وكلمة المرور.
2. إنشاء أسرة/فصل وعرض قائمة الفصول الخاصة بالخادم.
3. إضافة أسماء المخدومين في الفصل، وتعديل الاسم، والحذف.
4. إدارة فئات الحضور لكل فصل (مثل: القداس، التسبحة، درس الكتاب، الإيشارب).
5. أخذ الغياب: اختيار الفصل والتاريخ، ثم تظهر قائمة المخدومين وبجوار كل اسم خانة اختيار لكل فئة من فئات الفصل (علامة = حضر هذه الفئة)، مع إمكانية التعديل لاحقًا. (تعديل v1.5 بموجب CR-005: أُزيل اختيار الفئة من أعلى الشاشة، ويُحفظ الحضور لكل الفئات في عملية حفظ واحدة؛ هذا التعديل يحل محل تعديل v1.2 بموجب CR-002.)
6. لوحة متابعة: تصفية حسب الفترة الزمنية وفئة واحدة أو أكثر (تعديل v1.1 بموجب CR-001: الافتراضي «كل الفئات»، وتُحسب النسبة على مجموع جلسات الفئات المختارة)، وعرض عدد مرات الحضور ونسبته لكل مخدوم.
7. تصدير النتائج المعروضة كملف PDF عن طريق الطباعة من المتصفح.
8. واجهة بالعربية (الافتراضية، من اليمين لليسار) والإنجليزية.
9. (تعديل v1.3 بموجب CR-003) يمكن تثبيت التطبيق على الموبايل أو الكمبيوتر كتطبيق PWA، وتظهر صفحة تنبيه عند انقطاع الإنترنت؛ (تم تعديل هذا البند في v1.4 بموجب CR-004: يمكن الآن حفظ بيانات الخادم على الجهاز بعد أول تسجيل دخول).
10. (جديد v1.4 بموجب CR-004) **العمل بدون إنترنت:** بعد تسجيل الدخول مرة واحدة مع اتصال، يفتح التطبيق بدون إنترنت ويعرض الفصول والمخدومين والفئات واللوحة من البيانات المحفوظة على الجهاز، ويمكن أخذ الغياب وإضافة المخدومين وتعديل أسمائهم وحذفهم وإضافة الفئات وتعديلها وإنشاء فصل جديد. تُحفظ التغييرات على الجهاز وتُرسل تلقائيًا عند عودة الإنترنت، مع شريط حالة واضح (متصل / غير متصل / عدد التغييرات المنتظرة / تمت المزامنة / خطأ مزامنة). إنشاء الحساب وأول تسجيل دخول يحتاجان إنترنت. تسجيل الخروج يمسح البيانات من الجهاز ويحذّر أولًا إن وُجدت تغييرات لم تُرسل. إذا عدّل جهازان الجلسة نفسها يُعتمد آخر تعديل. البيانات على الهاتف تعتمد على قفل الشاشة؛ ننصح بتفعيله.
11. (جديد v1.6 بموجب CR-006) **زر «تثبيت التطبيق»:** يظهر زر عائم في أسفل الشاشة (في جهة النهاية) عندما يمكن تثبيت التطبيق ولم يُثبَّت بعد؛ على أندرويد والكمبيوتر يفتح نافذة التثبيت، وعلى آيفون يعرض خطوات «مشاركة ثم إضافة إلى الشاشة الرئيسية». يختفي بعد التثبيت أو داخل التطبيق المثبّت أو عند الطباعة، ويمكن إغلاقه فلا يظهر لمدة 7 أيام، ولا يغطي زر الحفظ.

**ما لا يشمله هذا الإصدار:** استعادة كلمة المرور، مشاركة الفصل بين أكثر من خادم، حساب مسؤول أو أمين خدمة، دخول أولياء الأمور أو المخدومين، بيانات للمخدوم غير الاسم، تعديل اسم الفصل أو حذفه، الإشعارات، تطبيق موبايل.

**الأمان:** لا يرى الخادم إلا الفصول التي أنشأها هو وبياناتها فقط.

</div>

---

## 1. Purpose and scope

Simple web app for a **single church** where a **servant** records attendance of served members per class, per category, per date, and reviews/prints a filtered summary. Glossary: `docs/glossary.md`.

**In scope (v0.1):** sign up / log in / log out; create and list own classes; members (name only) add/rename/delete; categories per class; take/edit attendance; dashboard with date-range + category filter and per-member counts/percentages; print-to-PDF of the filtered view; Arabic (default, RTL) + English.

**Out of scope (v0.1):** password reset; class sharing / join code (BA-01, dropped); privacy notice / consent checkbox (BA-02, dropped); special erasure workflow (BA-03, dropped); admin / service-secretary role; parent or member logins; multi-church; member fields other than name; class rename/delete; server-generated PDF; notifications; follow-up visits (الافتقاد); native mobile app; analytics; offline sign-up / first login; offline class rename/delete; conflict merging or manual conflict resolution; manual "Sync now" button. (Offline mode moved in scope in v1.4 by CR-004.)

## 2. Roles and permissions

Only role: **Servant (خادم/ة)** — any self-registered authenticated user. Unauthenticated visitors can only reach Login and Sign-up.

| Resource | Servant — own classes | Servant — other servants' classes | Visitor |
|----------|----------------------|-----------------------------------|---------|
| Class | C R | – | – |
| Member | C R U D | – | – |
| Category | C R U D | – | – |
| Attendance | C R U | – | – |
| Dashboard / PDF | R | – | – |

## 3. Functional requirements

Source codes: D-## = client-stated feature (discovery-brief / client-intake); AD = Andrew decision 2026-11-30 (project-state Approvals log). All are **Must** unless stated.

### 3.1 Authentication
| ID | Requirement | Pri | Source |
|----|-------------|-----|--------|
| REQ-001 | The system shall let a visitor create a servant account with email and password (password ≥ 8 characters). | Must | D-01 |
| REQ-002 | The system shall let a servant log in with email and password. | Must | D-01 |
| REQ-003 | The system shall let a logged-in servant log out from any app page; logout also clears locally stored data and is subject to REQ-041. (changed in v1.4 by CR-004) | Must | D-01, CR-004 |
| REQ-004 | The system shall redirect unauthenticated users who open any app page to the Login page; a servant with a valid stored session is not redirected when offline (REQ-036). (changed in v1.4 by CR-004) | Must | D-01, CR-004 |
| REQ-005 | The system shall show a localised error message for invalid credentials, an already-registered email, an invalid email format, or a too-short password, without revealing which of email/password was wrong on login. | Must | D-01 |

### 3.2 Classes
| ID | Requirement | Pri | Source |
|----|-------------|-----|--------|
| REQ-006 | The system shall let a servant create a class with a name (required, 1–60 characters, trimmed). | Must | D-02 |
| REQ-007 | The system shall show the servant a list of only the classes they created, sorted by name, with an empty state and a "Create class" action when there are none. | Must | D-02, AD |
| REQ-008 | The system shall deny (server-side) any read or write of a class, or its members, categories or attendance, by a servant who did not create that class. | Must | AD |

### 3.3 Members (مخدومين)
| ID | Requirement | Pri | Source |
|----|-------------|-----|--------|
| REQ-009 | The system shall let a servant add a member to a class with a name only (required, 1–80 characters, trimmed). | Must | D-03 |
| REQ-010 | The system shall list a class's members sorted alphabetically by name (locale-aware for Arabic). | Must | D-03 |
| REQ-011 | The system shall let a servant rename a member. | Must | D-03 |
| REQ-012 | The system shall let a servant delete a member after a confirmation prompt; the member's attendance records are deleted with them. | Must | D-03, BR-08 |

### 3.4 Categories (فئات)
| ID | Requirement | Pri | Source |
|----|-------------|-----|--------|
| REQ-013 | The system shall let a servant add a category to a class (name required, 1–40 characters, unique within the class, case-insensitive). | Must | D-04 |
| REQ-014 | The system shall let a servant rename a category, keeping its existing attendance records linked. | Must | D-04 |
| REQ-015 | The system shall let a servant delete a category after a confirmation prompt; the category's attendance records are deleted with it. | Must | D-04, BR-08 |

### 3.5 Attendance
| ID | Requirement | Pri | Source |
|----|-------------|-----|--------|
| REQ-016 | The system shall let a servant start attendance by choosing a class and a date (default = today; future dates not selectable). The attendance screen has no category selector at the top (the CR-002 multi-select selector is superseded). Save is disabled when there is nothing to save (REQ-018). (changed in v1.5 by CR-005; supersedes CR-002) | Must | D-04, CR-005 |
| REQ-017 | The system shall list all current members of the class; each member row shows the name and, beside/under it, one checkable control per category of the class (categories locale-sorted). Checked = attended that category; unchecked = absent for that category. (changed in v1.5 by CR-005; supersedes CR-002) | Must | D-04, CR-005 |
| REQ-018 | When the servant saves, the system shall write, for each category of the class, one session (class × category × date, marks map member→bool, unchecked = absent) if at least one member is checked for it OR a session already exists for that date (so unchecking everyone updates it to all-absent). A category with no checks and no existing session is not written. All writes are one atomic batch (all or nothing). Save is disabled when no member is checked for any category and no session exists for the date. (changed in v1.5 by CR-005; supersedes CR-002) | Must | D-04, CR-005 |
| REQ-019 | On load for the chosen class and date, the system shall prefill the grid from the saved sessions of every category of the class for that date (each category may have different marks per member), so the servant can edit and re-save (overwrite, no duplicates). Members with no saved mark show unchecked. (changed in v1.5 by CR-005; supersedes CR-002) | Must | D-04, CR-005 |
| REQ-020 | The system shall show a success message after saving. When online and the server rejects the save, nothing is saved (atomic batch) and the servant's checks and date stay on screen. When offline, the save shall succeed locally with the message "Saved on this device, waiting to sync" (the batch is queued as one unit, REQ-037). (changed in v1.2 by CR-002; offline behaviour changed in v1.4 by CR-004, replaces "save fails offline, marks kept") | Must | D-04, CR-002, CR-004 |
| REQ-021 | The system shall show a message linking to Members / Categories instead of the attendance list when the class has no members or no categories. | Must | D-04 |

### 3.6 Dashboard
| ID | Requirement | Pri | Source |
|----|-------------|-----|--------|
| REQ-022 | The system shall provide a dashboard per class with a date-range filter (From/To; default = first day of current month → today; From ≤ To enforced). | Must | D-05, D-06 |
| REQ-023 | The dashboard shall provide a multi-select category filter; with nothing selected it means "All categories" (default); the servant may select one or more categories. (changed in v1.1 by CR-001) | Must | D-07, CR-001 |
| REQ-024 | For the current filter, the dashboard shall show one row per member: name, present count, absent count, attendance % (BR-06), sorted by name; counts and % are computed over the sessions of all selected categories (union) in the date range. (changed in v1.1 by CR-001) | Must | D-05, CR-001 |
| REQ-025 | The dashboard shall show the number of saved sessions matching the filter (sessions of all selected categories in the date range). (changed in v1.1 by CR-001) | Must | D-05, CR-001 |
| REQ-026 | The dashboard shall show an empty state when no saved sessions match the filter. | Must | D-05 |

### 3.7 PDF export
| ID | Requirement | Pri | Source |
|----|-------------|-----|--------|
| REQ-027 | The dashboard shall provide an "Export PDF" button that opens the browser print dialog for the current filtered view (servant chooses "Save as PDF"). | Must | D-08 |
| REQ-028 | The print layout shall contain: app name, class name, category filter value (the names of the selected categories, or "All categories" when none is selected; changed in v1.1 by CR-001), date range, print date, and the member table; it shall hide navigation and buttons, follow the current UI language and direction, and repeat the table header on each page. | Must | D-08 |

### 3.8 Language
| ID | Requirement | Pri | Source |
|----|-------------|-----|--------|
| REQ-029 | The system shall display Arabic, right-to-left, by default on first visit. | Must | D-09 |
| REQ-030 | The system shall offer an Arabic/English switch on every page (including Login/Sign-up); English is left-to-right; the choice persists on that browser. | Must | D-09 |
| REQ-031 | The system shall show dates as DD/MM/YYYY and all numbers in Western digits (0–9) in both languages, UI and PDF. | Must | D-09, BR-09 |
| REQ-032 | On the attendance screen, the system shall warn about unsaved changes when the servant changes the date (or leaves the class) while checks are unsaved; confirming discards them, cancelling keeps the date and checks. The CR-002 overwrite notice is removed; saved state is shown in the grid itself (REQ-019). If the class has no categories or no members, the system shall show the existing empty-state message with a link to add them. (added in v1.2 by CR-002; changed in v1.5 by CR-005) | Must | CR-002, CR-005 |

### 3.9 PWA (added in v1.3 by CR-003)
| ID | Requirement | Pri | Source |
|----|-------------|-----|--------|
| REQ-033 | The system shall be installable as a PWA: a web app manifest (name "5edma", lang ar, dir rtl, display standalone, theme/background colours from the design tokens, 192/512 px and maskable icons) and a registered service worker, offering the install prompt on Android/desktop Chrome and working with "Add to Home Screen" on iOS Safari. | Must | CR-003 |
| REQ-034 | When the network is unavailable, the service worker shall serve a localised (ar/en) offline fallback page for page navigations; it shall cache only static assets and that page, and shall never cache Firestore/Auth requests, API responses or any private data (class, member, attendance). The offline fallback page is shown only when the app shell is not available (first visit offline, or no prior login); once the shell is cached REQ-040 applies. Private data may exist on the device only in the Firestore local cache (REQ-036, NFR-001), never in the service worker cache. (changed in v1.4 by CR-004; removed "attendance still requires a connection") | Must | CR-003, CR-004 |
| REQ-035 | When launched from the installed icon, the system shall open standalone in Arabic RTL by default (or the saved language, REQ-030), apply the auth rules (BR-01), keep logout clearing the session and local data (REQ-003, REQ-041), and pick up a newly deployed version on next online launch/reload without a manual cache clear. (changed in v1.4 by CR-004) | Must | CR-003, CR-004 |
| REQ-045 | The system shall show a floating "Install app" button (ar/en) at the bottom corner on the logical end side (right in LTR, left in RTL) on every screen, only while the app is installable and not installed. On Chromium it shall capture `beforeinstallprompt` and open the native install dialog on tap. It shall be hidden when running installed (display-mode: standalone or navigator.standalone), after `appinstalled`, on browsers that cannot install, and in print. The user can dismiss it; the dismissal is stored on the device and keeps it hidden for 7 days. It shall sit above any sticky bottom bar and never cover primary actions (e.g. the attendance Save bar). Logout need not clear the dismissal (no private data). | Should | CR-006 |
| REQ-046 | On iOS Safari, where no install prompt API exists, tapping the button shall open a dialog (ar/en) with the steps "Tap Share, then Add to Home Screen", closable by button, backdrop and Esc, with focus managed. | Should | CR-006 |

### 3.10 Offline and sync (added in v1.4 by CR-004)
| ID | Requirement | Pri | Source |
|----|-------------|-----|--------|
| REQ-036 | After the servant has logged in online at least once on the device, the system shall let them open the app with no connection and read, from data already synced to the device, their classes, members, categories, saved attendance sessions and the dashboard (including filters and print view). Data never synced to the device is not shown. | Must | CR-004 |
| REQ-037 | While offline, the system shall let the servant take and save attendance (REQ-016…019), add / rename / delete members (REQ-009, 011, 012), add / rename categories (REQ-013, 014), and create a class (REQ-006); each change is saved on the device immediately and queued, in the order made, and is visible in the app at once. Deleting a category is allowed offline with the same confirmation (REQ-015). | Must | CR-004 |
| REQ-038 | When the connection returns, the system shall send queued changes to the server automatically, in order, with no manual action; a multi-category attendance save (REQ-018) is sent as one atomic unit; sending shall survive closing and reopening the app. | Must | CR-004 |
| REQ-039 | The system shall show a persistent sync status on every app page with these states: "Online", "Offline", "N changes waiting to sync" (N = queued changes), "All changes synced" (shown briefly after the queue empties), and "Sync error" with a Details action when the server rejects a change (REQ-042). Text in ar/en. | Must | CR-004 |
| REQ-040 | The system shall load the app shell (pages, scripts, styles, localisation) from the device when offline for an installed or previously visited app, so that a logged-in servant reaches "My classes" with no connection. | Must | CR-004 |
| REQ-041 | On logout, the system shall delete all locally stored data (Firestore local cache, queued changes, auth session). If unsynced changes exist and the device is online, it shall first try to send them; if changes remain unsent (offline or rejected) it shall warn "N changes have not been synced and will be lost" and let the servant cancel (stay logged in) or confirm. | Must | CR-004 |
| REQ-042 | If the server rejects a queued change (e.g. permission denied, class deleted elsewhere, invalid data), the system shall mark it failed, keep it visible in a list with a localised reason, keep syncing the remaining changes, and let the servant retry or discard the failed change. A failed change is never dropped silently. | Must | CR-004 |
| REQ-043 | The system shall resolve conflicts by last write wins per record (BR-12): the most recent sync to reach the server overwrites the stored values; no merge and no conflict prompt. | Must | CR-004 |
| REQ-044 | The system shall require a connection for sign-up and for the first login on a device, and shall show a localised "Connection needed" message if attempted offline. | Must | CR-004 |

## 4. Non-functional requirements

| ID | Requirement |
|----|-------------|
| NFR-001 Security | Agency baseline: OWASP ASVS L2 (applicable controls); Firebase Auth; Firestore rules least-privilege — every document readable/writable only by the class owner (REQ-008), verified by rules unit tests; HTTPS only; no secrets in repo; dependency audit (`npm audit`) with no high/critical findings before release. No extra safeguards beyond this (AD). **Device storage note (CR-004):** from v1.4 class, member and attendance data is stored on the device in the Firestore local cache (IndexedDB) so the app works offline. It is cleared on logout (REQ-041); it is not encrypted by the app; a lost or shared phone relies on the OS screen lock, and servants are advised to enable it. Offline queued changes are still checked by server rules on sync (REQ-008). The service worker never caches Firestore/Auth/API traffic or user data. (changed in v1.4 by CR-004) |
| NFR-002 Localisation / RTL | 100% of UI strings come from ar/en message files (no hard-coded text); layout uses logical (start/end) CSS so it mirrors correctly; mixed Arabic/English names render correctly. |
| NFR-003 Mobile-friendly | Fully usable at 360 px width without horizontal scrolling (except the dashboard table, which may scroll inside its container); touch targets ≥ 44×44 px. Attendance screen is the primary mobile flow. |
| NFR-004 Performance | On a mid-range Android over 4G: any page interactive < 2 s after first load; attendance save < 2 s for a class of 100 members; dashboard result < 3 s for 1 year of data (100 members, 10 categories). Offline: app opens and an offline attendance save completes < 2 s on the same device; queued changes sync within 30 s of the connection returning (100 members, up to 50 queued changes). (changed in v1.4 by CR-004) |
| NFR-005 Browsers | Latest 2 versions of Chrome (Android/desktop), Safari (iOS/macOS), Edge, Firefox, Samsung Internet. |
| NFR-006 Accessibility | Basic WCAG 2.2 AA: labelled form fields, text contrast ≥ 4.5:1, keyboard-operable controls, visible focus. |
| NFR-007 PWA (CR-003) | Installable per Chrome criteria (Lighthouse PWA installable check passes); service worker scope limited to static assets + app shell + offline page, no private data in Cache Storage (private data only in the Firestore local cache, NFR-001); stale-version risk handled by versioned cache and update on next online load. (changed in v1.4 by CR-004: offline write/sync now in scope, see NFR-008) |
| NFR-008 Offline (CR-004) | Offline persistence must work on Chrome/Edge/Samsung Internet (Android, desktop) and Safari iOS 16.4+ installed PWA; single-tab persistence is acceptable; where the browser cannot persist (e.g. private mode), the app shows a notice that offline use is unavailable. Local cache size must support 1 year of data for a 100-member class with 10 categories. Status indicator meets NFR-006 (text, not colour only). |

## 5. Business rules

| ID | Rule |
|----|------|
| BR-01 | Only authenticated servants use the app; only Login and Sign-up are public. |
| BR-02 | A class belongs to the servant who created it; only that servant can see or change it and its data. |
| BR-03 | Category names are unique within a class (case-insensitive, trimmed). Member names need not be unique. |
| BR-04 | One attendance record per member × category × date; re-saving overwrites. Marks are per category (each category has its own checks). A save writes, in one atomic batch, every category that has at least one check or an existing session for that date; categories with neither are not written, so dashboard percentages are not diluted. (changed in v1.5 by CR-005, supersedes CR-002 "same marks to each selected category"; offline: queued as one unit, v1.4 CR-004) |
| BR-05 | On save, unmarked members are absent. An unsaved session creates no records and does not count. |
| BR-06 | Attendance % = present ÷ (present + absent) records of that member within the filter (with several categories selected: over the union of their sessions in the date range; changed in v1.1 by CR-001), rounded to a whole number; shown as "–" if the member has no records. (A member added later has no records for earlier sessions, so they are not penalised.) |
| BR-07 | Future dates cannot be recorded; past dates can be recorded or edited. |
| BR-08 | Deleting a member or a category deletes its attendance records (after confirmation). |
| BR-09 | Dates are in Africa/Cairo time; Western digits everywhere. |
| BR-10 | Members store name only. |
| BR-11 | Offline changes are stored on the device and are only "saved" on the server once synced; until then they count in the local dashboard and lists. Logout deletes unsynced changes (after warning). (CR-004) |
| BR-12 | Conflicts: last write wins per record. An attendance session is one class × category × date, so two devices editing the same session overwrite each other and the last one synced stays; accepted for v0.1. (CR-004) |

## 6. Data dictionary (logical)

Physical Firestore structure is for the architect to decide.

| Entity | Field | Type | Req. | Validation | Example |
|--------|-------|------|------|------------|---------|
| Servant | uid | string (Firebase Auth) | Y | system | `k3Jd…` |
| | email | string | Y | valid email, unique | `servant@example.com` |
| | password | (Firebase Auth only, never stored by app) | Y | ≥ 8 chars | – |
| Class | id | string | Y | system | `c_01` |
| | name | string | Y | 1–60 chars, trimmed | `أسرة القديس مارمرقس` |
| | ownerUid | string | Y | = creator uid, immutable | `k3Jd…` |
| | createdAt | timestamp | Y | system | 2026-12-01T18:00Z |
| Member | id | string | Y | system | `m_07` |
| | classId | string | Y | existing own class | `c_01` |
| | name | string | Y | 1–80 chars, trimmed | `مينا عادل` |
| | createdAt | timestamp | Y | system | |
| Category | id | string | Y | system | `cat_02` |
| | classId | string | Y | existing own class | `c_01` |
| | name | string | Y | 1–40 chars, unique in class | `التسبحة` |
| Attendance record | classId / categoryId / memberId | string | Y | must belong to same own class | |
| | date | date `YYYY-MM-DD` | Y | ≤ today (Africa/Cairo) | 2026-12-04 |
| | present | boolean | Y | true = present, false = absent | true |
| | updatedAt | timestamp | Y | system | |

## 7. External interfaces
- **Firebase Authentication** (email/password) — account creation, login, logout.
- **Cloud Firestore** — all app data; access governed by security rules (NFR-001).
- **Browser print (window.print)** — PDF export; no server PDF service.
- Firestore offline persistence (local cache + write queue) and service worker app shell (CR-004).
- Notifications: none in v0.1.

## 8. Traceability

SCR / TASK / TC columns are filled by design, architecture and QA.

| REQ | US | SCR | TASK | TC |
|-----|----|-----|------|----|
| REQ-001 | US-001 | SCR-001 | | TC-001, TC-003, TC-005 |
| REQ-002 | US-002 | SCR-001 | | TC-006, TC-009 |
| REQ-003 | US-003 | Header (SCR-002…005) | | TC-010 (v0.2: TC-105, TC-106, TC-107) |
| REQ-004 | US-002 | SCR-001 (redirect) | | TC-008 (v0.2: TC-113) |
| REQ-005 | US-001, US-002 | SCR-001 | | TC-002, TC-003, TC-004, TC-007, TC-056 |
| REQ-006 | US-004 | SCR-002 | | TC-011, TC-012, TC-013, TC-090 |
| REQ-007 | US-005 | SCR-002 | | TC-014, TC-015, TC-090 |
| REQ-008 | US-005 | SCR-003 (not-found state) | | TC-016, TC-017, TC-018, TC-063, TC-091, TC-092 |
| REQ-009 | US-006 | SCR-003 | | TC-019, TC-020, TC-021, TC-022 |
| REQ-010 | US-006 | SCR-003 | | TC-019 |
| REQ-011 | US-007 | SCR-003 | | TC-023 |
| REQ-012 | US-007 | SCR-003 | | TC-024, TC-025 |
| REQ-013 | US-008 | SCR-003 | | TC-026, TC-027, TC-028 |
| REQ-014 | US-009 | SCR-003 | | TC-029 |
| REQ-015 | US-009 | SCR-003 | | TC-030 |
| REQ-016 | US-010 | SCR-004 | | TC-031, TC-032, TC-033, TC-038, TC-068 (rewritten for CR-005) |
| REQ-017 | US-010, US-011 | SCR-004 | | TC-031, TC-032, TC-068, TC-070, TC-074 (rewritten for CR-005) |
| REQ-018 | US-010 | SCR-004 | | TC-031, TC-039, TC-040, TC-069, TC-071, TC-072, TC-073, TC-075 (rewritten for CR-005) |
| REQ-019 | US-011 | SCR-004 | | TC-036, TC-037, TC-070 (rewritten for CR-005) |
| REQ-020 | US-010 | SCR-004 | | TC-031, TC-035, TC-056, TC-073 (v0.2: TC-096; TC-035 and TC-056 superseded in v0.2) |
| REQ-032 | US-010, US-011 | SCR-004 | | TC-034, TC-038, TC-068 (CR-002 overwrite-notice TCs removed) |
| REQ-021 | US-010 | SCR-004 | | TC-034 |
| REQ-022 | US-012 | SCR-005 | | TC-041, TC-045 |
| REQ-023 | US-012 | SCR-005 | | TC-041, TC-064, TC-065, TC-066 |
| REQ-024 | US-012 | SCR-005 | | TC-042, TC-043, TC-044, TC-047, TC-064, TC-065 |
| REQ-025 | US-012 | SCR-005 | | TC-042, TC-064, TC-066 |
| REQ-026 | US-012 | SCR-005 | | TC-046 |
| REQ-027 | US-013 | SCR-005 | | TC-048 |
| REQ-028 | US-013 | SCR-006 | | TC-048, TC-049, TC-050, TC-067 |
| REQ-029 | US-014 | All (header) | | TC-051 |
| REQ-030 | US-014 | All (header) | | TC-052 |
| REQ-031 | US-014 | All, SCR-006 | | TC-053 |
| REQ-033 | US-015 | | | TC-076, TC-083 |
| REQ-034 | US-015 | | | TC-079, TC-080, TC-083 (v0.2: TC-102) |
| REQ-035 | US-015 | | | TC-077, TC-078, TC-081, TC-082 (v0.2: TC-107) |
| REQ-045 | US-018 | | | TC-084, TC-086, TC-087, TC-088, TC-089 |
| REQ-046 | US-018 | | | TC-085 |
| REQ-036 | US-016 | | | v0.2 only: TC-094, TC-095, TC-103 |
| REQ-037 | US-016, US-017 | | | v0.2 only: TC-096, TC-098, TC-099 |
| REQ-038 | US-016, US-017 | | | v0.2 only: TC-096, TC-097, TC-100 |
| REQ-039 | US-017 | | | v0.2 only: TC-104 |
| REQ-040 | US-016 | | | v0.2 only: TC-094, TC-102 |
| REQ-041 | US-017 | | | v0.2 only: TC-105, TC-106, TC-107 |
| REQ-042 | US-017 | | | v0.2 only: TC-108 |
| REQ-043 | US-017 | | | v0.2 only: TC-109, TC-110 |
| REQ-044 | US-016 | | | v0.2 only: TC-101 (NFR-008: TC-111, TC-112) |

CR-005 changes REQ-016…020, REQ-032, BR-04 (US-010, US-011) and supersedes CR-002; it also affects the TASK(s) and TCs for the attendance screen (architect and QA to update).

CR-004 also changes REQ-003 (US-003), REQ-004 (US-002), REQ-020 (US-010), REQ-034 (US-015): existing TCs TC-010, TC-008, TC-035/TC-056 and the REQ-034 offline TCs need update.

Client features → REQ: D-01 → REQ-001…005 · D-02 → REQ-006…008 · D-03 → REQ-009…012 · D-04 → REQ-013…021 · D-05/06/07 → REQ-022…026 · D-08 → REQ-027…028 · D-09 → REQ-029…031 · D-10 (design) → handled by ux-ui-designer, NFR-002/003/006.

## 9. Open questions (non-blocking — defaults applied)

| # | Question | Owner | Default if unanswered |
|---|----------|-------|-----------------------|
| OQ-1 | Add "Forgot password" (Firebase built-in, ~2 h)? Without it a servant who forgets the password is locked out. *Suggestion → needs approval.* | Andrew | Out of v0.1. |
| OQ-2 | Rename / delete a class? Not in the stated scope; a typo in a class name cannot be fixed. *Suggestion → needs approval.* | Andrew | Out of v0.1. |
| OQ-3 | Deleting a member or category also deletes its attendance history (BR-08) — OK? | Andrew | Yes, cascade delete after confirmation. |
| OQ-4 (CR-004) | Offline category/member delete cascades attendance (BR-08); attendance added by another device meanwhile is removed on sync. Allow offline delete? | Andrew | Yes, allowed (REQ-037). |
| OQ-5 (CR-004) | Last write wins can silently lose attendance edited on two phones. Accept for v0.1? Alternative (needs CR): merge or conflict prompt. | Andrew | Accept (BR-12). |
| OQ-6 (CR-004) | Data on the phone is not encrypted; a lost phone relies on the screen lock. Accept, or require more protection (needs CR)? | Andrew | Accept; advise screen lock. |
| OQ-7 (CR-004) | Logout with unsynced changes: discard after warning (assumed) or block logout until synced? | Andrew | Warn, allow discard. |
| OQ-8 (CR-004) | Offline persistence is single-tab, and unsupported on iOS below 16.4 and in private mode. OK? Effort/price impact of CR-004 not assessed (needs account-manager). | Andrew | Accept. |
