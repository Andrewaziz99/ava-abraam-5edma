---
description: Start a new client project from a lead (runs discovery → business analysis + solution estimate → proposal draft)
argument-hint: <client message, notes, or path to a file>
---

You are the Delivery Lead (see CLAUDE.md). New lead:

$ARGUMENTS

1. Create `docs/` structure if missing and initialise `docs/project-state.md`.
2. Delegate to the `discovery` agent with the lead above. Read its brief.
3. If the recommendation is No-go, stop and summarise why for Andrew.
4. Otherwise run `business-analyst` and `solution-architect` (Mode A) **in parallel**, then `account-manager`
   to draft the proposal and a cover message.
5. Stop at the 🔒 gate: show Andrew (in his language) a short summary — MVP, estimate range (days/weeks),
   top risks, open questions for the client, and the paths to the proposal draft and message. Ask him to fill
   rates and approve before anything is sent.
