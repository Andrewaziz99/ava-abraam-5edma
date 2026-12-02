# 5edma — User Stories (v1.0, 2026-11-30)

Role: **Servant** (only role). All stories Must, release v0.1. Estimates: see `docs/01-sales/estimate.md` (thin MVP). REQ/BR refs → `srs.md`.

Common edge cases for every screen (tested once per screen): Arabic RTL and English LTR; very long name (truncates with ellipsis, full text on wrap/tooltip); network error shows a localised message and keeps entered data; 360 px width.

---

## Epic A — Account

**US-001** · As a servant, I want to create an account, so that I can keep my classes' attendance. [REQ-001, REQ-005]
```
Scenario: Successful sign up
  Given I am on Sign-up
  When I enter a valid new email and an 8+ character password and submit
  Then my account is created and I land on "My classes" (empty state)
Scenario: Email already used
  Given an account exists for "a@x.com"
  When I sign up with "a@x.com"
  Then I see "This email is already registered" and stay on Sign-up
Scenario: Short password
  When I submit a 7-character password
  Then I see a password-length error and no account is created
```

**US-002** · As a servant, I want to log in, so that I can reach my classes. [REQ-002, REQ-004, REQ-005]
```
Scenario: Valid login
  Given I have an account
  When I enter correct email and password
  Then I land on "My classes"
Scenario: Wrong credentials
  When I enter a wrong password
  Then I see "Incorrect email or password" (no hint which one is wrong)
Scenario: Protected page
  Given I am logged out
  When I open any app URL (e.g. /classes)
  Then I am redirected to Login
```

**US-003** · As a servant, I want to log out, so that others on this device cannot see my data. [REQ-003]
```
Scenario: Log out
  Given I am logged in on any app page
  When I tap "Log out"
  Then I am on Login and pressing Back does not show app data
```

## Epic B — Classes

**US-004** · As a servant, I want to create a class, so that I can register its members. [REQ-006]
```
Scenario: Create class
  Given I am on "My classes"
  When I create a class named "أسرة مارمرقس"
  Then it appears in my list and opens its page
Scenario: Empty / blank name
  When I submit an empty or spaces-only name
  Then I see "Name is required" and nothing is created
Scenario: Too long
  When I enter 61 characters
  Then I see a max-length error
```

**US-005** · As a servant, I want to see only my classes, so that I find mine quickly and others can't see them. [REQ-007, REQ-008]
```
Scenario: List own classes
  Given I created classes "B" and "A" and servant S2 created "C"
  When I open "My classes"
  Then I see "A", "B" in that order and not "C"
Scenario: Empty state
  Given I have no classes
  Then I see an empty message and a "Create class" button
Scenario: Direct access blocked
  Given servant S2 owns class "C"
  When I open the URL of class "C" (or call Firestore for it directly)
  Then access is denied and no data of "C" is shown
```

## Epic C — Members

**US-006** · As a servant, I want to add members by name, so that I can take their attendance. [REQ-009, REQ-010]
```
Scenario: Add member
  Given class "A" is open on Members
  When I add "مينا عادل"
  Then it appears in the list, sorted alphabetically
Scenario: Duplicate name allowed
  When I add a second "مينا عادل"
  Then both appear
Scenario: Blank name
  When I submit an empty name
  Then I see "Name is required"
Scenario: Empty state
  Given the class has no members
  Then I see an empty message with an "Add member" action
```

**US-007** · As a servant, I want to rename or delete a member, so that the list stays correct. [REQ-011, REQ-012]
```
Scenario: Rename
  When I rename "مينا" to "مينا عادل" and save
  Then the new name shows in Members, Attendance and Dashboard
Scenario: Delete with confirmation
  Given "مينا" has attendance records
  When I tap Delete and confirm
  Then "مينا" is removed and no longer appears in Attendance or Dashboard
Scenario: Cancel delete
  When I tap Delete and cancel
  Then nothing changes
```

## Epic D — Categories

