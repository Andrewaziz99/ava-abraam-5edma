# 5edma — Software Requirements Specification (SRS)

Version: **v1.2** · Date: 2026-12-02 · Release target: v0.1 (~2026-12-05) · Status: v1.0 signed off 2026-11-30; v1.1 (CR-001) and v1.2 (CR-002) pending Andrew confirmation of assumptions

| Version | Date | Change |
|---------|------|--------|
| v1.0 | 2026-11-30 | First version. Scope per Andrew's decisions of 2026-11-30 (single church, servant-only role, BA-01/02/03 dropped). |
| v1.1 | 2026-12-02 | CR-001: dashboard category filter becomes multi-select. Changed: REQ-023, REQ-024, REQ-025, REQ-028, BR-06 (union), US-012, US-013. Attendance taking unchanged. **Assumption (Delivery Lead decision, to be confirmed by Andrew):** nothing selected = "All categories"; stats computed over the union of sessions of the selected categories; session count = sessions in the selection. |
| v1.2 | 2026-12-02 | CR-002: attendance category control becomes multi-select. Changed: REQ-016, REQ-018, REQ-019, REQ-020, REQ-021 (unchanged text, noted), BR-04, BR-05 (unchanged); added REQ-032; US-010, US-011. Data model unchanged (one session per class × category × date). **Assumptions (Delivery Lead decision, to be confirmed by Andrew):** one marks set is applied to every selected category; save is one atomic batch (all or nothing); re-save overwrites only the selected categories; with several categories selected and differing saved marks, starting marks are all-absent plus an overwrite notice (simplification). Dashboard unchanged. |

---

## ملخص النطاق (للاعتماد)

<div dir="rtl">

**«خدمة» (5edma)** تطبيق ويب بسيط يساعد الخادم/الخادمة على تسجيل حضور وغياب المخدومين ومتابعته.

**ما يشمله الإصدار الأول (v0.1):**
1. إنشاء حساب للخادم وتسجيل الدخول والخروج بالبريد الإلكتروني وكلمة المرور.
2. إنشاء أسرة/فصل وعرض قائمة الفصول الخاصة بالخادم.
3. إضافة أسماء المخدومين في الفصل، وتعديل الاسم، والحذف.
4. إدارة فئات الحضور لكل فصل (مثل: القداس، التسبحة، درس الكتاب، الإيشارب).
5. أخذ الغياب: اختيار الفصل والفئة والتاريخ، ثم تحديد حاضر/غائب لكل مخدوم، مع إمكانية التعديل لاحقًا (تعديل v1.2 بموجب CR-002: يمكن اختيار أكثر من فئة أثناء أخذ الغياب، فيُسجَّل الحضور نفسه لكل الفئات المختارة في عملية حفظ واحدة).
6. لوحة متابعة: تصفية حسب الفترة الزمنية وفئة واحدة أو أكثر (تعديل v1.1 بموجب CR-001: الافتراضي «كل الفئات»، وتُحسب النسبة على مجموع جلسات الفئات المختارة)، وعرض عدد مرات الحضور ونسبته لكل مخدوم.
7. تصدير النتائج المعروضة كملف PDF عن طريق الطباعة من المتصفح.
8. واجهة بالعربية (الافتراضية، من اليمين لليسار) والإنجليزية.

**ما لا يشمله هذا الإصدار:** استعادة كلمة المرور، مشاركة الفصل بين أكثر من خادم، حساب مسؤول أو أمين خدمة، دخول أولياء الأمور أو المخدومين، بيانات للمخدوم غير الاسم، تعديل اسم الفصل أو حذفه، الإشعارات، تطبيق موبايل.

**الأمان:** لا يرى الخادم إلا الفصول التي أنشأها هو وبياناتها فقط.

</div>

---

## 1. Purpose and scope

Simple web app for a **single church** where a **servant** records attendance of served members per class, per category, per date, and reviews/prints a filtered summary. Glossary: `docs/glossary.md`.

**In scope (v0.1):** sign up / log in / log out; create and list own classes; members (name only) add/rename/delete; categories per class; take/edit attendance; dashboard with date-range + category filter and per-member counts/percentages; print-to-PDF of the filtered view; Arabic (default, RTL) + English.

