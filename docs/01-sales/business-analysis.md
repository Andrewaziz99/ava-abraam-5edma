# Business Analysis — 5edma (خدمة) — Church service attendance web app

Date: 2026-11-30 · Author: business-analyst · Lead: REQ-261129-G9QX · client_language: ar+en
Inputs: `docs/00-discovery/client-intake.md`, `discovery-brief.md`, `discovery-call-questions.md`

> **Status of evidence.** No discovery call has happened yet. Q-00 (client identity / commercial nature) and
> all client questions (Q-01…Q-25) are **unanswered**. Everything below that is not a direct quote from the
> intake is marked **ASSUMPTION (A-##)** and must be confirmed before scope sign-off. Scope is deliberately
> limited to the client-stated features D-01…D-10; nothing else is in the MVP unless it is a minimal
> compliance or integrity control, and those are marked **BA-proposed** so sales never presents them as
> client requests.

### Working assumptions (used throughout this document)
| ID | Assumption | Why we need it now | Confirms via |
|----|-----------|--------------------|--------------|
| A-01 | **One church / one service** (single tenant). No church picker, no cross-church directory. | D-02 "find my class" implies a shared list; limiting it to one church keeps the MVP small and safe. | Q-01 |
| A-02 | **One role only: servant (خادم/خادمة).** No service-secretary, priest or admin screens in MVP. | Client only named "servants". | Q-02, Q-05 |
| A-03 | Several servants can serve the **same class** and see the same data. A servant may belong to more than one class. | Normal in Sunday school; D-02 implies joining an existing class. | Q-04 |
| A-04 | **Members (مخدومين) do not log in.** Parents do not log in. | Not requested. | Q-04 |
| A-05 | Member record = **full name only** (+ optional free-text note is *not* included). | Data minimisation; minors likely. | Q-10, Q-22 |
| A-06 | Categories are **defined per class** by its servants (not global). | Intake: "categories اللي الخادم بيحددها". | Q-08 |
| A-07 | Attendance = **present / absent**, one record per member × category × date. | Simplest reading of "أخذ الغياب". | Q-09 |
| A-08 | Mostly used **on a phone, in or right after the session**, with internet available. | Mobile-first, online-only MVP. | Q-16 |
| A-09 | Today's process is a **paper sheet or a spreadsheet / WhatsApp list** kept by each servant. | Section 2 is modelled on this; unverified. | Q-03 |
| A-10 | Many members are **minors**, and the data is inherently **religious** → sensitive under Egypt PDPL 151/2020. | Drives the data-minimisation notes (section 10). | Q-22 |

---

## 1. Stakeholders & personas

### 1.1 Stakeholders
| Role | Uses the product? | Goal | Frustration today (A-09) | Frequency |
|------|------------------|------|--------------------------|-----------|
| **Servant (خادم/خادمة)** — primary user | Yes (only role in MVP) | Take attendance fast, know who is missing, show a report when asked | Paper gets lost, counting by hand, no history per category, retyping lists for reports | Weekly, 1–4 times (per category: Liturgy, Tasbeha, Bible study…) |
| **Lead servant of a class (خادم مسؤول الفصل)** — same role, more active | Yes | Set up the class, categories and member list once; keep it clean | Every servant keeps a different list | Setup once, then weekly |
| **Service secretary (أمين الخدمة) / priest (أبونا)** | **No (MVP)** — receives the PDF | See attendance across classes, spot drop-offs | Has to chase servants for numbers | Monthly / on demand |
| **Served member (مخدوم)** and **parent/guardian (ولي الأمر)** | No | — (data subjects) | — | — |
| Data owner (church or servant — Q-23) | No | Data is safe, deletable, not leaked | — | — |
| Submitter / sponsor (Q-00: possibly Andrew himself) | Approves scope | Working tool by end of week | Deadline | — |

### 1.2 Personas
**P1 — Mina, 22, Sunday-school servant (خادم إعدادي).** Serves a boys' class of ~25 with one other servant.
Takes attendance on his phone at the start of Bible study and at the Liturgy. Today he ticks names on a printed
sheet and later copies counts into WhatsApp. *"عايز أعلّم الحضور في دقيقة وأنا واقف قدام الفصل."*
Needs: one-tap present/absent, big touch targets, Arabic first. Pain: PP-01, PP-02.

**P2 — Marina, 27, lead servant of a girls' family (أسرة بنات).** Defines the categories (القداس، التسبحة،
درس الكتاب، الإيشارب). Is asked monthly by the service secretary "مين منتظم ومين غايب؟". Builds that report by
hand. Needs: filter by date range + category, a PDF she can send as-is. Pain: PP-03, PP-04.

