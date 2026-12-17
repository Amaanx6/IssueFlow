# Release evidence and assessment handoff

Status: **not approved for publication**. Phase 6 preparation does not imply release acceptance.

## Recorded local results

Developer terminal output from 17 December 2026, before the final navigation correction:

| Gate | Observed result |
| --- | --- |
| Lint | 3 tasks passed |
| Typecheck | 4 tasks passed |
| Unit tests | 13 passed |
| Integration tests | 21 passed |
| Production build | Passed; 522.50 kB main chunk warning |
| Browser E2E | Failed on hidden account email; subsequent run failed on hidden Overview heading |
| Latest navigation correction | Rerun not supplied |
| Clean clone verification | Pending |
| HTTPS deployment and proxy | Pending |

These are historical results, not a fresh run of this release candidate.

## Reproduce from a clean clone

Use Node 24 and pnpm 11.25.0. Copy `apps/api/.env.example` to `apps/api/.env`, set a random JWT secret of at least 64 characters, and configure separate replica-set application and `issueflow_test` databases. Never use production data for tests. Run from the root on Windows:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/verify-release-candidate.ps1
```

The script stops on the first nonzero native command exit. Record the commit hash (`git rev-parse HEAD`) and sanitized output. Do not report skipped checks as passes.

## Production smoke checklist

Use an explicitly approved isolated preview before production. Configure the exact HTTPS origin and server-only environment variables. The current Vercel Services routing differs from the PRD root-function topology; reconcile or obtain approval before release. Do not change DNS or publish as part of this checklist.

- [ ] Health returns JSON 200 and readiness returns JSON 200 with a connected database.
- [ ] Unknown `/api` descendant returns JSON 404; missing asset returns 404; HTML deep links load the SPA.
- [ ] Register a synthetic user, log in, refresh and inspect HttpOnly, Secure, SameSite and host-only cookie attributes without recording values.
- [ ] Create a project and issue, add a second synthetic account, assign the issue and change status. Refresh a direct issue link and confirm persistence.
- [ ] Verify outsider denial and no dashboard leakage; sign out and verify protected routes reject the session.
- [ ] Repeat cold/warm requests and the smoke journey on the approved proxy hostname if applicable.
- [ ] Record actual URL, commit, date and results; check public links signed out.

## Demonstration evidence

Use synthetic accounts and genuine UI actions. Capture populated projects, issue history, board and mobile view at 390 px, plus desktop at 1440 px and tablet at 768 px. Exercise keyboard navigation, status changes without dragging and error recovery. Review screenshots for secrets and personal data before adding them to `docs/images`. Existing screenshots are not proof of the current release.

## Code0 assessment requirement

Only activity A is verified. The assessment requires three to five genuine activities. Use the following two tasks in the Code0 VS Code extension, then record actual prompts, suggestions, diffs and independent results in `docs/code0-usage.md`.

1. D: Open `apps/web/e2e/browser.mjs`. Provide the sanitized hidden-email and hidden-heading errors. Ask Code0 to review the navigation correction and propose a regression covering collapsed mobile navigation and desktop behavior. Run `pnpm test:e2e`.
2. E: Open `apps/api/test/issues.integration.ts` and the issue mutation implementation. Ask Code0 to review whether two concurrent clients editing the same version produce one success, one 409 and exactly one update event. Ask for the smallest missing deterministic regression, if any. Run `pnpm test:integration`.

Do not count these prompts as completed activities until real Code0 contributions and verification exist.

## Tracked-file review and release decision

Run `git status --short`, `git ls-files` and `git diff --check`. Review tracked environment files, credentials, private keys, build output, dependencies, internal notes and unrelated archives. Review history for accidental secrets; rotate any exposed credentials. Do not delete assessment evidence or publish without approval.

Outstanding gates: clean-clone checks, latest E2E rerun, complete PRD section 11 matrix, accessibility and responsive evidence, deployment routing reconciliation and smoke tests, current screenshots, two genuine Code0 activities, final tracked-file review and publication authorization. GitHub live sandbox round-trip is also unverified. No employer submission has been sent.
