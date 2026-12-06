# Changelog

Format: Keep a Changelog. Versioning: SemVer. Status: draft; nothing in this file has been run, tested or released yet.

## [Unreleased]
- Offline-first with automatic sync (CR-004, ADR-002, TASK-014 to TASK-024): planned for v0.2, to be developed on a branch.

## [0.1.1] - pending verification and release date

Bug-fix release (QA register `docs/06-qa/bugs.md`). Code written without a shell: lint, typecheck, tests and build are pending.

### Fixed
- BUG-001: leaving the attendance screen with unsaved marks (header or back link, Log out, browser Back, reload, tab close) now asks first (REQ-032).
- BUG-011: the iOS install-instructions dialog closes on a backdrop tap, Esc and the Close button; focus returns to the Install button (REQ-046).
- BUG-003: back links on the class sub-pages say "Back to class" and go to the class hub.
- BUG-004: a timed-out attendance save no longer claims "Not saved": it says the save could not be confirmed, keeps the marks and refreshes the saved state when the connection returns.
- BUG-005: typing a date by hand no longer fires while the year is partial; dates before 2020-01-01 are not accepted on the attendance and dashboard date fields.
- BUG-006: CI also runs on pushes to `master`.
- BUG-008: Log out does a full page load of `/login`, so no in-memory data of the previous user survives.
- BUG-009: the selected date is also shown as DD/MM/YYYY with 0-9 under the date fields (attendance, dashboard From/To).
- BUG-010: the service worker cache name is versioned per build (`/sw.js?v=<build id>`); old `5edma-*` caches are deleted on activate.

### Changed
- BUG-002 (partial, temporary): while the browser is offline, create class, add/rename/delete member and category are disabled with a "You're offline" message, and these writes fail with a connection error after 15 s instead of hanging. Replaced by the offline work in v0.2.

### Open
- BUG-007 (no App Check): needs Andrew's decision, see handover section 8.
- BUG-012 (npm audit highs): commands documented in the dev-log; Andrew runs them.

## [0.1.0] - pending release date

### Added
- Email/password sign-up, login and logout; owner-only Firestore rules with default deny and rules tests (TASK-003, TASK-004).
- Classes: create and list; class hub (TASK-005).
- Members: add, rename, delete with cascade after confirmation (TASK-006).
- Categories: add, rename, delete with cascade after confirmation (TASK-007).
- Attendance and dashboard with PDF export through the browser print stylesheet (TASK-008 to TASK-011).
- Arabic (default, RTL) and English UI, Cairo font (TASK-002, TASK-012).
- CR-003: installable PWA: manifest, icons, minimal service worker (static assets and offline page only), no private data cached.
- CR-006: floating "Install app" button; on iOS Safari it shows Add to Home Screen steps (ar/en).
- Security headers and CSP in `next.config.ts`; CI workflow; deploy checklist (TASK-013).

### Changed
- CR-001: dashboard category filter is multi-select; nothing selected means all categories; percentages are computed over the union of selected categories; the print header lists the selected categories.
- CR-002: attendance multi-category selector (superseded by CR-005).
- CR-005: attendance grid shows one checkbox per category beside each name; no category selector at the top; one atomic save; Save disabled when nothing to save; unsaved-changes warning on date change.
- TASK-019: fixed class URLs `/class?c=<id>`; the old `src/app/(app)/classes/[classId]/` route is to be deleted (checked by TC-092).
- TASK-012: RTL, mobile and accessibility polish (long-name wrapping, stacked inline rename on small screens, dialog scrolling).

### Known limitations
- Saving needs a connection (offline planned for v0.2); no password reset; classes cannot be renamed or deleted; 500-member cap per session.

### Verification status
- Pending: lint, typecheck, unit tests, rules tests, build and audit have not been run for this version. Real-device checks pending.
