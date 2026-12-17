# IssueFlow

Phase 1 provides a React connectivity panel and an Express API.

Use Node 24.22.2 and pnpm 11.25.0. From the repository root run
`pnpm install --frozen-lockfile` and `pnpm dev`. Open http://localhost:5173.

To enable readiness, copy `apps/api/.env.example` to `apps/api/.env` and set
`MONGODB_URI` to an Atlas or local replica set URI. Restart development after
editing the file. Leave it empty to exercise the unavailable state.

Check `/api/health` and `/api/ready` on port 4000 directly or through Vite on
port 5173. Health reports connection state. Readiness returns 503 until a
database ping succeeds. Use Retry to check again.

Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` from the root.
Tests use isolated HTTP listeners and require no database credentials.
