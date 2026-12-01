# Discovery Brief — Andrew Michel / 5edma (خدمة) — Church service attendance web app

Date: 2026-11-30 · Source of lead: agency intake website, REQ-261129-G9QX (submitted 2026-11-29 23:17 UTC) · client_language: **ar+en**
(Intake form was in English. The idea was written in Egyptian Arabic mixed with English terms. The client asked for "Both" languages.)

> **FLAG: client identity.** The client name on the intake matches the agency owner (Andrew). This could be an internal/test lead, a personal or church-volunteer project, or a different person with the same name. We are treating it as a real lead, but **Andrew must confirm which it is** before any proposal (see Q-00). Contact details stay in `client-intake.md` only and are not copied here.

## 1. Summary
- Web app for church **servants (خدام)** to record attendance of the **people they serve (مخدومين)** under categories each servant defines (القداس، التسبحة، درس الكتاب، الإيشارب، ...).
- Flow: servant logs in → creates a class/family (فصل / أسرة) if it doesn't exist yet → registers members → takes attendance per category → dashboard filtered by date/category → export to PDF.
- Web only. Everything needs to be designed (no brand yet). Bilingual Arabic + English UI.
- Deadline is "end of this week" (about Thu 3 – Sat 5 Dec 2026): **4–5 working days, including design**.
- **Recommendation: Go-with-conditions.** The scope is small and fits our stack well. The conditions are a strict MVP scope, compressed gates, and basic handling of minors'/religious data.

## 2. Client & context
- **Facts (intake):** Egypt. Project name "5edma" (Franglish for خدمة = "service/ministry"). Target users: "servants". Project type: web app / dashboard. No existing designs or brand.
- **Domain context (fact, general knowledge):** In Coptic Orthodox churches, "Sunday School" (مدارس الأحد) is organised into classes/families (فصول/أسر) led by volunteer servants. Attendance and follow-up visits (الافتقاد) are a core weekly activity, and many churches still track them on paper or in spreadsheets.
- No company website or existing app to research. The lead looks like an individual servant or a church, not a business.
- **Regulation (facts):** Egypt PDPL Law 151/2020. Its Executive Regulations were issued Nov 2025 (Ministerial Decree reported as No. 816/2025), with a one-year compliance window that ends around Nov 2026, so it applies now. **Religious beliefs and all children's data count as *sensitive* data**, and guardian consent is required for children. Sources: [Al Tamimi](https://www.tamimi.com/news/from-policy-to-practice-egypt-issues-executive-regulations-of-the-personal-data-protection-law), [CMS](https://cms.law/en/are/legal-updates/egypt-s-pdpl-executive-regulations-issued-one-year-compliance-countdown-begins), [Chambers](https://chambers.com/articles/a-first-look-at-egypt-s-personal-data-protection-executive-regulations), [Forvis Mazars](https://www.forvismazars.com/eg/en/insights/news-and-publications/the-future-of-digital-trust) (the under-15 consent age comes from a secondary source and needs verifying).
- ASSUMPTION: many مخدومين are minors (Sunday school). The "الإيشارب" category may point to a girls' or women's group.

## 3. Goals & success metrics
- **Goal (stated):** Replace manual attendance with a simple tool. Servants take attendance by categories and filter results by category and date.
- **Implied goal (ASSUMPTION):** Spot absent members quickly so servants can follow up (افتقاد), and produce printable reports for the service secretary (أمين الخدمة) or priest.
- **Success metrics:** not stated. Candidate metrics (ASSUMPTION): time to take one session's attendance under 1 minute, every servant of a class onboarded in week 1, PDF report generated without manual editing.

## 4. Users & platforms
- **Users (stated):** servants (خادم/خادمة).
- **Not stated / unknown:** whether there is a service secretary / admin role, whether several servants share one class, whether مخدومين or parents ever log in (assumed **no**), and how many churches, classes and members there are.
- **Platform (stated):** web browser only. ASSUMPTION: mostly used on phones during or after the session, so the UI must be mobile-first, responsive and RTL-first.

## 5. Features as stated by client
| ID | Feature (verbatim-ish) |
|----|------------------------|
| D-01 | Servant logs in (login). |
| D-02 | Servant creates a family/class (أسرة / فصل) **if they can't find theirs**. This implies a shared, searchable list of existing classes. |
| D-03 | Servant registers the names of served members (مخدومين). |
| D-04 | Attendance/absence is taken based on **categories the servant defines** (e.g., القداس، التسبحة، درس الكتاب، الإيشارب، ...). |
| D-05 | Servant has a dashboard. |
| D-06 | Dashboard filter by time/date. |
| D-07 | Dashboard filter by category. |
| D-08 | Export the filtered results as PDF. |
| D-09 | Bilingual interface: Arabic + English ("Preferred language: Both"). |
| D-10 | Full design needed: no existing designs or brand. |

Anything beyond these (WhatsApp reminders, absence alerts, visit logging, parent portal, points/rewards, Excel export, multi-church admin) is **not requested** and must not appear in scope unless the client asks for it.

## 6. Constraints
- **Budget signal:** none given. ASSUMPTION: low budget (individual or church volunteer project), or internal/no budget if this is Andrew's own project.
- **Deadline:** "End of this week". Today is Mon 2026-11-30, so the target is about Thu 3 – Sat 5 Dec. That leaves **4–5 working days for requirements, design, build, QA and deploy**. This is only realistic for a thin MVP with a lightweight design (component library plus a simple brand) and same-day approvals.
- **Tech (stated):** web. Our default fit is Next.js + Firebase (Auth, Firestore) or Flutter web. Arabic PDF export needs RTL font shaping, which is a known pitfall. To be decided by `solution-architect`.
- **Legal:** Egypt PDPL. The data covers religion (by nature of the app) and likely minors, so it is sensitive. Minimum needs: least-privilege access (a servant sees only their class), privacy notice, data-minimisation (names only unless more is requested), guardian-consent question, and a hosting/data-location decision.

