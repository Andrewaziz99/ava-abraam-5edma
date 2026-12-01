# Estimate: 5edma (خدمة), church service attendance web app

Date: 2026-11-30 · Author: solution-architect (Mode A) · Lead: REQ-261129-G9QX
Companion: `docs/01-sales/solution-outline.md` (stack: Next.js + Firebase, browser-print PDF in the thin MVP).
Units: **hours (h)**. 1 day = 8 h. PERT = (O + 4L + P) / 6. Prices stay `{{RATE_<role>}}` until Andrew fills them.
Team (CLAUDE.md): Andrew (lead dev, also PM/QA), 1 developer, 2 graphic designers, 1 animator. There is no dedicated QA. QA is shared by Andrew, the developer (cross-testing) and the designers (visual/RTL checks).

Two scopes are estimated:
- **Thin MVP (v0.1):** D-01 to D-10 at minimum depth, built to meet "end of this week".
- **Realistic MVP (v1.0):** the same features, hardened to the security/PDPL baseline with production quality. It is the thin MVP plus deltas. **No new client features are added.**

---

## 1. Thin MVP (v0.1): work breakdown

| ID | Item | Role | O | L | P | PERT h |
|----|------|------|---|---|---|--------|
| S-01 | Project setup: Next.js + TS, Tailwind, shadcn/ui, next-intl `/ar` (RTL default) + `/en`, Firebase project, env/secrets, lint/format, repo + CI | Dev | 4 | 6 | 10 | 6.3 |
| S-02 | Auth (D-01): sign up, log in, log out, reset password, protected routes, profile name, language preference | Dev | 4 | 6 | 10 | 6.3 |
| S-03 | Classes (D-02): create, list "my classes", invite code/link + `joinClass` Cloud Function | Dev | 4 | 7 | 12 | 7.3 |
| S-04 | Members (D-03): add/edit/archive, paste-a-list bulk add | Dev | 3 | 5 | 8 | 5.2 |
| S-05 | Categories (D-04): per-class CRUD, ordering | Dev | 2 | 3 | 5 | 3.2 |
| S-06 | Take attendance (D-04): category + date, roster toggles, save, reopen/edit a past session | Dev | 5 | 8 | 12 | 8.2 |
| S-07 | Dashboard (D-05/06/07): date-range presets + category filter, member × session table, attendance % | Dev | 6 | 10 | 16 | 10.3 |
| S-08 | PDF (D-08): 3 h spike + print-optimised A4 report page (RTL/LTR, repeat header, page breaks) + "Save as PDF" | Dev | 4 | 8 | 16 | 8.7 |
| S-09 | Firestore security rules (deny by default, per-class membership, field validation) + Emulator rule tests | Dev | 4 | 6 | 10 | 6.3 |
| S-10 | Hardening: security headers/CSP, App Check, password policy, email-enumeration protection, zod validation, privacy notice + consent checkbox (ar+en) | Dev | 3 | 5 | 8 | 5.2 |
| S-11 | Deployment: App Hosting/Hosting, Firestore region, budget alert, domain/free URL | Dev | 2 | 3 | 6 | 3.3 |
| S-12 | Bug fixing from QA / UAT | Dev | 3 | 5 | 10 | 5.5 |
| | **Dev subtotal** | | **44** | **72** | **123** | **75.8** |
| S-13 | Brand-lite: wordmark, palette, Arabic + Latin type pairing | Design | 3 | 5 | 8 | 5.2 |
| S-14 | About 7 responsive screens on the shadcn kit, Arabic-first with an English check: login, my classes / create / join, members, categories, take attendance, dashboard, PDF report layout | Design | 8 | 12 | 18 | 12.3 |
| S-15 | Hand-off + visual/RTL QA of the build | Design | 1 | 2 | 4 | 2.2 |
| | **Design subtotal** | | **12** | **19** | **30** | **19.7** |
| S-16 | Micro-interactions: save/success tick, toggle feedback, loading/empty states (CSS or Lottie) | Animation | 2 | 4 | 6 | 4.0 |
| S-17 | Test checklist + execution: functional, ar/en, mobile (Android Chrome, iOS Safari), PDF, rule negative tests | QA | 4 | 6 | 10 | 6.3 |
| S-18 | Regression + UAT support | QA | 1 | 2 | 4 | 2.2 |
| | **QA subtotal** | | **5** | **8** | **14** | **8.5** |
| S-19 | Project management (~12%): scope lock, approvals, daily check-ins, handover | PM | 10 | 13 | 18 | 13.3 |
| | **Thin MVP subtotal** | | **73** | **116** | **191** | **121.3** |
| S-20 | Risk buffer **20%** (open questions Q-00/Q-01, compressed gates, RTL edge cases) | All | | | | 24.3 |
| | **Thin MVP total** | | | | | **145.6 h (about 18.2 days)** |

Not applicable (web only): store submission, push notifications, admin panel. The admin panel is out of scope: there is no secretary/admin role in D-01 to D-10.

## 2. Realistic MVP (v1.0): additional work on top of the thin MVP