**P3 — Abouna / Amin El-Khedma (indirect).** Never logs in during MVP. Wants a clean, readable PDF per class.
Represents the future "service-wide dashboard" demand (phase 2). Pain: PP-05.

---

## 2. As-is process (ASSUMPTION A-09 — to be confirmed at Q-03)

### AS-1 Taking attendance for one session
1. Servant brings a printed list (or opens a notebook / Excel / WhatsApp note).
2. Calls names or looks around the room; ticks present.
3. New child appears → name written by hand at the bottom.
4. Another servant of the same class may keep a separate list for a different category (e.g., Liturgy vs Bible study).
5. Sheet is kept by the servant (often lost, or photographed into WhatsApp).

```mermaid
flowchart TD
  A[Session starts] --> B{Has the paper list?}
  B -- No --> B1[Write names from memory] --> C
  B -- Yes --> C[Call names / tick present]
  C --> D{New member?}
  D -- Yes --> D1[Add name by hand] --> E
  D -- No --> E[Keep sheet / photo to WhatsApp]
  E --> F[(Scattered sheets per servant & category)]
```

### AS-2 Producing a report (e.g., monthly, per category)
1. Secretary or priest asks for attendance numbers.
2. Servant collects sheets for the period (some missing).
3. Counts per member and per category by hand or retypes into Excel.
4. Sends a photo / text / spreadsheet via WhatsApp.

```mermaid
flowchart TD
  A[Secretary asks for report] --> B[Servant gathers sheets for period]
  B --> C{All sheets found?}
  C -- No --> C1[Estimate / ask co-servant] --> D
  C -- Yes --> D[Count by hand or retype in Excel]
  D --> E[Send via WhatsApp]
  E --> F[Secretary re-formats for own use]
```

---

## 3. Pain points & opportunities
| ID | Process | Pain point | Cost | Opportunity (MVP feature) |
|----|---------|-----------|------|---------------------------|
| PP-01 | AS-1 | Re-writing/printing member lists; new members added by hand | Time each week, inconsistent spelling | One shared member list per class (D-02, D-03) |
| PP-02 | AS-1 | Separate sheets per category and per servant; no single source | Lost data, duplicate effort | Categories per class + one attendance record (D-04) |
| PP-03 | AS-2 | Counting attendance by hand for a period/category | 30–60 min per report (A, unverified) | Dashboard filtered by date + category (D-05–D-07) |
| PP-04 | AS-2 | Report format is ad-hoc (photos, texts) | Secretary re-works it; looks unprofessional | One-click PDF of the filtered view (D-08) |
| PP-05 | AS-2 | Absent members noticed late (or never) | Missed follow-up (افتقاد), members drift away | Absence visible in dashboard (D-05). Alerts/visits = phase 2 |
| PP-06 | AS-1/2 | Children's names on paper / personal WhatsApp | Privacy risk (PDPL sensitive data) | Access only for servants of that class; names only (section 10) |
| PP-07 | All | Mixed Arabic/English servants | Adoption friction | Bilingual UI, Arabic default, RTL (D-09) |

---

## 4. To-be process

### TB-1 First-time setup (once per class)
1. Servant signs up / logs in (D-01).
2. Searches the church's class list by name (D-02).
3. Found → requests to join with the class **join code** given by a co-servant (BA-proposed, see BR-04). Not found → creates the class; becomes its first servant.
4. Adds categories (D-04), e.g., القداس، التسبحة، درس الكتاب، الإيشارب.
5. Adds members' names (D-03).

```mermaid
flowchart TD
  A[Login / sign up] --> B[Search class by name]
  B --> C{Found?}
  C -- Yes --> D[Enter join code from co-servant] --> F
  C -- No --> E[Create class - servant becomes member of it] --> F
  F[Class home] --> G[Add / edit categories]
  G --> H[Add member names]
  H --> I((Ready for attendance))
```

### TB-2 Take attendance (weekly) — **automated: date defaults to today, list pre-filled, saved instantly**
1. Open class → pick category → date defaults to today.
2. All members listed; tap to toggle present / absent (default absent until marked — see BR-07).
3. Save. Any servant of the class can correct a past session.

