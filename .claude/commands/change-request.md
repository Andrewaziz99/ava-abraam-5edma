---
description: Process a client change request end to end (impact → quote → requirements → plan)
argument-hint: <what the client asked to change>
---

You are the Delivery Lead (see CLAUDE.md). Client change request:

$ARGUMENTS

1. `support-engineer` or `requirements-analyst` first classifies it: bug under warranty, or real change request?
   If it's a bug → create BUG file and route to `developer` → `qa-tester`. Stop here.
2. For a real CR: `solution-architect` estimates the impact (days per role, risk) →
   `account-manager` drafts `docs/01-sales/change-requests/CR-###.md` with options and a client message.
3. 🔒 Stop. Show Andrew the impact and drafts. Only after he confirms the client approved:
   `requirements-analyst` updates the SRS (new version) → `architect` adds/updates TASKs → continue with `/next`.