**US-008** · As a servant, I want to define attendance categories for my class, so that I can track القداس, التسبحة, etc. separately. [REQ-013]
```
Scenario: Add category
  Given class "A" has no categories
  When I add "القداس"
  Then "القداس" appears in the category list and in the Attendance category picker
Scenario: Duplicate
  Given "التسبحة" exists
  When I add " التسبحة " (or different case in English, e.g. "liturgy" vs "Liturgy")
  Then I see "Category already exists"
```

**US-009** · As a servant, I want to rename or delete a category, so that categories match my service. [REQ-014, REQ-015]
```
Scenario: Rename keeps history
  Given "درس" has saved sessions
  When I rename it to "درس الكتاب"
  Then the dashboard shows the same counts under "درس الكتاب"
Scenario: Delete with confirmation
  When I delete "الإيشارب" and confirm
  Then it and its records disappear from Attendance and Dashboard
```

## Epic E — Attendance

**US-010** · As a servant, I want to check, beside each member's name, the categories he or she attended on a date, so that attendance is recorded. [REQ-016, REQ-017, REQ-018, REQ-020, REQ-021, REQ-032] (changed in v1.5 by CR-005; supersedes the CR-002 selector scenarios)
```
Background (CR-005): class "A" has members "مينا", "بيتر", "مارك" and categories "القداس", "التسبحة"; the screen has only a date picker at the top.
Scenario: Grid shown with 2 categories (CR-005)
  When I open Attendance for "A" on a date with no saved sessions
  Then there is no category selector at the top
  And each member row shows the name and two unchecked boxes, "التسبحة" and "القداس" (locale-sorted)
  And Save is disabled
Scenario: Check some boxes and save (CR-005)
  When I check "القداس" for مينا and بيتر, and "التسبحة" for مينا only, and tap Save
  Then I see "Saved"
  And a "القداس" session exists with مينا and بيتر present and مارك absent
  And a "التسبحة" session exists with مينا present and بيتر and مارك absent
Scenario: Different marks per category (CR-005)
  Given I check "القداس" for بيتر only and "التسبحة" for مارك only, then Save
  Then the two sessions hold different marks and each member's record per category matches his checks
Scenario: Category with no checks and no session is not written (CR-005)
  Given nothing is saved for the date
  When I check only "القداس" boxes and Save
  Then only the "القداس" session is written and no "التسبحة" session exists for that date
Scenario: Uncheck everyone in an existing session (CR-005)
  Given "التسبحة" is saved for the date with مينا present
  When I uncheck مينا's "التسبحة" box (so no one is checked for it) and Save
  Then Save is enabled and the "التسبحة" session is updated to all absent (not deleted, not skipped)
Scenario: No categories (CR-005)
  Given class "B" has no categories
  When I open Attendance for "B"
  Then I see the existing message with a link to add categories, and no grid
Scenario: No members (CR-005)
  Given class "C" has no members
  When I open Attendance for "C"
  Then I see the existing message with a link to add members, and no grid
Scenario: Save disabled when nothing to save (CR-005)
  Given no box is checked and no session exists for the date
  Then the Save button is disabled
Scenario: Unsaved warning on date change (CR-005)
  Given I checked some boxes without saving
  When I change the date
  Then I am warned about unsaved changes; confirming loads the new date's saved state, cancelling keeps the previous date and my checks
Scenario: Atomic batch failure (CR-005)
  Given I checked boxes for both categories and the server rejects the save (or one write fails)
  When I tap Save
  Then I see an error, no session is saved for either category, and my checks and date stay on screen
Scenario: Take new attendance
  Given class "A" has 3 members and category "القداس"
  When I choose "A", today, check "القداس" for 2 members and tap Save
  Then I see "Saved" and 2 present + 1 absent records exist for today
Scenario: Default absent
  When I open a date with no saved session
  Then every box is unchecked (absent)
Scenario: Future date
  When I open the date picker
  Then dates after today cannot be chosen
Scenario: No members or no categories
  Given class "B" has no members (or no categories)
  When I open Attendance for "B"
  Then I see a message with a link to add members (or categories)
Scenario: Save fails
  Given I am offline
  When I tap Save
  Then I see an error and my marks are still on screen
```

