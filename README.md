# IssueFlow

Register at /register, sign in at /login and refresh / to restore the current account.
Sign out of all devices to invalidate previous sessions. The connectivity panel is
available at /status. Email ownership is not verified, so use non-sensitive test accounts.

[Code0 activity A](docs/code0-usage.md) contributed session verification and
logout invalidation in [PR #1](https://github.com/Amaanx6/IssueFlow/pull/1).

Use Node 24.22.2 and pnpm 11.25.0. From the repository root run
`pnpm install --frozen-lockfile` and `pnpm dev`. Open http://localhost:5173.

Before starting development, copy `apps/api/.env.example` to `apps/api/.env` if missing. Set `JWT_SECRET` to a private random value of at least 64 characters. Set
`MONGODB_URI` to an Atlas or local replica set URI. Restart development after
editing the file. Leave it empty to exercise the unavailable state.

Check `/api/health` and `/api/ready` on port 4000 directly or through Vite on
port 5173. Health reports connection state. Readiness returns 503 until a
database ping succeeds. Use Retry to check again.

Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` from the root.
Unit tests require no database credentials. For `pnpm test:integration` set
`MONGODB_TEST_URI` to a separate writable replica-set database named issueflow_test.
Each run uses unique collections and removes only those collections.

For standalone production run pnpm build and pnpm start with NODE_ENV=production,
an HTTPS WEB_ORIGIN, JWT_SECRET and MONGODB_URI targeting issueflow in the host
environment. The Vercel entry is api/index.mjs. Set the same private variables
on the host, keep the project root at repository level and use vercel.json.
Git-triggered deployments are disabled pending explicit release approval.