**Out of scope (v0.1):** password reset; class sharing / join code (BA-01, dropped); privacy notice / consent checkbox (BA-02, dropped); special erasure workflow (BA-03, dropped); admin / service-secretary role; parent or member logins; multi-church; member fields other than name; class rename/delete; server-generated PDF; notifications; follow-up visits (الافتقاد); native mobile app; offline mode; analytics.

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
| REQ-003 | The system shall let a logged-in servant log out from any app page. | Must | D-01 |
| REQ-004 | The system shall redirect unauthenticated users who open any app page to the Login page. | Must | D-01 |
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
| REQ-016 | The system shall let a servant start attendance by choosing a class, one or more categories of that class (multi-select; at least one required, Save disabled otherwise), and a date (default = today; future dates not selectable). (changed in v1.2 by CR-002) | Must | D-04, CR-002 |
| REQ-017 | The system shall list all current members of the class, each with a present/absent toggle, all defaulting to absent for a new session, or when several categories are selected and their saved marks differ or any is unsaved (nothing pre-filled). (changed in v1.2 by CR-002) | Must | D-04, CR-002 |
| REQ-018 | When the servant saves, the system shall store exactly one record per member × category × date for every selected category, using the same marks set, with unmarked members stored as absent; all sessions are written in one atomic batch (all or nothing). (changed in v1.2 by CR-002) | Must | D-04, CR-002 |
| REQ-019 | When exactly one category is selected and a session exists for that class + category + date, the system shall load its saved values so the servant can edit and re-save them (overwrite, no duplicates). When several categories are selected, re-saving shall overwrite only the sessions of the selected categories. (changed in v1.2 by CR-002) | Must | D-04, CR-002 |
| REQ-020 | The system shall show a success message after saving and an error message if saving fails; on failure nothing is saved (atomic batch) and the servant's marks and selection stay on screen. (changed in v1.2 by CR-002) | Must | D-04, CR-002 |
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
| REQ-032 | On the attendance screen, if any selected category already has a saved session for the chosen date, the system shall show a notice that saving will overwrite it; and it shall warn about unsaved changes when the servant changes the category selection, date or class with unsaved marks. (added in v1.2 by CR-002) | Must | CR-002 |

## 4. Non-functional requirements

| ID | Requirement |
|----|-------------|
| NFR-001 Security | Agency baseline: OWASP ASVS L2 (applicable controls); Firebase Auth; Firestore rules least-privilege — every document readable/writable only by the class owner (REQ-008), verified by rules unit tests; HTTPS only; no secrets in repo; dependency audit (`npm audit`) with no high/critical findings before release. No extra safeguards beyond this (AD). |
| NFR-002 Localisation / RTL | 100% of UI strings come from ar/en message files (no hard-coded text); layout uses logical (start/end) CSS so it mirrors correctly; mixed Arabic/English names render correctly. |
| NFR-003 Mobile-friendly | Fully usable at 360 px width without horizontal scrolling (except the dashboard table, which may scroll inside its container); touch targets ≥ 44×44 px. Attendance screen is the primary mobile flow. |
| NFR-004 Performance | On a mid-range Android over 4G: any page interactive < 2 s after first load; attendance save < 2 s for a class of 100 members; dashboard result < 3 s for 1 year of data (100 members, 10 categories). |
| NFR-005 Browsers | Latest 2 versions of Chrome (Android/desktop), Safari (iOS/macOS), Edge, Firefox, Samsung Internet. |
| NFR-006 Accessibility | Basic WCAG 2.2 AA: labelled form fields, text contrast ≥ 4.5:1, keyboard-operable controls, visible focus. |

## 5. Business rules

| ID | Rule |
|----|------|
| BR-01 | Only authenticated servants use the app; only Login and Sign-up are public. |
| BR-02 | A class belongs to the servant who created it; only that servant can see or change it and its data. |
| BR-03 | Category names are unique within a class (case-insensitive, trimmed). Member names need not be unique. |
| BR-04 | One attendance record per member × category × date; re-saving overwrites. Saving with several categories selected writes the same marks to each selected category in one atomic batch and overwrites only those categories. (changed in v1.2 by CR-002) |
| BR-05 | On save, unmarked members are absent. An unsaved session creates no records and does not count. |
| BR-06 | Attendance % = present ÷ (present + absent) records of that member within the filter (with several categories selected: over the union of their sessions in the date range; changed in v1.1 by CR-001), rounded to a whole number; shown as "–" if the member has no records. (A member added later has no records for earlier sessions, so they are not penalised.) |
| BR-07 | Future dates cannot be recorded; past dates can be recorded or edited. |
| BR-08 | Deleting a member or a category deletes its attendance records (after confirmation). |
| BR-09 | Dates are in Africa/Cairo time; Western digits everywhere. |
| BR-10 | Members store name only. |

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
- Notifications: none in v0.1.