**US-011** · As a servant, I want to edit a previous session, so that I can fix mistakes. [REQ-019, REQ-017, REQ-032] (changed in v1.5 by CR-005)
```
Scenario: Reopen a date and see the saved state (CR-005; replaces the CR-002 overwrite-notice scenario)
  Given "القداس" and "التسبحة" on 2026-12-01 are saved with different marks
  When I open Attendance for that class and date
  Then the grid shows each category's saved checks per member, with no overwrite notice
  And after I change a box and Save, only that date's sessions change
Scenario: Edit existing session
  Given "القداس" on 2026-12-01 was saved with "مينا" absent
  When I choose the same class and date
  Then saved values load (مينا's "القداس" box unchecked); I check it and Save
  And there is still exactly one record for "مينا" × "القداس" × 2026-12-01, now present
Scenario: Member added after the session
  Given "بيتر" was added after 2026-12-01
  When I open that session
  Then "بيتر" appears as Absent (unsaved) and gets a record only if I save
```

## Epic F — Dashboard & PDF

**US-012** · As a servant, I want to filter attendance by date range and category, so that I see each member's commitment. [REQ-022…REQ-026, BR-06]
```
Scenario: Default filter
  When I open the dashboard of class "A"
  Then range = 1st of this month → today and category = "All categories"
Scenario: Counts and %
  Given in range "مينا" has 3 present and 1 absent records in "القداس"
  When I filter category = "القداس"
  Then "مينا" shows Present 3, Absent 1, 75%, and the session count is 4
Scenario: Member with no records
  Then their % shows "–"
Scenario: Two categories selected (CR-001)
  Given in range "مينا" has 3 present, 1 absent in "القداس" and 1 present, 1 absent in "التسبحة"
  And "القداس" has 4 sessions and "التسبحة" has 2 sessions in range
  When I select categories "القداس" and "التسبحة"
  Then "مينا" shows Present 4, Absent 2, 67%
  And the session count is 6
Scenario: One category selected (CR-001)
  When I select only "القداس"
  Then rows, percentages and session count are computed over "القداس" sessions only
Scenario: No category selected = all (CR-001)
  Given categories were selected
  When I clear the selection
  Then the filter reads "All categories" and results cover every category in the range
Scenario: Selected category has no sessions in range (CR-001)
  Given "القداس" has sessions and "الإيشارب" has none in range
  When I select both
  Then results cover "القداس" sessions only and the session count excludes "الإيشارب"
  When I select only "الإيشارب"
  Then I see the empty-state message and Export PDF is disabled
Scenario: Invalid range
  When From is after To
  Then I see an error and results are not updated
Scenario: No data
  When no sessions match
  Then I see an empty-state message and Export PDF is disabled
```

**US-013** · As a servant, I want to export the filtered dashboard as PDF, so that I can share or archive it. [REQ-027, REQ-028]
```
Scenario: Print to PDF (Arabic)
  Given the dashboard is filtered (Arabic UI)
  When I tap "Export PDF"
  Then the browser print dialog opens
  And the preview is RTL and shows app name, class name, category, date range, print date and the member table
  And navigation/buttons are hidden
Scenario: Print header with multiple categories (CR-001)
  Given categories "القداس" and "التسبحة" are selected
  When I tap "Export PDF"
  Then the print header lists "القداس" and "التسبحة" as the category value
  And with no category selected the header shows "All categories" / «كل الفئات»
  And a long list of names wraps within the header without clipping
Scenario: English
  Given the UI is English
  Then the print preview is English, LTR
Scenario: Long list
  Given 60 members
  Then the table spans pages with the header repeated on each page
```

## Epic G — Language

**US-014** · As a servant, I want the app in Arabic by default with an English option, so that I use my preferred language. [REQ-029, REQ-030, REQ-031]
```
Scenario: Default Arabic
  Given a first visit
  Then Login shows in Arabic, RTL
Scenario: Switch and persist
  When I switch to English
  Then all text is English, LTR; after reload it stays English
Scenario: Formats
  Then dates show as DD/MM/YYYY and numbers/percentages use 0–9 in both languages
```

## Epic H — PWA (added by CR-003)

