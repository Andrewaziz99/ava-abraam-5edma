# Solution Outline: 5edma (خدمة), church service attendance web app

Date: 2026-11-30 · Author: solution-architect (Mode A, pre-sales) · Lead: REQ-261129-G9QX · client_language: ar+en
Inputs: `docs/00-discovery/client-intake.md`, `docs/00-discovery/discovery-brief.md`.
Note: `docs/01-sales/business-analysis.md` did not exist when this was written, so scope comes from discovery items **D-01 to D-10**. If business-analyst changes the MVP cut, re-check `estimate.md`.

---

## 1. Recommended approach

**A mobile-first, Arabic-first (RTL) web app built on Next.js and Firebase. Firestore security rules do the access control.**

| Layer | Choice | Why |
|-------|--------|-----|
| Frontend | **Next.js (App Router) + TypeScript**, Tailwind CSS (logical properties `ms-/me-/ps-/pe-`), **shadcn/ui** (Radix) components | Agency default for web apps. Radix/shadcn handle `dir="rtl"`. A ready component kit lets design stay light (about 7 screens) and still look finished. |
| i18n | **next-intl**, locale routes `/ar` (default) and `/en`, `<html dir>` set per locale | Covers D-09. Arabic is the default and English is the second locale. All UI strings sit in message files from day 1, so no strings are hard-coded. |
| Fonts | **IBM Plex Sans Arabic** (or Cairo / Noto Kufi Arabic) paired with a Latin face, self-hosted via `next/font` | Free (OFL). One family covers Arabic and Latin, so the screen and the PDF look the same. |
| Auth | **Firebase Authentication**: email + password and optional Google sign-in; password reset by email | Free, fast to add, no SMS cost. Phone/OTP login is avoided because SMS costs money and is exposed to abuse. |
| Database | **Cloud Firestore**, single region (see section 5), protected by **least-privilege security rules** tested in the Emulator | Small data volume and per-class isolation map well to documents. Rules enforce "a servant sees only their own classes" on the server side. |
| Server logic | **Cloud Functions (2nd gen)**: `joinClass(inviteCode)` callable; later, server-side PDF rendering | Joining a class by code cannot be checked safely in rules alone. Requires the Blaze (pay-as-you-go) plan. Usage at this scale should fit the free tier (see section 4). |
| Hosting | **Firebase App Hosting** (Next.js SSR), or Firebase Hosting with a static export | Keeps everything in one Google project, one billing account and one region decision. Vercel would also work, but its Hobby plan is for non-commercial use only. |
| PDF export | **Phase 1:** dedicated print-optimised report page + browser "Save as PDF". **Phase 2 (realistic plan):** server-side HTML-to-PDF with headless Chromium in a Cloud Function, for a one-click "Download PDF" | See section 6. This is the only reliable way to get correct Arabic letter joining and RTL/LTR mixing without a custom shaping engine. |

### Data model (sketch, final design by `architect`)

```
users/{uid}                          displayName, locale, createdAt
classes/{classId}                    name, churchName?, ownerUid, servantUids[], createdAt
classes/{classId}/members/{id}       fullName, active, notes? (no birth date / phone / address in MVP)
classes/{classId}/categories/{id}    name (free text, any language), order, active
classes/{classId}/sessions/{date_categoryId}
                                     categoryId, date (YYYY-MM-DD), marks: { memberId: "P" | "A" },
                                     takenByUid, updatedAt
invites/{codeHash}                   classId, createdBy, expiresAt   (written only by Cloud Functions)
```

- One **session document per (date, category)** holds every member's present/absent mark. A whole roll call is one write, and the deterministic ID prevents duplicate sessions.
- Dashboard query: `sessions where date between [from, to] (and categoryId == X)` with one composite index. Results are aggregated in the browser (attendance % per member, absentees per session). A class of 50 members with 5 weekly categories creates about 260 session docs a year, far below any Firestore limit.

### Alternatives considered

