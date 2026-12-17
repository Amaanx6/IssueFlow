# Backend Acceptance & Contract Freeze

- **Verified contract version:** `0.3.7` (`docs/api/openapi.yaml`)
- **Postman collection:** `docs/api/postman_collection.json`
- **Coverage matrix:** `docs/api/coverage.md`
- **Automated check script:** `scripts/verify-release-candidate.ps1`

## Clean API-Only Verification Procedure

1. Copy `apps/api/.env.example` to `apps/api/.env` and configure `MONGODB_URI`, `MONGODB_TEST_URI` (isolated replica-set DB), and a 64+ character `JWT_SECRET`. Leave `GITHUB_*` blank to verify local-only mode.
2. Install and build:
   ```powershell
   pnpm install --frozen-lockfile
   pnpm run build
   ```
3. Run the automated suite against the isolated test database:
   ```powershell
   pnpm lint
   pnpm typecheck
   pnpm test
   pnpm test:integration
   ```
4. Import `docs/api/postman_collection.json` into Postman:
   - Keep the cookie jar enabled (`issueflow_session`).
   - Ensure `Origin: http://localhost:5173` and `X-IssueFlow-Request: 1` are sent on all mutations.
   - Use synthetic accounts (`owner.local@example.org`) against the local database only.

## Cleanup & Recovery

- Automated integration tests use isolated collection prefixes on `MONGODB_TEST_URI` and never touch the application database.
- If `MONGODB_URI` is stopped, `GET /api/health` remains `200` (`database: "disconnected"`) and `GET /api/ready` returns `503 DB_UNAVAILABLE`.

## Verification Status & Known Limitations

- **Local execution status:** Run `scripts/verify-release-candidate.ps1` and record the tested commit hash and command outputs after running `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:integration`, and `pnpm run build`.
- **Live GitHub sandbox round trip:** Fixture-based integration tests (`apps/api/test/github.integration.ts`) cover signature validation, worker auth, delivery deduplication, bidirectional sync, PR merge non-closure, completed closure, and installation revocation. Live GitHub App round-trip verification requires authorized sandbox credentials (`GITHUB_APP_ID`, `GITHUB_TEST_INSTALLATION_ID`, `GITHUB_TEST_REPOSITORY_ID`).
- **Approved deferrals:** None.
