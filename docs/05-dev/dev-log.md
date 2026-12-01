# 5edma — Dev Log

## 2026-12-01 · TASK-001 · Project scaffold + CI

Status: **Implemented, NOT verified.** The developer session had no shell, so no command (`create-next-app`, `npm install`, lint, typecheck, test, build, `git`) was run. The files below were written by hand to match `create-next-app` (Next 16, TS, App Router, Tailwind v4, ESLint flat config, `src/`). Someone must run the verification steps below before this goes to review.

The folder is not a git repo yet, so there is no `feat/TASK-001-scaffold` branch or commit yet.

### Files
- `package.json`: scripts `dev`, `build`, `start`, `lint` (`eslint .`), `typecheck` (`next typegen && tsc --noEmit`), `test` (`vitest run`), `format` and `format:check`.
- `tsconfig.json`, `next.config.ts` (only `poweredByHeader: false`; headers/CSP and next-intl come later), `eslint.config.mjs`, `postcss.config.mjs`, `vitest.config.ts`, `.prettierrc.json`, `.prettierignore`.
- `src/app/layout.tsx` (`<html lang="ar" dir="rtl">`), `src/app/page.tsx` (placeholder showing only the product name), `src/app/globals.css`.
- `tests/unit/env-example.test.ts`: NFR-001 guard. `.env.example` has exactly the 5 expected keys, all empty.
- `.env.example` (from architecture §6) and `.gitignore` (ignores `.env*` except `!.env.example`, plus `.next`, `.vercel`, firebase logs and `next-env.d.ts`).
- `firebase.json`: Firestore `(default)` database, `location: europe-west1`, rules/indexes paths, and emulators (auth 9099, firestore 8080, UI).
- `.firebaserc`: `default` = `demo-5edma` (emulator-only, so it cannot touch a real project). `dev` and `prod` aliases are placeholders.
- `firestore.rules` (deny-all placeholder) and `firestore.indexes.json` (empty). Both are replaced in TASK-004.
- `.github/workflows/ci.yml`: npm ci → lint → typecheck → unit tests → rules tests (Java 21 + `firebase-tools emulators:exec`, **skipped until `tests/rules/**/*.test.ts` exists**) → build → `npm audit --audit-level=high`. Permissions are `contents: read`.
- `README.md`: setup plus a short "Deploy to Vercel" section.

### How to verify (run in the project root)
```bash
npm install            # creates package-lock.json; commit it (CI uses npm ci)
npm run lint
npm run typecheck
npm test               # expect 2 passing tests
npm run build
npm run format:check   # run `npm run format` first if it complains
npm audit --audit-level=high
npm run dev            # http://localhost:3000 shows "5edma", RTL
```

### Known limitations and risks
- **Not executed.** Versions are caret ranges (`next ^16.0.10`, `react ^19.2.3`, `eslint ^9`, `tailwindcss ^4`, `vitest ^3`, `typescript ^5`). If `npm install` reports a peer conflict, the fastest fix is to compare with a fresh `npx create-next-app@latest` output.
- `typecheck` relies on `next typegen` (Next ≥15.5) to generate `next-env.d.ts` and route types on a clean clone. If it is unavailable, use `next build` before `tsc`, or commit `next-env.d.ts`.
- `package-lock.json` does not exist yet. CI `npm ci` fails until it is committed.
- `firebase.json` `location` only applies if the CLI creates the database. In practice the region is chosen when the database is created in the console, so pick **europe-west1** there.
- Folders from architecture §5 (`messages/`, `src/components`, `src/i18n`, `src/lib`, `tests/rules`) are created by the tasks that fill them. They were not added as empty placeholders.
- Firebase project IDs must start with a letter, so `5edma-dev` / `5edma-prod` (architecture §6) are **invalid IDs**. Use something like `edma-dev` / `edma-prod` and put the real IDs in `.firebaserc`.

### New dependencies
Only what `create-next-app` installs, plus `prettier` (MIT) and `vitest` (MIT). Both are actively maintained. No runtime dependencies besides next/react.

### Follow-ups
- TASK-004 adds the `test:rules` script, `firebase-tools` and `@firebase/rules-unit-testing` devDeps, and `tests/rules/`. The CI step then turns on automatically.
- Connecting the repo to Vercel is manual (see the README). It belongs to Andrew.
