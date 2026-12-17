# IssueFlow

A team can report a bug in IssueFlow, assign it to a developer and follow the fix through GitHub. The issue keeps its project key, discussion and change history as it moves from **To do** to **In progress** to **Done**.

[Open IssueFlow](https://issueflow.mubashirbuilds.me) · [Repository](https://github.com/Amaanx6/IssueFlow) · [Local setup](#local-setup) · [Architecture](#architecture)

## Product demo

<video controls preload="metadata" width="100%" poster="docs/images/board.png" src="apps/docs/product-demo.mp4">
  <a href="apps/docs/product-demo.mp4"><img src="docs/images/board.png" alt="Play the IssueFlow walkthrough showing the checkout board and GitHub sync"></a>
</video>

[▶ Watch the product demo](apps/docs/product-demo.mp4) · Follow an issue from the team dashboard to GitHub and back.

## Try the workflow

1. Register an account and create **Checkout experience** with the key `PAY`. To try collaboration, register a second account in a private window and add it by email.
2. Create **Prevent duplicate orders on payment retry**. Choose a priority, assignee and due date. The first issue in a fresh project receives the key `PAY-1`.
3. Move the issue on the board or use its status menu. Open the issue, add a comment and inspect History. Reload its direct URL and compare the saved status with the dashboard.
4. Optionally connect a sandbox repository **before creating a new issue**. Follow the remote issue link, comment on GitHub and close it as completed. Return to the issue to check its status, GitHub discussion and closing account.

The landing page uses sample data. Authenticated screens read the API. You can use projects, membership, search, filters, labels, boards, comments, activity and notifications without GitHub.

### Screenshots

These captures use a synthetic account and records created through the API on a local test replica set. Select any image for the full view.

| Projects | Issue details and history |
| --- | --- |
| [![Four active projects](docs/images/projects.png)](docs/images/projects.png) | [![PAY-3 with discussion and activity](docs/images/history.png)](docs/images/history.png) |

#### Landing page

The public preview lets visitors try the issue list, board and filters with sample data before creating an account.

<p>
  <a href="docs/images/landing-1440.png"><img src="docs/images/landing-1440.png" width="73%" alt="IssueFlow landing page and interactive checkout project preview on desktop"></a>
  <a href="docs/images/landing-390.png"><img src="docs/images/landing-390.png" width="21%" alt="IssueFlow landing page on mobile"></a>
</p>

## Architecture

```mermaid
flowchart LR
  UI["React 19 + Vite"] -->|"/api"| API["Express 5"]
  Schema["Shared Zod contracts"] -.-> UI
  Schema -.-> API
  API -->|"transaction"| DB[("MongoDB replica set")]
  DB <-->|"jobs and links"| Worker["Sync worker"]
  Worker -->|"REST"| GH["GitHub"]
  GH -->|"signed webhook"| API
  Actions["GitHub Actions"] -->|"worker request"| Worker
```

| Location | Responsibility |
| --- | --- |
| [apps/web](apps/web) | React Router, TanStack Query, Axios, Tailwind CSS and dnd-kit. The client keeps drafts locally and refreshes affected queries after writes. |
| [apps/api](apps/api) | Express routes, authentication, authorization, Mongoose models, transactions and GitHub synchronization. |
| [packages/shared](packages/shared) | Browser-safe TypeScript types and Zod contracts for inputs, responses and errors. |
| [turbo.json](turbo.json) | Build ordering and task caching across pnpm workspaces. |
| [vercel.json](vercel.json) | One public origin. API requests go to Express. The web service serves Vite assets and handles client-side routes. |

### What happens when someone creates an issue

1. The browser posts to `/api/projects/:projectId/issues` with its session cookie, request header and an idempotency key. Retrying the unchanged draft in the same open form reuses the key.
2. The API validates the session, input, project access, assignee and labels. It checks an actor-scoped receipt. A matching retry returns the saved response. Reusing a key with different input returns a conflict.
3. A MongoDB transaction increments the project counter and saves the issue, activity, applicable notifications, receipt and any GitHub job. External network calls run outside the transaction.
4. The worker links the GitHub issue to the local ID. A signed webhook queues incoming changes. The worker reads the remote state and compares it with the last synchronized snapshot before applying changes.

### GitHub synchronization and recovery

The GitHub App installation grants repository access. OAuth identifies the account that authorized the project connection. A link stores both the local issue ID and remote issue ID, plus a snapshot of synchronized fields.

```mermaid
flowchart TD
    Local["IssueFlow change"] --> Out["Outbound job"]
    Remote["GitHub issue or PR event"] --> Signature{"Valid webhook signature?"}
    Signature -->|No| Reject["Reject delivery"]
    Signature -->|Yes| Delivery["Deduplicate delivery ID"]
    Delivery -->|New matching event| In["Inbound job"]
    Out --> Queue[("MongoDB sync operations")]
    In --> Queue
    Queue --> Lease["Worker claims a lease"]
    Lease --> Verify["Check access and connection generation"]
    Verify --> Direction{"Job direction"}
    Direction -->|Outbound| Write["Find or update the remote issue"]
    Direction -->|Inbound| Read["Read current GitHub state"]
    Write --> Save["Save remote link and snapshot"]
    Read --> Reconcile["Reconcile fields or apply PR closing references"]
    Reconcile --> Save
```

- **Closing an issue.** GitHub's completed closure maps to Done. A merged pull request can also close a linked issue when its body contains a reference such as `Fixes #42` or `Fixes PAY-3`. A mention alone leaves the issue open.
- **Reading discussion.** When the issue panel opens, the API checks project access and the linked remote ID, then fetches GitHub comments and the closing account. The panel refreshes every minute while open. Local comments remain separate.
- **Recovering from failures.** The worker schedules transient failures for retry. A field conflict requires owner review. Revoked access can pause the connection. The [scheduled workflow](.github/workflows/github-sync.yml) requests work every five minutes and also supports manual dispatch.

## Local setup

Use **Node.js 24.x**, **pnpm 11.25.0**, Git and MongoDB Atlas or a writable local replica set. A standalone MongoDB server cannot run the multi-document transactions. Commands below use PowerShell from the repository root.

```powershell
git clone https://github.com/Amaanx6/IssueFlow.git
Set-Location IssueFlow
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile
if (!(Test-Path apps/api/.env)) { Copy-Item apps/api/.env.example apps/api/.env }
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

Paste the generated value into `JWT_SECRET` in the local `apps/api/.env` copied from [the example](apps/api/.env.example). Keep the example free of credentials. The following example assumes an existing local replica set named `rs0`. For Atlas, substitute your private connection strings with the appropriate database names.

```dotenv
NODE_ENV=development
PORT=4000
WEB_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/issueflow_dev?replicaSet=rs0
MONGODB_TEST_URI=mongodb://127.0.0.1:27017/issueflow_test?replicaSet=rs0
JWT_SECRET=<replace-with-the-generated-64-character-value>
```

Use a disposable test database named exactly `issueflow_test`. Keep production credentials out of both local URIs. Leave GitHub credentials blank for the core workflow.

```powershell
pnpm build
```

On a fresh database, **[initialize the application indexes](docs/architecture/backend.md#initialize-development-indexes)** before creating records. Then start both services.

```powershell
pnpm dev
```

Open [localhost:5173](http://localhost:5173). Vite proxies `/api` to port 4000. In a second terminal, check both endpoints.

```powershell
Invoke-RestMethod http://localhost:5173/api/health
Invoke-RestMethod http://localhost:5173/api/ready
```

Health reports process and database state. Readiness requires a successful database check. A 503 means the API cannot confirm database availability. Check the URI, network access and database credentials. Restart the API after changing its environment.

## GitHub and deployment

Follow the [GitHub App setup](docs/github-environments.md) for credentials, callbacks, webhook subscriptions and worker scheduling. Account authorization, app installation and project linking are three separate steps.

Deploy from the monorepo root using the checked-in Vercel service configuration. Set the API environment in the deployment settings. Production requires an HTTPS `WEB_ORIGIN` without a trailing slash, a MongoDB URI targeting `issueflow` and a private signing secret. Keep test URIs and all server credentials out of client builds. Check indexes before accepting writes. Verify a hard refresh of `/dashboard` and a JSON 404 from `/api/not-a-route`.

## AI development experience with Code0

I used Code0 for three tasks in a single [authentication pull request](https://github.com/Amaanx6/IssueFlow/pull/1). The goal was to restore a signed-in account after a refresh while making sure a copied session cookie could no longer grant access after logout.

| Task | How I used Code0 |
| --- | --- |
| Verify session cookies | Code0 helped implement [authentication middleware](apps/api/src/middleware/auth.ts) that verifies JWT claims, looks up the account and checks the stored session version. |
| Restore the current account | Code0 added the protected [GET /api/auth/me route](apps/api/src/modules/auth/routes.ts). It returns public account fields so the client can restore the signed-in view after a reload. |
| Test session expiry and logout | Code0 added [integration cases](apps/api/test/auth.integration.ts) for valid, missing and expired cookies and attempts to reuse a cookie after logout. |

The generated plan suggested `npm run test:api`, which this workspace does not define. I used `pnpm test:integration` against an isolated MongoDB replica set and checked that a stale logout request could not invalidate a newer login. The [activity record](docs/code0-usage.md) separates Code0's contribution from the additional checks.

Developed by **MD Mubashiruddin** for the Frigga Cloud Labs Software Developer Intern assessment.