| Alternative | Why not (for now) |
|-------------|-------------------|
| **Flutter Web + Firebase** | Flutter is the agency default for *apps*, but for a web-only product Next.js gives faster first load on low-end phones, native browser text rendering (better Arabic shaping and selection), and browser print-to-PDF for free. Flutter Web's canvas rendering also makes print and accessibility harder. |
| **Next.js + PostgreSQL (Supabase/Neon) + Prisma** | SQL is nicer for reporting, and Supabase Row-Level Security is a good fit for per-class isolation. But the data is tiny and per-class, the reports are simple, and Firebase is the default the team knows. Changing stack would cost setup time we do not have this week. Revisit if a multi-church admin / analytics phase (R-4/R-5) is signed. |
| **Google Sheets / AppSheet / no-code** | Fastest to build, but weak on RTL UI, per-servant access control on sensitive data (minors' data, PDPL), and branding. It doesn't meet the security baseline. |

---

## 2. Component diagram

```mermaid
flowchart LR
  subgraph Client["Servant's browser (mobile-first, RTL/LTR)"]
    UI["Next.js app<br/>next-intl ar/en · shadcn/ui"]
    PRINT["Print-optimised report page<br/>(browser Save as PDF)"]
  end

  subgraph Firebase["Google Firebase project (single region)"]
    AUTH["Firebase Auth<br/>email/password, Google"]
    FS[("Cloud Firestore<br/>classes · members · categories · sessions")]
    RULES{{"Security rules<br/>servantUids membership check"}}
    FN["Cloud Functions 2nd gen<br/>joinClass · (phase 2) renderPdf"]
    HOST["App Hosting / Hosting<br/>CDN + TLS"]
    APPCHECK["App Check<br/>reCAPTCHA Enterprise"]
  end

  CHROME["Headless Chromium<br/>(phase 2, inside renderPdf)"]

  UI -- HTTPS --> HOST
  UI -- ID token --> AUTH
  UI -- SDK reads/writes --> RULES --> FS
  UI -- callable --> FN
  FN -- Admin SDK --> FS
  FN -. phase 2 .-> CHROME
  UI --> PRINT
  APPCHECK -. attests .- UI
```

---

## 3. Feature to component mapping (D-01 to D-10)

| ID | Feature | How |
|----|---------|-----|
| D-01 | Login | Firebase Auth. Sign up, log in, log out, reset password. Protected routes. |
| D-02 | Create class/family "if not found" | Create a class: the creator becomes owner and is added to `servantUids`. **"Find existing class" = join by invite code/link from a servant already in it** (thin MVP). A searchable shared directory with owner approval is in the realistic plan, but only if the client confirms that several servants share classes (Q-01). We recommend against an open directory because it leaks which classes and churches exist and invites duplicates and unauthorised joins. |
| D-03 | Register members | Add, edit and archive member names. Bulk "paste a list of names" (one per line), because it is the fastest way to onboard a paper roster. |
| D-04 | Servant-defined categories | CRUD per class (القداس، التسبحة، درس الكتاب، ...). Free-text names, so each servant writes them in their own language. |
| D-04 | Take attendance | Pick category + date (default today), see the roster, tap present/absent (all default to absent or "not marked"), save. Past sessions can be reopened and edited. |
| D-05/06/07 | Dashboard + filters | Date-range presets (this week / month / custom) and a category filter. Matrix of members × sessions, attendance % per member, absentees highlighted (useful for الافتقاد). |
| D-08 | PDF export | Section 6. |
| D-09 | Bilingual | `/ar` (RTL, default) and `/en` (LTR), with a language switcher and the choice saved per user. Dates use the Gregorian calendar with Western digits by default (agency policy). |
| D-10 | Design | Brand-lite (wordmark, palette, type) on top of the shadcn kit, about 7 responsive screens, one approval round. |

---

## 4. Third-party services and costs the client pays

Prices are approximate public list prices as of late 2026 and **must be verified** before the proposal. They are third-party costs, not agency rates.

| Item | Needed? | Approx. cost | Notes |
|------|---------|--------------|-------|
| Firebase **Blaze** plan (pay-as-you-go) | Yes, because Cloud Functions require it | Likely **USD 0 to 5 / month** at single-church scale. The free tier covers 50k Firestore reads/day, 2M function calls/month and the Hosting free quota. | A billing card is required. We set a **budget alert** (for example USD 10) on day 1. The client should own the Google Cloud billing account. |
| Domain name | Recommended | about USD 10 to 20 / year (.com). A `.com.eg` / `.eg` domain goes through a local registrar and costs more, with paperwork. | A free `*.web.app` / `*.hosted.app` URL works for the pilot. |
| reCAPTCHA Enterprise (App Check) | Yes | Free tier (first 10k assessments/month) | Anti-abuse on sign-up and Firestore. |
| Error monitoring (Sentry) | Realistic plan | Free developer tier | Data scrubbing on, so no member names go into logs. |
| Fonts | Yes | Free (SIL OFL) | Self-hosted. |
| SMS / phone OTP | **No** (avoided) | n/a | Avoided for cost and abuse reasons. |
| App Store / Play accounts, maps, payment gateway | **No** | n/a | Web only, no payments, no location. |
| Server-side PDF (phase 2) | Realistic plan | Cents per hundreds of PDFs (1 to 2 GB function, a few seconds each) | Covered by the free tier at this volume. |

---

## 5. Security and compliance (OWASP ASVS L2, Egypt PDPL 151/2020)

The data is **sensitive**: religious context (by nature of the app) plus likely minors. Baseline in both plans:

1. **Authorisation in Firestore rules, deny by default.** A user can read or write `classes/{id}` and its subcollections only if `request.auth.uid in get(class).servantUids`. Only the owner can delete a class or remove servants. `invites` and `servantUids` changes happen only through the `joinClass` Cloud Function, which runs on the server. Every rule has **Emulator unit tests**, including negative tests (another servant, signed-out user, tampered `servantUids`).
2. **Field validation in rules and the client (zod):** string lengths, allowed keys, the `marks` value set (`P`/`A`), date format. This stops oversize documents and injected fields.
3. **Data minimisation:** member = full name (plus optional free-text note) only. No birth date, phone, address, photos or parent data in the MVP. Each new field later needs a recorded purpose.
4. **Privacy notice** (ar+en) and a guardian-consent statement for minors. The client, as data controller, confirms they collected consent (a checkbox on class creation, with timestamp). Full PDPL obligations (DPO, licensing, records of processing) sit with the controller (church/client). The agency acts as processor and should sign a short data-processing clause in the contract.
5. **Data location:** Firestore region to be chosen by the client. Options: `europe-west1` (Belgium, mature, cheap), `me-central1` (Doha) or `me-central2` (Dammam), closer to Egypt. **Any region outside Egypt is a cross-border transfer under the PDPL**, so the client should get legal confirmation. Note that **Firebase Authentication is a global Google service and cannot be pinned to a region.** We keep only servant (adult) email and name there, and no minors' data.
6. **Secrets and config:** no secrets in the repo. Firebase web config is public by design and is protected by rules + App Check. Service-account keys are never committed; Functions use their default identity.
7. **Web hardening (ASVS L2):** HTTPS/HSTS, CSP, `X-Frame-Options`/`frame-ancestors`, `Referrer-Policy`, no third-party analytics scripts on data pages, password policy (Firebase password policy: at least 8 characters), email enumeration protection on, rate limiting through App Check. Security-event logging (login, member deletion, export) is in the realistic plan.
8. **Rights and retention (realistic plan):** delete account, delete/export a member's data, delete a class with cascade delete via a Function. Daily Firestore backups (scheduled export or PITR).
9. **Dependencies:** `npm audit` / `pnpm audit` clean of high/critical findings before every release, and lockfile committed.

---

## 6. Arabic RTL PDF export: risk R-6 and proposed approach

**The problem:** most JavaScript PDF libraries do not do Arabic shaping (joining letters into their contextual forms) or bidirectional (bidi) ordering. jsPDF and pdfmake print disconnected, reversed letters unless you add a reshaper plus manual reversal, which then breaks mixed Arabic/English names and numbers. @react-pdf/renderer shapes through fontkit but has known RTL/bidi gaps. html2canvas + jsPDF produces image PDFs: blurry, heavy, not searchable.

**Proposed approach: let a real browser engine lay out the text.**

| Option | Arabic quality | Effort | UX | Verdict |
|--------|---------------|--------|----|---------|
| **A. Print-optimised report page + `window.print()` (Save as PDF)** | Perfect (native browser shaping and bidi, embedded web font) | Low (print CSS `@page`, A4, repeating table header, page breaks) | One extra tap: the user picks "Save as PDF" in the print dialog (Chrome/Edge desktop, Android Chrome, iOS Safari share sheet) | **Thin MVP: ship this.** |
| **B. Server-side HTML-to-PDF: Cloud Function with headless Chromium (Puppeteer + `@sparticuz/chromium`), rendering the same report page** | Perfect, and identical on every device | Medium: function packaging, 1 to 2 GB memory, cold start of about 3 to 6 s, authenticated render | True one-click "Download PDF" file with header, footer and page numbers | **Realistic plan / v1.1.** It reuses option A's page, so nothing is thrown away. |
| C. Client-side JS PDF library (pdfmake / jsPDF / react-pdf) | Fragile for Arabic and mixed text | Medium to high, plus edge cases | One click | Not recommended. |

**Spike (timeboxed to 3 h, Day 1, Andrew):** build the report page with real mixed content (Arabic names, English names, digits, a long category name like "درس الكتاب - Bible study"), print to PDF on Chrome desktop, Android Chrome and iOS Safari, and check joining, ordering, page breaks and table header repeat. If time remains, try option B locally. Result goes into an ADR (`docs/decisions/ADR-001-pdf-export.md`, written by architect or solution-architect).

---

## 7. Feasibility and technical risks

**Feasibility:** technically low complexity (CRUD + one aggregate view + print). **The risk is the schedule, not the technology.** The full thin MVP is about 9.5 developer-days of work, so with 2 developers it can only fit "end of this week" with overtime, same-day approvals and a frozen scope (see `estimate.md`).

| # | Risk | Likelihood / Impact | Mitigation |
|---|------|---------------------|------------|
| T-1 | **Deadline (R-1).** 4 to 5 working days including design, bilingual UI, QA | High / High | Thin-MVP scope, design and dev in parallel from Day 1 (devs start on shell/auth/rules using the shadcn kit), same-day approvals, pre-agreed cut list (estimate section 5). Ship a pilot with one class, then harden in weeks 2 and 3. |
| T-2 | **Arabic PDF (R-6)** | Medium / Medium | Option A (browser print) removes the shaping risk. Day-1 spike. Option B later. |
| T-3 | **Access-control mistakes on sensitive data (R-3)** | Medium / High | Rules written first, deny by default, Emulator tests in CI, no real minors' data loaded until rule tests pass. |
| T-4 | **Shared-class model unclear (R-4):** directory vs invite, one church vs many | High / Medium | Invite-code join in MVP. Data model already keyed per class with `churchName`, so multi-church can be added without migration. Decision Q-01 needed. |
| T-5 | **RTL/LTR layout bugs** (icons, mixed-direction names, numbers, date pickers) | Medium / Low-Medium | Logical CSS properties only, Radix/shadcn RTL, test both locales on real phones, `dir="auto"` on user-entered text. |
| T-6 | **Andrew as single point of failure** (lead dev + PM + QA + client is possibly himself, R-2) | High / Medium | Second dev owns a vertical slice (classes/members/categories/attendance). Designers do visual QA. Cross-testing between devs. |
| T-7 | **Scope creep (R-5):** secretary/priest roles, الافتقاد visits, WhatsApp, Excel | High / High | Phase-2 backlog, change-request flow per CLAUDE.md. |
| T-8 | **PDPL cross-border / consent** | Medium / Medium | Region decision by client, consent checkbox, privacy notice, DPA clause. Legal confirmation is the client's responsibility. |
| T-9 | **Firestore cost or abuse** (open sign-up) | Low / Medium | App Check, budget alert, rules size limits, no public list queries. |

**Spike / POC needed:** yes, only the 3 h PDF spike on Day 1. Nothing else is novel.

---

## 8. Decisions needed before build

1. **Q-00** (Andrew): real client vs internal/own church project, and paid or not. This affects gates and IP, not the technical approach.
2. **Q-01:** one church or many? Can several servants share one class? (Invite code vs directory with approval.)
3. **Q-07:** confirm the thin MVP is enough for this week's deadline, with hardening in weeks 2 and 3.
4. Firestore **region** and the billing-account owner.
5. Thin MVP PDF = browser "Save as PDF" (one extra tap). Acceptable?