```mermaid
flowchart TD
  A[Open class] --> B[Pick category]
  B --> C[Date = today, editable]
  C --> D[Member list pre-filled]
  D --> E[Tap present / absent]
  E --> F[Save - stored per member x category x date]
  F --> G{Correction needed later?}
  G -- Yes --> C
```

### TB-3 Report (on demand) — **automated: counts, totals, PDF layout**
1. Open dashboard for a class.
2. Filter by date range (D-06) and category (one or all) (D-07).
3. See per-member present count / sessions and attendance %, plus session totals.
4. Export the same view as PDF (D-08) in the current UI language; send it via WhatsApp/email outside the app.

```mermaid
flowchart TD
  A[Dashboard] --> B[Filter: date range]
  B --> C[Filter: category or all]
  C --> D[Auto-computed table: member x present count x %]
  D --> E[Export PDF - same filters, AR or EN]
  E --> F[Servant shares PDF manually]
```

---

## 5. Feature value map & MoSCoW

Scores: Business value / User value 1–5; Effort S/M/L is a relative guess only (solution-architect owns the estimate).

| ID | Feature | Source | Persona / Pain | Bus. | User | Effort | Risk | MoSCoW | Release |
|----|---------|--------|----------------|------|------|--------|------|--------|---------|
| D-01 | Servant login (email + password; sign up, log out, reset password) | Client | P1, P2 / PP-06 | 5 | 4 | S | Low | Must | MVP |
| D-02 | Search church's class list; create class if not found; join existing class | Client | P1, P2 / PP-01, PP-02 | 4 | 4 | S–M | Med (duplicates, R-4) | Must | MVP |
| D-03 | Register members (names): add, rename, remove | Client | P1, P2 / PP-01 | 5 | 5 | S | Low | Must | MVP |
| D-04 | Servant-defined categories per class + take attendance per category & date (present/absent), edit past session | Client | P1, P2 / PP-02 | 5 | 5 | M | Low | Must | MVP |
| D-05 | Class dashboard: per-member attendance count & %, totals | Client | P2 / PP-03, PP-05 | 5 | 4 | M | Low | Must | MVP |
| D-06 | Dashboard filter by date range | Client | P2 / PP-03 | 4 | 4 | S | Low | Must | MVP |
| D-07 | Dashboard filter by category (one / all) | Client (must-have on intake) | P2 / PP-03 | 5 | 4 | S | Low | Must | MVP |
| D-08 | Export filtered dashboard to PDF | Client | P2, P3 / PP-04 | 4 | 4 | M | **High (Arabic RTL PDF, R-6)** | Must | MVP |
| D-09 | Bilingual UI Arabic + English, RTL, language toggle | Client | All / PP-07 | 4 | 4 | S–M | Med | Must | MVP |
| D-10 | Full design: simple brand + mobile-first UI (~6–8 screens) | Client | All | 4 | 4 | M | Med (time) | Must (lightweight) | MVP |
| BA-01 | **Class join code** (existing servant shares code; search shows class name only) | **BA-proposed** (compliance / integrity) | P2 / PP-06 | 4 | 3 | S | Low | Must | MVP |
| BA-02 | **Privacy notice page + consent checkbox at sign-up** (servant confirms the service has guardian consent) | **BA-proposed** (PDPL) | — / PP-06 | 4 | 1 | S | Low | Must | MVP |
| BA-03 | **Delete member + all their attendance** (true delete, not just hide) | **BA-proposed** (PDPL erasure) | — / PP-06 | 3 | 2 | S | Low | Must (part of D-03 "remove") | MVP |
| BA-04 | Archive a category (keep history, hide from attendance) | **BA-proposed** | P2 | 2 | 3 | S | Low | Could | Phase 2 |
| BA-05 | "Excused / late" statuses | **BA-proposed** (Q-09) | P1 | 2 | 3 | S | Low | Should | Phase 2 |
| BA-06 | Absentee list "missed last N sessions" + follow-up (افتقاد) log | **BA-proposed** | P2, P3 / PP-05 | 4 | 4 | M | Med (scope creep R-5) | Should | Phase 2 |
| BA-07 | Service-secretary role: read-only view of all classes, cross-class report | **BA-proposed** (Q-05) | P3 / PP-05 | 4 | 3 | M | Med | Should | Phase 2 |
| BA-08 | Duplicate-class merge / admin approval of new classes | **BA-proposed** (R-4) | P3 | 3 | 2 | M | Med | Could | Phase 2 |
| BA-09 | Excel/CSV export | **BA-proposed** | P3 | 2 | 3 | S | Low | Could | Phase 2 |
| BA-10 | Remove a servant from a class / leave class / rotate join code | **BA-proposed** | P2 / PP-06 | 3 | 2 | S | Low | Should | Phase 2 (MVP workaround: support request) |
| BA-11 | Offline attendance (sync later) | **BA-proposed** (Q-16) | P1 | 3 | 4 | **L** | High | Won't (now) | Later |
| BA-12 | WhatsApp reminders/messages, parent portal, points/rewards, multi-church SaaS | Not requested (brief §5) | — | – | – | L | High | Won't (now) | Later |