**US-015** · As a servant, I want to install 5edma on my phone or computer, so that I open it like an app and see a clear page when I am offline. [REQ-033, REQ-034, REQ-035, NFR-007] [Must]
```
Scenario: Install from Chrome Android
  Given I open the app in Chrome on Android
  When I accept the install prompt
  Then an icon named "5edma" is added, and it opens standalone (no browser bar), Arabic RTL
Scenario: Add to Home Screen on iOS
  Given I open the app in Safari on iOS
  When I choose Share > Add to Home Screen
  Then the icon and name "5edma" are added and it opens standalone
Scenario: Offline fallback page
  Given the app is installed or visited before
  When I open or reload a page with no network
  Then I see a localised (ar/en) offline page with a Retry action, and no class/member/attendance data
Scenario: No private data in the service worker cache
  Given I used the app logged in
  When I inspect Cache Storage
  Then it contains only static assets and the offline page, no Firestore/Auth responses or private data
  And after logout the session is cleared and the next user on the device cannot open any class
Scenario: New version after deploy
  Given a new version is deployed
  When I next launch or reload the app online
  Then I get the new version without clearing the cache manually
Scenario: Saving attendance while offline
  Given I am on the attendance screen and the network drops
  When I tap Save
  Then an error is shown and my marks stay on screen (REQ-020)
```
Edge cases: iOS has no install prompt (manual steps only); offline page in Arabic/English per saved language; long class names unaffected; already installed (no repeat prompt).
(Changed in v1.4 by CR-004: the scenarios "No private data in the service worker cache" now means the service worker cache only; private data may be in the Firestore local cache, cleared on logout. The scenario "Saving attendance while offline" is replaced by US-016 "Take attendance offline": the save succeeds on the device and is queued. The offline page appears only when the app shell is not cached.)

## Epic I — Offline and sync (added by CR-004; assumptions pending Andrew)

**US-016** · As a servant, I want to use the app with no connection and have my changes sent when I am back online, so that I can take attendance in a place with no signal. [REQ-036, REQ-037, REQ-038, REQ-040, REQ-044, REQ-020] [Must]
```
Scenario: Open offline after login
  Given I logged in online once and my classes were loaded on this device
  When I open the installed app with no connection
  Then I reach "My classes" without the login page
  And I can open a class, its members, categories and dashboard from synced data

Scenario: Data never synced is not shown
  Given a class was created on another device after my last sync
  When I open the app offline
  Then that class is not listed

Scenario: Take attendance offline then sync
  Given I am offline on the attendance screen for a class with 3 members, category "Mass", today
  When I mark 2 present and tap Save
  Then I see "Saved on this device, waiting to sync" and the status shows "1 changes waiting to sync"
  When the connection returns
  Then the change is sent automatically with no action from me
  And the status shows "All changes synced" and the session on the server has 2 present, 1 absent

Scenario: Multi-category save offline is one unit
  Given I am offline and select categories "Mass" and "Hymns"
  When I save and later go online
  Then both sessions are written together or neither is (REQ-018)

Scenario: Add a member offline
  Given I am offline in a class
  When I add the member "مينا عادل"
  Then the member appears in the list immediately and in the attendance list
  And after the connection returns the member exists on the server once (no duplicate)

Scenario: Rename, delete member, add category offline
  Given I am offline
  When I rename a member, delete another (after confirmation) and add category "Scarf"
  Then each shows at once and the status counts 3 changes waiting to sync

Scenario: Create class offline
  Given I am offline
  When I create the class "Class A"
  Then it appears in "My classes" and syncs when online

Scenario: Sync survives closing the app
  Given I have 2 changes waiting to sync
  When I close and reopen the app, still offline, then go online
  Then the 2 changes are sent

Scenario: Sign-up and first login need a connection
  Given I have never logged in on this device
  When I try to log in or sign up offline
  Then I see "Connection needed" and no account or session is created

Scenario: First visit offline
  Given the app was never opened online on this device
  When I open it with no connection
  Then I see the localised offline page (REQ-034)

Scenario: Dashboard offline includes pending changes
  Given I saved attendance offline
  When I open the dashboard offline
  Then the counts include that session
```
Edge cases: empty class offline (REQ-021 message still shown); offline long Arabic names; app closed mid-save (no half-saved batch); browser storage unavailable (notice, REQ NFR-008); clock/date offline uses device date, future dates still blocked; very long offline period; 100 members; permissions: another servant's class never appears.