## 7. Competitors / references
| Name | Link | What to learn |
|------|------|---------------|
| Sons of Light (أبناء النور) | [App Store](https://apps.apple.com/eg/app/sons-of-light/id1457872385) | Coptic Sunday-school platform: attendance, visits, points, reports for service leaders. The closest local reference. Shows the roles (servant / أمين خدمة / priest). |
| Ichthus | [App Store](https://apps.apple.com/ly/app/ichthus/id1478510921) | Free servant + served app covering absence, activities, follow-up. Benchmark for a "free alternative exists" objection. |
| Parish apps (e.g., كنيسة العذراء والأنبا موسى) | [App Store](https://apps.apple.com/us/app/-/id1524192984) | Per-church apps that track attendance at services and prayers and support الافتقاد. Shows per-church customisation demand. |
| Planning Center Check-Ins | [planningcenter.com](https://www.planningcenter.com/check-ins) | Western standard. Reports filtered by event type, date and classroom, which is a good model for D-06/D-07. |
| ChurchTrac Church Connect | [churchtrac.com](https://www.churchtrac.com/support/entering-attendance-with-church-connect) | Leaders mark attendance on their phones. Simple roster UX worth copying. |
| Spreadsheet / Google Forms (status quo) | n/a | The real competitor. The app must be faster than a paper sheet. |

Takeaway: free Coptic tools already exist, mostly as mobile apps. 5edma's angle would be **web, no install, servant-defined categories, quick PDF reports**.

## 8. Qualification (BANT+)
| Criterion | Score (1–3) | Evidence |
|-----------|-------------|----------|
| Budget | 1 | No signal. Likely volunteer/personal or internal. |
| Authority | 2 | The submitter seems to be the decision maker, but if a church will use it, a priest or service secretary may need to approve. Unknown. |
| Need | 3 | Clear, specific pain with concrete categories and flow. |
| Timeline | 1 | "End of this week" with full design and bilingual UI. Extremely tight. |
| Fit | 3 | Small CRUD + dashboard + PDF web app. Squarely in our Next.js/Firebase stack. |
| Risk | 2 | Sensitive data (religion, minors), Arabic PDF, scope creep toward a full church-management system, unclear client identity. |
| **Total** | **12 / 18** | |

**Recommendation: Go-with-conditions.**
1. Andrew confirms the client identity and commercial nature (paid, internal, pro-bono or portfolio).
2. Scope is frozen to D-01…D-10 as a **week-1 MVP**. Everything else goes to a phase-2 backlog.
3. Design is lightweight: one simple brand, a component-library UI and about 6–8 screens, approved in one round.
4. Gates are compressed: proposal, scope and design approvals within hours, not days. If the client can't approve that fast, the deadline moves.
5. A PDPL baseline is included (access control per class, privacy notice, minimal data).

## 9. Risks & red flags
- **R-1 Unrealistic timeline.** 4–5 days for design, build, QA and deploy, with bilingual UI and Arabic PDF. The cut will come out of quality or scope unless the MVP is very thin.
- **R-2 Client identity/self-dealing.** The lead matches the agency owner, so it may be a test of the pipeline. If so, decide whether gates and pricing apply.
- **R-3 Sensitive data.** Religious affiliation is implicit and minors are likely. A PDPL obligation applies. A breach would cause reputational harm to the church and the agency.
- **R-4 Hidden multi-tenant scope.** "Create the class if you can't find it" implies a shared directory across servants, and maybe across churches. That raises questions of who owns, approves and merges duplicates, and whether this is one church or many (a SaaS).
- **R-5 Role creep.** A service secretary or priest dashboard, the visits/follow-up module, WhatsApp messaging and parent access are the natural next asks. Together they could triple the scope.
- **R-6 Arabic PDF export.** RTL shaping and font embedding need a spike early in the build.
- **R-7 Free competitors** (Sons of Light, Ichthus) could weaken willingness to pay.
- **R-8 IP/ownership.** Unclear whether the app belongs to the client, a church or the agency, which matters if it may later become a product.

## 10. Open questions → discovery call
See `docs/00-discovery/discovery-call-questions.md` (Arabic first, then English, 25 questions). Top 3:
1. Q-00 (internal to Andrew): Is this a real external client, an internal or test project, or your own church project? Is it paid?
2. Q-01: Is this for one church or several? Can a servant see classes created by other servants?
3. Q-07: What exactly must be live by the end of the week? Is a first version with login, classes, members, attendance, filter and PDF enough?

## 11. Recommended next step
1. **Andrew answers Q-00** (identity and commercial nature). This is a 5-minute decision.
2. Hold a 20–30 min discovery call or WhatsApp voice exchange today on the top ~10 questions.
3. Run `business-analyst` and `solution-architect` in parallel the same day (MVP scope cut plus effort estimate, with an Arabic-PDF spike flagged), then `account-manager` for a one-page proposal. Prices stay `{{RATE}}`.
4. If the deadline can't move, plan the work as: Day 1 requirements + design, Days 2–4 build, Day 5 QA + deploy.

---
### Appendix A — Assumptions register
- ASSUMPTION: مخدومين do not log in. Only servants have accounts.
- ASSUMPTION: Members are mostly minors. Only names are stored unless more fields are requested.
- ASSUMPTION: Categories are defined per class by its servant(s), not globally.
- ASSUMPTION: Attendance is a present/absent flag per member, per category, per date.
- ASSUMPTION: The UI is mobile-first and responsive, used on phones during or after sessions.
- ASSUMPTION: Low or no budget. Possible pro-bono, internal or portfolio project.