**Scope challenges (respectful):**
- **D-08 PDF** is the riskiest Must. Cheaper fallback if the Arabic PDF spike fails on Day 2: a **print-optimised page + browser "Save as PDF"**. It satisfies the need at a fraction of the effort. Recommend the solution-architect timebox the spike to half a day.
- **D-02 search across classes** creates duplicate-class and privacy questions (R-4). MVP keeps it to *class names in one church + join code*. Approval and merging go to phase 2.
- **D-10 full design**: in 4–5 days this has to mean a simple wordmark, a colour/type palette and a component library. A full brand identity is phase 2 for the graphic designers.
- **D-01**: email + password only. Google / phone OTP login can come later (Q-17).

---

## 6. MVP definition / Phase 2 / Later

**MVP (target Thu 3 – Sat 5 Dec 2026).** A bilingual (Arabic-first, RTL) mobile-first web app for **one church**, with a
single **servant** role. A servant signs in, finds or creates their class (joining an existing one with a code), defines the class's
attendance categories, keeps the list of member names, marks present/absent per category and date, and gets
a class dashboard filtered by date range and category that exports to PDF. It replaces the paper sheet and the
hand-counted monthly report on its own, without any later phase.

MVP list:
1. D-01 Login / sign-up / logout / password reset (email + password).
2. D-02 Class directory for one church: search, create, join with code (incl. BA-01).
3. D-03 Member names: add / rename / delete (delete = full erasure, BA-03).
4. D-04 Categories per class (add / rename) + attendance per category × date (present/absent), editable.
5. D-05 Class dashboard: per-member present count, sessions, % and totals.
6. D-06 Date-range filter.
7. D-07 Category filter (single or all).
8. D-08 PDF export of the filtered dashboard (fallback: print-to-PDF page).
9. D-09 Arabic + English UI with toggle; Arabic default (pending Q-15).
10. D-10 Lightweight brand + ~6–8 responsive screens.
11. BA-02 Privacy notice + sign-up consent confirmation (PDPL baseline).

**Phase 2 (week 2+, needs client confirmation and a change request):** BA-05 excused/late, BA-06 absentee list + follow-up log,
BA-07 service-secretary role, BA-10 servant management in a class, BA-04 category archive, BA-08 duplicate merge,
BA-09 Excel export, Google/phone login, fuller brand identity.

**Later:** BA-11 offline mode, BA-12 WhatsApp, parent portal, points/rewards, multi-church SaaS, native app.

---

## 7. KPIs (baselines to collect at Q-03; targets are proposals)
| ID | KPI | Baseline (A) | Target |
|----|-----|--------------|--------|
| KPI-1 | Time to take attendance for one session (~25 members) | ~3–5 min on paper | **≤ 1 min** |
| KPI-2 | Time to produce a monthly per-category report | ~30–60 min | **≤ 2 min** (filter + export) |
| KPI-3 | Servants of the pilot class(es) active (≥1 session recorded) in week 1 | 0 | **100 %** |
| KPI-4 | Sessions recorded in-app vs held (weeks 2–4) | n/a | **≥ 90 %** |
| KPI-5 | PDF reports sent without manual editing | n/a | **≥ 90 %** (servant feedback) |
| KPI-6 | Data/privacy incidents (wrong person seeing a class) | n/a | **0** |

---

