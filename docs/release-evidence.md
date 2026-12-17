# Submission checklist and verification record

[README](../README.md) · [Acceptance matrix T01–T22](../PROJECT_REQUIREMENTS.md#11-release-proof-and-review-checklist) · [Code0 evidence](code0-usage.md)

## Local verification, 18 December 2026 IST

The candidate included the issue retry, GitHub discussion and project trash patch. The checks used a clean local clone reconstructed from the provided source archive and patches. The deployed revision and public repository history were not checked.

| Check | Result |
| --- | --- |
| Node 24.24.0, pnpm 11.25.0, frozen install | Passed |
| Build, lint, typecheck | Passed, 3 build tasks, 3 lint tasks, 4 typecheck tasks |
| Unit tests | 13 passed across web and API |
| API integration | 25 passed across 7 files using MongoDB 7.0.14 on a disposable single-node replica set. GitHub used a mock provider. |
| Database setup | Ran the index initialization JavaScript against a fresh development database. It listed 17 collections. The compiled server returned connected health and ready status. |
| Browser automation | Incomplete. The Playwright browser download returned 403. With Chromium 158 and Node's tsx loader, the suite stopped waiting for “Explore the product”. The landing page renders “Explore IssueFlow”. |
| Screenshot walkthrough | Captured projects, board, issue history, tablet and mobile screens using the built app, a test account and API-created records. This separate exercise did not complete the browser suite. |
| Production | The developer reported repository linking, GitHub issue creation and completed closure propagation. The later retry, discussion and deletion changes still need a deployed retest. |

## Before submission

- [x] Document setup, data flow, GitHub configuration and recovery.
- [x] Include populated [projects](images/projects.png), [board](images/board.png), [history](images/history.png), [tablet](images/tablet.png) and [mobile](images/mobile.png) views.
- [ ] Reconcile the landing-page locator in [browser.mjs](../apps/web/e2e/browser.mjs) with [LandingPage.tsx](../apps/web/src/features/landing/LandingPage.tsx). Rerun the entire browser journey and resolve any subsequent failures.
- [ ] Record at least two additional genuine Code0 contributions. Add the actual inputs, output, decisions and checks to the activity log. Update the README count.
- [ ] Run the final checks on the exact submission commit with a disposable test replica set. Record the commit hash, date and sanitized output.
- [ ] Test the deployed application with synthetic accounts. Refresh a private route, verify a JSON 404 for an unknown API path and check that logout prevents private access. Verify a nonmember cannot open the project.
- [ ] Create an issue on a sandbox project and retry after an interrupted response. Verify one local issue and one GitHub issue. Comment and close on GitHub. Check the comment, author, closer and Done status. Test a merged PR with a closing reference and replay a webhook delivery.
- [ ] Move a disposable linked project to Trash. Verify the repository survives, then restore the project twice to return to Active. Check the Actions worker run.
- [ ] Review the remaining acceptance matrix including keyboard operation and recovery. Inspect the diff, tracked files and history for secrets, local configuration and generated output.
- [ ] Confirm the public repository, deployment, README images and evidence links work in a signed-out browser. Include the final repository and application URLs in the submission.

### Reproduce the automated checks

From a clean checkout, configure the local environment as described in the README. The [verification script](../scripts/verify-release-candidate.ps1) stops on the first failure.

```powershell
git rev-parse HEAD
git status --short
git diff --check
git ls-files
powershell -ExecutionPolicy Bypass -File scripts/verify-release-candidate.ps1
```

### Two proposed Code0 reviews

These prompts are suggestions for work in the extension. Neither counts as completed evidence.

1. **Browser regression.** “Compare apps/web/e2e/browser.mjs with apps/web/src/features/landing/LandingPage.tsx. The desktop test times out on Explore the product. Suggest the smallest locator correction that still verifies the intended hero link and its #product destination. Explain how to avoid matching the navigation or footer.” Verify with `pnpm test:e2e`.
2. **Concurrent retries.** “Review apps/api/src/modules/context.ts, apps/api/src/modules/issues/routes.ts and apps/api/test/github.integration.ts. The existing connected-project test retries sequentially. Design a deterministic test for two simultaneous identical requests sharing one Idempotency-Key. Check issue count, receipt count, activity count and outbound job count. Explain any race you find.” Verify with `pnpm --filter @issueflow/api test:integration`.