## 8. Traceability

SCR / TASK / TC columns are filled by design, architecture and QA.

| REQ | US | SCR | TASK | TC |
|-----|----|-----|------|----|
| REQ-001 | US-001 | SCR-001 | | TC-001, TC-003, TC-005 |
| REQ-002 | US-002 | SCR-001 | | TC-006, TC-009 |
| REQ-003 | US-003 | Header (SCR-002…005) | | TC-010 |
| REQ-004 | US-002 | SCR-001 (redirect) | | TC-008 |
| REQ-005 | US-001, US-002 | SCR-001 | | TC-002, TC-003, TC-004, TC-007, TC-056 |
| REQ-006 | US-004 | SCR-002 | | TC-011, TC-012, TC-013 |
| REQ-007 | US-005 | SCR-002 | | TC-014, TC-015 |
| REQ-008 | US-005 | SCR-003 (not-found state) | | TC-016, TC-017, TC-018, TC-063 |
| REQ-009 | US-006 | SCR-003 | | TC-019, TC-020, TC-021, TC-022 |
| REQ-010 | US-006 | SCR-003 | | TC-019 |
| REQ-011 | US-007 | SCR-003 | | TC-023 |
| REQ-012 | US-007 | SCR-003 | | TC-024, TC-025 |
| REQ-013 | US-008 | SCR-003 | | TC-026, TC-027, TC-028 |
| REQ-014 | US-009 | SCR-003 | | TC-029 |
| REQ-015 | US-009 | SCR-003 | | TC-030 |
| REQ-016 | US-010 | SCR-004 | | TC-031, TC-032, TC-033, TC-038 (CR-002: new TCs needed) |
| REQ-017 | US-010, US-011 | SCR-004 | | TC-032 (CR-002: new TC needed) |
| REQ-018 | US-010 | SCR-004 | | TC-031, TC-039, TC-040 (CR-002: new TCs needed) |
| REQ-019 | US-011 | SCR-004 | | TC-036, TC-037 (CR-002: new TCs needed) |
| REQ-020 | US-010 | SCR-004 | | TC-031, TC-035, TC-056 (CR-002: new TC needed) |
| REQ-032 | US-010, US-011 | SCR-004 | | CR-002: new TCs needed |
| REQ-021 | US-010 | SCR-004 | | TC-034 |
| REQ-022 | US-012 | SCR-005 | | TC-041, TC-045 |
| REQ-023 | US-012 | SCR-005 | | TC-041 (CR-001: new TCs needed) |
| REQ-024 | US-012 | SCR-005 | | TC-042, TC-043, TC-044, TC-047 (CR-001: new TCs needed) |
| REQ-025 | US-012 | SCR-005 | | TC-042 (CR-001: new TCs needed) |
| REQ-026 | US-012 | SCR-005 | | TC-046 |
| REQ-027 | US-013 | SCR-005 | | TC-048 |
| REQ-028 | US-013 | SCR-006 | | TC-048, TC-049, TC-050 (CR-001: new TC needed) |
| REQ-029 | US-014 | All (header) | | TC-051 |
| REQ-030 | US-014 | All (header) | | TC-052 |
| REQ-031 | US-014 | All, SCR-006 | | TC-053 |

Client features → REQ: D-01 → REQ-001…005 · D-02 → REQ-006…008 · D-03 → REQ-009…012 · D-04 → REQ-013…021 · D-05/06/07 → REQ-022…026 · D-08 → REQ-027…028 · D-09 → REQ-029…031 · D-10 (design) → handled by ux-ui-designer, NFR-002/003/006.

## 9. Open questions (non-blocking — defaults applied)

| # | Question | Owner | Default if unanswered |
|---|----------|-------|-----------------------|
| OQ-1 | Add "Forgot password" (Firebase built-in, ~2 h)? Without it a servant who forgets the password is locked out. *Suggestion → needs approval.* | Andrew | Out of v0.1. |
| OQ-2 | Rename / delete a class? Not in the stated scope; a typo in a class name cannot be fixed. *Suggestion → needs approval.* | Andrew | Out of v0.1. |
| OQ-3 | Deleting a member or category also deletes its attendance history (BR-08) — OK? | Andrew | Yes, cascade delete after confirmation. |