## 8. Business rules
| ID | Rule | Basis |
|----|------|-------|
| BR-01 | Only authenticated servants can use the app. No public pages except login, sign-up and privacy notice. | D-01, PDPL |
| BR-02 | A servant sees and edits **only classes they belong to** (members, categories, attendance, dashboard, PDF). | PDPL least privilege, A-03 |
| BR-03 | The class directory search returns **class name only** (no member names, no counts). | Data minimisation, R-4 |
| BR-04 | Joining an existing class requires its **join code**. The creator of a class is automatically its servant. | BA-01 |
| BR-05 | Categories belong to one class. Names are unique within the class. | A-06 |
| BR-06 | One attendance record per **member × category × date**. Re-saving the same session overwrites it (no duplicates). | A-07 |
| BR-07 | In a session, members not marked present are recorded as **absent** once the session is saved. Unsaved session = no record (does not count in %). | D-04, D-05 |
| BR-08 | Attendance % = present ÷ saved sessions of the selected category(ies) in the selected range. Members added mid-period count only from the first session after they were added. | D-05 |
| BR-09 | Deleting a member permanently deletes their attendance records (with a confirm step). | BA-03, PDPL |
| BR-10 | PDF contains exactly the current filtered view, the class name, filter values, generation date and the generating servant's name. It uses the current UI language. | D-08 |
| BR-11 | Member record holds **full name only** (A-05). Any new field needs client approval plus a privacy check. | Data minimisation |
| BR-12 | Dates use the church's local time zone (Africa/Cairo). Western numerals 0–9 in UI and PDF. | Language policy |
| BR-13 | Future-dated attendance is not allowed. Past dates are editable. | Integrity |

---

## 9. Open questions (business) — ask before scope sign-off
| ID | Question | Blocks | Default if unanswered |
|----|----------|--------|-----------------------|
| Q-00 | (Andrew) Real client, internal/test, own church project? Paid / pro-bono / portfolio? IP owner? | Proposal, gates | Treat as real; prices `{{RATE}}` |
| Q-01 | One church or several? Church/service name? | D-02, data model | A-01 single church |
| Q-04/05 | Do servants share classes? Is there a secretary/priest who needs all classes? | Roles | A-02/A-03; secretary = phase 2 |
| Q-07/19 | Is the MVP list in section 6 enough for end of week? Is there an event tied to the date? | Plan | Section 6 as-is |
| Q-08 | Categories per class or shared across the service? | D-04 | A-06 per class |
| Q-09 | Present/absent only, or excused/late? Once per day or per session? | D-04 | A-07; one per day |
| Q-10/22 | Member fields beyond name? Are members minors? Is guardian consent collected? | PDPL, D-03 | Name only; consent confirmed by servant |
| Q-11 | PDF content and language? | D-08 | BR-10 table, current UI language |
| Q-15 | Default UI language? | D-09 | Arabic |
| Q-17 | Login method? Who approves new servants? | D-01 | Email + password, open sign-up, join code gates data |
| Q-23/24 | Who owns the data? Is hosting outside Egypt acceptable? | PDPL, hosting | Church owns; architect flags hosting |
| Q-21 | Same-day approvals possible? | Deadline | If not, deadline moves |

---

## 10. Data-minimisation & privacy notes (PDPL 151/2020 — business view, not legal advice)
- **Why it matters:** the app records church attendance by nature (religious belief = sensitive data), and members are probably children (sensitive + guardian consent). This applies even to a volunteer project.
- **Collect only:** member **full name**. No birth date, phone, address, photo, school, parent contact, national ID or free-text notes in MVP. A display nickname can replace the full name if the client prefers (Q-10).
- **Servants' data:** name, email, password hash, class memberships. Nothing else.
- **Access:** class-scoped only (BR-02, BR-03). No public or shareable links to dashboards or PDFs. PDFs are generated on demand and not stored server-side (recommendation to architect).
- **Consent:** the church/service is the data controller and collects guardian consent offline. At sign-up the servant confirms it is in place and accepts the privacy notice (BA-02). Andrew/client must confirm (Q-22, Q-23).
- **Erasure:** member delete = full erasure (BR-09). Class deletion, account deletion and data export on request go through support in MVP, with self-service in phase 2.
- **Retention (proposal):** keep attendance for the current service year + 1. Define a purge policy in phase 2.
- **Hosting location / cross-border transfer:** flagged to solution-architect (Q-24). This is a business decision for the client.
- **Shared PDFs leave our control.** The privacy notice should remind servants to share reports only with service leaders.

---

## Handoff
- **solution-architect:** half-day Arabic-PDF spike (fallback: print-to-PDF), class-scoped security rules, hosting/data location.
- **requirements-analyst:** turn the MVP list and BR-01…BR-13 into REQ/US after Q-00/Q-01/Q-07 are answered.
- **ux-ui-designer:** ~6–8 screens: login/sign-up, class search/create/join, class home (categories + members), take attendance, dashboard + filters, PDF layout, privacy notice, plus language toggle.
- **account-manager:** present BA-01…BA-03 as *our recommended safeguards*, not client requests. Phase-2 items are optional add-ons.