| ID | Item | Role | O | L | P | PERT h |
|----|------|------|---|---|---|--------|
| R-01 | Shared classes done properly: join request + owner approval, remove servant, transfer ownership (optional class directory if Q-01 says so) | Dev | 6 | 10 | 16 | 10.3 |
| R-02 | Server-side one-click "Download PDF": Cloud Function + headless Chromium rendering the S-08 page, header/footer, page numbers | Dev | 6 | 10 | 20 | 11.0 |
| R-03 | PDPL rights: consent record with timestamp, delete account, delete/export a member's data, class cascade delete (Function), retention setting | Dev | 6 | 10 | 16 | 10.3 |
| R-04 | Security-event audit log (login, member deletion, exports, servant changes), ASVS L2 logging | Dev | 4 | 6 | 10 | 6.3 |
| R-05 | E2E tests (Playwright) for critical flows in ar + en, rule tests and E2E in CI | Dev | 6 | 10 | 16 | 10.3 |
| R-06 | Accessibility (WCAG AA basics) + RTL/LTR polish, real-device fixes | Dev | 4 | 8 | 12 | 8.0 |
| R-07 | Staging environment, Sentry (with PII scrubbing), daily Firestore backups/PITR, alerts | Dev | 3 | 5 | 8 | 5.2 |
| R-08 | Dashboard depth (still D-05 to D-07): per-member history, absentee list per session for الافتقاد follow-up | Dev | 4 | 6 | 10 | 6.3 |
| | **Dev additions** | | **39** | **65** | **108** | **67.8** |
| R-09 | Full brand: logo (2 directions), mini guidelines | Design | 6 | 10 | 16 | 10.3 |
| R-10 | Second revision round, desktop-optimised layouts, empty/error states, PDF report template design | Design | 6 | 10 | 16 | 10.3 |
| R-11 | Design tokens / Figma component library | Design | 3 | 5 | 8 | 5.2 |
| | **Design additions** | | **15** | **25** | **40** | **25.8** |
| R-12 | Logo animation + polished micro-interactions | Animation | 4 | 6 | 10 | 6.3 |
| R-13 | Formal test cases (TC-###), browser/device matrix, ASVS L2 checklist, `npm audit` | QA | 8 | 12 | 18 | 12.3 |
| R-14 | Additional project management (PM total for v1.0 = 20 / 26 / 36) | PM | 10 | 13 | 18 | 13.3 |

## 3. Totals and min to max range

| Scope | Optimistic (O) | PERT | PERT + 20% buffer (**planning figure**) | Pessimistic (P) |
|-------|----------------|------|------------------------------------------|-----------------|
| **Thin MVP v0.1** | 73 h / 9.1 d | 121 h / 15.2 d | **146 h / 18.2 d** | 191 h / 23.9 d |
| **Realistic MVP v1.0** (thin + additions) | 149 h / 18.6 d | 247 h / 30.9 d | **296 h / 37.0 d** | 385 h / 48.1 d |

**Range to quote from:** thin **15 to 18 person-days**, realistic **31 to 37 person-days**. The extremes are 9 to 24 and 19 to 48 days.

### By role and cost (buffer spread pro rata, days)

| Role | Thin days | Thin cost | Realistic days | Realistic cost |
|------|-----------|-----------|----------------|----------------|
| Dev (Andrew + developer) | 11.4 | 11.4 × `{{RATE_DEV}}` | 21.5 | 21.5 × `{{RATE_DEV}}` |
| Design (UI / brand) | 3.0 | 3.0 × `{{RATE_DESIGN}}` | 6.8 | 6.8 × `{{RATE_DESIGN}}` |
| Animation | 0.6 | 0.6 × `{{RATE_ANIMATION}}` | 1.5 | 1.5 × `{{RATE_ANIMATION}}` |
| QA | 1.3 | 1.3 × `{{RATE_QA}}` | 3.1 | 3.1 × `{{RATE_QA}}` |
| PM | 2.0 | 2.0 × `{{RATE_PM}}` | 4.0 | 4.0 × `{{RATE_PM}}` |
| **Total** | **about 18.2** | `{{TOTAL_THIN}}` | **about 37.0** | `{{TOTAL_REALISTIC}}` |

Third-party running costs (Firebase Blaze about USD 0 to 5/month, domain, and so on) are separate and paid by the client. See solution-outline section 4.

---

## 4. Timelines

### 4a. Thin MVP that meets the deadline (only under conditions)

Capacity check: 75.8 h of dev work split across 2 devs is about 38 h each in 4 to 5 days. Andrew also carries PM (about 13 h). **That is roughly 8.5 to 9.5 h/day for both devs, including Saturday, with no buffer left.** The 24 h buffer does not fit inside the week. **The cut list in section 5 is the buffer.**

| Day | Design (2) + Animator | Andrew | Developer |
|-----|------------------------|--------|-----------|
| **Mon 30 Nov (pm)** | Moodboard only after go | Answer Q-00/Q-01/Q-07, scope freeze, proposal gate (or waived if internal) | Repo/env setup prep |
| **Tue 1 Dec** | Brand-lite + attendance and dashboard screens (review at noon), rest of screens, **client approval EOD** | S-01 setup, Firebase, i18n/RTL shell, rules skeleton, **PDF spike (3 h)** | S-02 auth, app layout shell (shadcn, no wait for design) |
| **Wed 2 Dec** | Hand-off, states. Animator: S-16 | S-09 rules + emulator tests, `joinClass` function, dashboard data layer | S-03 classes, S-04 members, S-05 categories |
| **Thu 3 Dec** | Visual/RTL QA on staging | S-07 dashboard UI, S-08 PDF report page, **staging deploy, feature-complete EOD** | S-06 attendance + edit |
| **Fri 4 Dec** | QA checklist (S-17) | Rule negative tests, S-10 hardening + privacy notice, fixes | Fixes, cross-testing. **Client UAT on staging** |
| **Sat 5 Dec** | Regression | UAT fixes, **🔒 prod deploy approval**, S-11, handover | UAT fixes |

**Verdict:**
- **Thu 3 Dec: not feasible** for D-01 to D-10. At best a staging demo of the core flow.
- **Sat 5 Dec: feasible but high-risk.** It needs all of: scope frozen today, design approved within hours on Tue, devs working Saturday and long days, Firestore region decided, cut list pre-approved. Ship it as a **pilot with one class**.
- If any condition fails, the date moves to **Tue 8 to Wed 9 Dec**.

### 4b. Realistic timeline (recommended)

About **3 calendar weeks**. Total dev work with buffer is about 172 h, which is about 11 working days per dev, plus design and QA in parallel.

| Week | Dates | Deliverable |
|------|-------|-------------|
| 1 | 30 Nov to 5 Dec | Thin MVP v0.1 as above, **pilot with one class** (gives the client something by the end of the week) |
| 2 | 6 to 12 Dec | R-01 shared classes, R-02 server PDF, R-03 PDPL rights, R-04 audit log, R-07 staging/backups/Sentry. Design R-09/R-10/R-11 + animation R-12 |
| 3 | 13 to 19 Dec | R-05 E2E, R-06 accessibility/RTL polish, R-08 dashboard depth, R-13 full QA + audit, UAT, **🔒 prod v1.0 about Thu 17 to Sat 19 Dec** |

Phasing it this way meets the client's "end of this week" in spirit and still reaches the security/PDPL baseline before wider rollout. Recommendation: **load real minors' data for more than the pilot class only after v1.0 (R-03/R-04) or at least after S-09 rule tests pass.**

---

## 5. Cut list (pre-approved order if the thin MVP slips)

| Order | Cut | Saves | Consequence |
|-------|-----|-------|-------------|
| 1 | S-16 animation leaves v0.1 | about 4 h dev integration + 4 h animator | Plain UI feedback |
| 2 | Invite-code joining: v0.1 = one servant per class | about 4 to 5 h | Each servant works alone. The model stays the same, so it can be added later without migration |
| 3 | Dashboard: filtered list + % only, no member × session matrix | about 4 h | Less visual. The PDF still shows the table |
| 4 | Bulk paste of names | about 1 h | Members added one by one |
| **Never cut** | S-09 rules + tests, S-10 privacy/consent, RTL, both locales | | Security baseline and D-09 are non-negotiable |

---

## 6. Assumptions behind this estimate

1. Scope = D-01 to D-10 only. No secretary/priest/admin role, no visits (الافتقاد) logging, no WhatsApp/SMS, no Excel, no parent or member login.
2. Single church per class record. Multi-church admin or SaaS is out of scope (R-4).
3. Member data = name (+ optional note). Attendance = present/absent per member, per category, per date.
4. Up to about 20 servants, about 50 classes and about 100 members per class in year 1 (no performance work needed).
5. Thin MVP PDF = browser "Save as PDF" (one extra tap). One-click download is R-02.
6. Client approvals (scope, design, prod) are given **the same day**, within about 4 h. One design revision round in the thin MVP.
7. The client provides or approves the privacy-notice wording and confirms guardian consent. Legal/PDPL advice is not included.
8. The client owns the Firebase/Google Cloud billing account, or approves the agency creating it.
9. UI copy in Arabic (MSA) and English is written by the team. No external translator.
10. No existing data import (paper rosters are entered through bulk paste).
11. Gregorian dates, Western digits by default (agency policy). The Coptic calendar is not included.
12. If Q-00 shows this is an internal/own project, the effort stays the same. Only the gate overhead in PM (S-19) drops, by about 3 to 4 h.

## 7. Top risks affecting the estimate

1. **Deadline (T-1):** the thin MVP leaves no buffer within the week. The cut list is the mitigation.
2. **Andrew overloaded (T-6):** he is lead dev, PM, part of QA, and possibly the client.
3. **Shared-class model undecided (Q-01 / T-4):** it can swing R-01 by ±1 day.
4. **Arabic PDF (T-2):** mitigated by the browser-print approach and the Day-1 spike.
5. **Sensitive data (T-3/T-8):** rules must be tested before real data. The region and cross-border decision rests with the client.