**US-017** · As a servant, I want to always know whether my changes are safe, so that I do not lose attendance. [REQ-039, REQ-041, REQ-042, REQ-043] [Must]
```
Scenario: Status indicator states
  Given I am logged in
  Then the indicator shows "Online" when connected and nothing is queued
  When I lose the connection
  Then it shows "Offline"
  When I make 3 changes offline
  Then it shows "3 changes waiting to sync"
  When the connection returns and all are sent
  Then it shows "All changes synced" briefly, then "Online"
  And the text is in Arabic or English per my language and is not conveyed by colour alone

Scenario: Logout with unsynced changes
  Given I have 2 changes waiting to sync and I am offline
  When I tap Log out
  Then I am warned "2 changes have not been synced and will be lost" with Cancel and Log out anyway
  When I tap Cancel
  Then I stay logged in and the 2 changes remain queued
  When I choose Log out anyway
  Then I am logged out and all data on the device is deleted

Scenario: Logout online with unsynced changes
  Given I have 1 change waiting to sync and I am online
  When I tap Log out
  Then the app first sends the change, then logs out and clears local data without a warning
  # if sending fails, the warning above is shown

Scenario: Logout with nothing waiting
  Given no changes are waiting
  When I log out
  Then local data is cleared and the next person on this device sees no classes, offline or online

Scenario: Rejected change on sync
  Given I added a member offline to a class that was no longer permitted on the server
  When the connection returns
  Then the status shows "Sync error" and Details lists the change with a localised reason
  And my other queued changes still sync
  And I can Retry or Discard the failed change; it is never removed silently

Scenario: Two offline edits of the same session
  Given servant phone A and phone B (same account) both offline have the class "Class A", category "Mass", date 04/12/2026
  When A marks Mina present and B marks Mina absent, each saves
  And A goes online first, then B
  Then the server holds B's marks (last write wins) and no conflict prompt is shown
  And after A syncs again A shows B's values

Scenario: Different sessions on two devices do not conflict
  Given A edits "Mass" and B edits "Hymns" for the same date
  When both sync
  Then both sessions are kept
```
Edge cases: indicator on Login page hidden; N = 0 never shown as "0 changes"; Arabic plural text for N; failure list empty state; long failure reasons; retry while offline stays queued; permissions (rejected = permission denied).

## Epic I — Install button (added by CR-006)

**US-018** · As a servant, I want a floating "Install app" button, so that I can install 5edma on my device easily. [REQ-045, REQ-046] [Should]
```
Scenario: Install on Chrome Android via the button
  Given I use Chrome on Android and the app is installable and not installed
  Then a floating "Install app" button shows at the bottom end corner
  When I tap it
  Then the native install dialog opens
  When I accept
  Then the app installs and the button disappears

Scenario: iOS instructions dialog
  Given I use iOS Safari and the app is not installed
  When I tap "Install app"
  Then a dialog shows "Tap Share, then Add to Home Screen" in my language
  And I can close it with the button, backdrop or Esc

Scenario: Hidden when installed or standalone
  Given the app runs with display-mode standalone (or navigator.standalone)
  Then the button is not shown
  And after an appinstalled event it is removed without reload

Scenario: Dismissal remembered for 7 days
  Given the button is shown
  When I dismiss it
  Then it stays hidden after reload for 7 days
  And it can show again after 7 days if still installable

Scenario: No overlap with the Save bar
  Given I am on the attendance screen with the sticky Save bar
  Then the button sits above the Save bar and does not cover Save or any member checkbox action

Scenario: Hidden in print
  When I print the dashboard
  Then the button is not in the printout

Scenario: Unsupported browser
  Given a browser that cannot install the app
  Then no button is shown
```
Edge cases: RTL puts the button bottom-left, LTR bottom-right; long Arabic label does not overflow at 320 px; offline (still shown if installable); prompt used once (after cancel, button stays until dismissed); storage blocked (shown each visit); keyboard and screen reader reach it (accessible name); permissions: shown on Login too.
