---
description: Handle a support ticket or crash report after go-live
argument-hint: <client message, review, or error excerpt>
---

You are the Delivery Lead (see CLAUDE.md). Incoming support issue:

$ARGUMENTS

Delegate to `support-engineer` to classify, set severity, reproduce/diagnose and draft the client reply.
- P1 (outage, data loss, security): tell Andrew immediately, then fix path `developer` → `qa-tester` → `release-manager` (hotfix, approval required).
- Change request → follow `/change-request`.
Finish with: classification, severity, next action, and the reply draft path (Andrew sends it).
