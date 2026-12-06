# Release checklist v0.1.0 (go / no-go)

Status: DRAFT. Every box is unticked: nothing has been run, deployed or verified. Sources: `docs/06-qa/test-plan.md` §5a and §6, `docs/07-release/deploy-checklist.md` (manual console steps B1 to B7, smoke test section C).

**Production promotion requires Andrew's explicit written approval in chat.**

## 1. Version tag plan
- [ ] The folder is not under git yet. First step: `git init`, check `.gitignore` (no `.env*` except `.env.example`), first commit, then create the GitHub repo and push (Andrew). Do this before anything else.
- [ ] `package.json` version is `0.1.0` (already set).
- [ ] After production approval and a passing prod smoke test: tag `v0.1.0` (annotated) on the released commit and push the tag. Not before.
- [ ] v0.2 (offline, CR-004, TASK-014 to TASK-024) is developed on a branch (for example `feat/offline-v0.2`) so `main`/the `v0.1.0` tag stays releasable for hotfixes (`v0.1.x`).

## 2. QA gate (test-plan §5a)
- [ ] All 63 v0.1 P1 TCs pass (list in §5a). TC-094 to TC-113 (v0.2) excluded.
- [ ] P2: 95% or more pass (24 TCs), each failure has a bug. P3 best effort.
- [ ] Real-device matrix executed: Android Chrome and iPhone Safari at minimum.
- [ ] `src/app/(app)/classes/[classId]/` is deleted (TC-092).
- [ ] No open Critical/High bugs (or Andrew accepts the risk in writing).
- [ ] `docs/06-qa/release-readiness-0.1.0.md` written and says Go.

## 3. CI and manual verify commands
Dev-log states none of these were run for CR-001 to CR-006 and TASK-019.
- [ ] CI green on the first run (lint, typecheck, unit, rules, build, audit).
- [ ] `npm run lint`
- [ ] `npm run typecheck`
- [ ] `npm test`
- [ ] `npm run test:rules` (needs Java 21, port 8080 free)
- [ ] `npm run build`
- [ ] `npm audit --omit=dev --audit-level=high` and `npm audit --audit-level=critical`: no findings (or documented dev-only exception).

## 4. Security
- [ ] No secrets in the repo: `git grep -iE "api[_-]?key|secret|password|private_key"`; only the emulator placeholder `demo-api-key` and test fixtures appear. `.env*` ignored except `.env.example`.
- [ ] Firebase browser API key restricted by referrer and API (deploy-checklist B4), per project.
- [ ] Security headers present on the preview and prod URL: CSP, HSTS, nosniff, Referrer-Policy, Permissions-Policy, X-Frame-Options; no `X-Powered-By`. securityheaders.com grade A or better.
- [ ] No CSP violations in the console during the full flow (dev-log TASK-013 verification steps).
- [ ] Second-account isolation: account B opening A's `/class?c=<id>` shows "Class not found"; console `getDoc`/`getDocs` on A's data returns `permission-denied`.
- [ ] Email enumeration protection on; Firestore created in production mode; rules and indexes deployed and indexes built (B1, B3).

## 5. PWA install check
- [ ] Chrome DevTools: manifest has no errors, service worker activated, installable.
- [ ] Android Chrome: install button and install work; opens standalone in Arabic RTL.
- [ ] iPhone Safari: Share, Add to Home Screen steps dialog; launch standalone.
- [ ] Install button hidden when installed and in print.

## 6. Smoke test
- [ ] Vercel Preview (dev Firebase project): deploy-checklist section C steps 1 to 12.
- [ ] Andrew reviews the preview result.
- [ ] Approval gate: Andrew's explicit written "yes" in chat.
- [ ] Production URL (prod Firebase project): section C again; test accounts deleted afterwards. At minimum TC-063, TC-077, TC-084.

## 7. Rollback plan (see `deploy-checklist.md` D)
- App: Vercel, Deployments, previous good deployment, Promote to Production (instant).
- Rules: redeploy the previous `firestore.rules` (and indexes) from git: `npx firebase deploy --only firestore:rules --project <prod-id>`. Keep the previous rules file tagged or committed before each deploy.
- Data: no schema migrations in v0.1, so no data rollback. Users with the installed PWA pick up the rolled-back version on next online launch.
- Notify: Andrew (owner); servants via the agreed channel (pending).

## 8. Monitoring after launch (first 72 h)
- [ ] Vercel: deployment status and runtime errors/logs daily.
- [ ] Firebase console: Authentication users count, Firestore usage against the free-plan quotas (reads, writes, storage).
- [ ] Ask 2 to 3 servants for feedback after the first Sunday; log bugs under `docs/06-qa/bugs/`.
- [ ] No analytics or crash reporting is installed (privacy decision); monitoring is by console dashboards and user reports only.

## 9. Docs and handover
- [ ] `release-notes-v0.1.md` reviewed by Andrew (ar and en).
- [ ] `changelog.md` and `handover.md` reviewed.
- [ ] `docs/project-state.md` updated after release.
