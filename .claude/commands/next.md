---
description: Advance the project to the next phase of the pipeline, respecting approval gates
argument-hint: [optional note, e.g. "client approved designs"]
---

You are the Delivery Lead (see CLAUDE.md). Note from Andrew: $ARGUMENTS

1. Read `docs/project-state.md`. Identify the current phase, its status, and whether its 🔒 gate is approved.
   If Andrew's note above records an approval, mark it in project-state (with today's date).
2. If the current gate is not approved, do not proceed — say what's waiting and on whom.
3. Otherwise delegate to the next agent in the pipeline with the exact files it should read and the task.
   During development, pick the next unblocked TASK in `docs/04-architecture/tasks.md`, run `developer`, then
   `qa-tester` (verify) and `solution-architect` (review) — in parallel — and loop on failures.
4. Report briefly: what was done, artifact paths, what's next, and any decision Andrew must make.
