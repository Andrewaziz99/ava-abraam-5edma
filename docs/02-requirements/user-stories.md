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

**US-010** · As a servant, I want to mark each member present or absent for a category and date, so that attendance is recorded. [REQ-016, REQ-017, REQ-018, REQ-020, REQ-021]
```
Scenario: Take new attendance
  Given class "A" has 3 members and category "القداس"
  When I choose "A", "القداس", today, mark 2 members present and tap Save
  Then I see "Saved" and 2 present + 1 absent records exist for today
Scenario: Default absent
  When I open a new session
  Then every member shows Absent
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

**US-011** · As a servant, I want to edit a previous session, so that I can fix mistakes. [REQ-019]
```
Scenario: Edit existing session
  Given "القداس" on 2026-12-01 was saved with "مينا" absent
  When I choose the same class, category and date
  Then saved values load; I mark "مينا" present and Save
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
