# IssueFlow

IssueFlow is an issue tracker in development for small software teams. It is designed to answer three questions about a bug or task — who owns it, what state it is in, and who changed it.

A **project** is the intended boundary for a team's work. Its owner manages membership, and members share access to its issues. Each issue belongs to one project, has at most one assignee, and moves through **To do**, **In progress** and **Done**.

**What works today** — You can create an account, sign in, refresh the page without losing your session, sign out across devices and check service availability. Project management, issue tracking, the board and the dashboard are specified in the [product requirements](PROJECT_REQUIREMENTS.md) and are not available in this build.

[Run locally](#run-locally) · [Try the app](#try-the-app) · [Architecture](#architecture) · [Verification](#verification)

## Screenshots

| Account registration | System status |
| :---: | :---: |
| ![Registration with name, email, password confirmation and visibility controls](docs/images/register.png) | ![Live service checks showing Express online and MongoDB ready](docs/images/status.png) |

Captured from the running application in Chromium at a 480 px viewport width.

## Run locally

Use Node.js **24.22.2**, pnpm **11.25.0** and either MongoDB Atlas or a local MongoDB replica set. Run these commands from PowerShell for a fresh checkout.

```powershell
git clone https://github.com/Amaanx6/IssueFlow.git
Set-Location IssueFlow
pnpm install --frozen-lockfile
Copy-Item apps/api/.env.example apps/api/.env
```

Edit the ignored `apps/api/.env` file. If you already have this file, keep your existing settings.

| Variable | Local setting |
| --- | --- |
| `NODE_ENV` | `development` |
| `PORT` | `4000` |
| `WEB_ORIGIN` | `http://localhost:5173` |
| `MONGODB_URI` | Private connection string with `issueflow` as the database name |
| `MONGODB_TEST_URI` | Separate URI targeting `issueflow_test`, required only for integration tests |
| `JWT_SECRET` | A private, randomly generated value of at least 64 characters |

For a fresh setup, this command fills the blank secret in the example copy without printing it or replacing an existing value.

```powershell
node -e "const fs=require('node:fs'),p='apps/api/.env'; fs.writeFileSync(p,fs.readFileSync(p,'utf8').replace(/^JWT_SECRET=$/m,'JWT_SECRET='+require('node:crypto').randomBytes(64).toString('hex')))"
pnpm dev
```

Open [localhost:5173](http://localhost:5173). Restart the development process after editing the environment file. Keep credentials out of Git and browser configuration.

## Try the app

1. Open [System status](http://localhost:5173/status). **Online** means Express is reachable. **Ready** means MongoDB answered a ping. If the database is unavailable, check the URI and network access, then select **Retry**.
2. [Create an account](http://localhost:5173/register) with a display name, email and password. Passwords require at least 12 characters and may use at most 72 UTF-8 bytes.
3. Refresh the welcome screen. The browser sends the session cookie automatically, and the API returns your name and email.
4. Select **Sign out of all devices**. Refreshing a previously signed-in tab now takes you to [Sign in](http://localhost:5173/login).

Email ownership is not verified. Use a test account and non-sensitive information. Password recovery and automatic session renewal are unavailable.

## Architecture

The React client calls relative `/api` URLs. Vite proxies those requests to Express on port 4000 in development. In production, the browser and API share one HTTPS origin.

| Location | Responsibilities |
| --- | --- |
| [apps/web](apps/web) | React 19, Vite, React Router, Tailwind CSS, React Hook Form, TanStack Query and Axios |
| [apps/api](apps/api) | Express 5 routes, authentication, shared rate limits, Mongoose and MongoDB |
| [packages/shared](packages/shared) | Browser-safe TypeScript contracts and Zod schemas used by both apps |
| [packages/typescript-config](packages/typescript-config) and [packages/eslint-config](packages/eslint-config) | Shared compiler and lint settings |

pnpm manages the workspaces and lockfile. Turborepo builds shared contracts before their consumers and runs the development watchers together.

### Account and service endpoints

| Method | Path | Behavior |
| --- | --- | --- |
| GET | `/api/health` | Reports API liveness and observed database state |
| GET | `/api/ready` | Returns 200 after a database ping or 503 during an outage |
| POST | `/api/auth/register` | Creates an account, starts a session and rejects duplicate normalized emails |
| POST | `/api/auth/login` | Checks credentials and issues a session cookie |
| GET | `/api/auth/me` | Returns the current account or 401 for a missing, expired or revoked session |
| POST | `/api/auth/logout` | Revokes the current session version, clears the cookie and returns 204 |

The API hashes passwords with bcrypt at cost 12. It stores a signed, one-hour JWT in a host-only HttpOnly cookie with SameSite=Lax and Secure in production. Each authenticated request checks the token against the user's stored session version. Signing out increments that version, invalidating older cookies across devices.

Browser mutations require the configured origin and `X-IssueFlow-Request: 1`. Registration and login use MongoDB-backed rate limits shared across server instances.

## Verification

Run from the repository root. Integration tests require a writable replica set and a separate `issueflow_test` database. They use unique collections per run and clean up only those collections.

| Command | Verified result |
| --- | --- |
| `pnpm install --frozen-lockfile` | Reproducible install passed |
| `pnpm lint` | Passed |
| `pnpm typecheck` | Passed |
| `pnpm test` | 7 unit and proxy tests passed |
| `pnpm test:integration` | 8 Atlas integration tests passed |
| `pnpm build` | Shared contracts, API and web client built successfully |

Chromium checks covered registration, duplicate email rejection, incorrect passwords, session restoration, network recovery, sign-out and rejected cookie replay. Both account forms were checked for horizontal overflow at 360, 390, 768 and 1440 px.

### Production configuration

For a standalone Node host, set `NODE_ENV=production`, an exact HTTPS `WEB_ORIGIN`, `MONGODB_URI` targeting `issueflow`, a private `JWT_SECRET` and the host's `PORT`. Run `pnpm build` followed by `pnpm start`.

The [Vercel configuration](vercel.json) serves the built client and routes API traffic to the [Express function](api/index.mjs). The function reuses MongoDB connections across warm requests. Git-triggered deployments are disabled. Hosted Vercel behavior has not been verified.

### Development evidence

[Code0 activity A](docs/code0-usage.md) contributed JWT verification, current-account lookup and logout invalidation in [pull request #1](https://github.com/Amaanx6/IssueFlow/pull/1). Independent integration tests checked expired, malformed and revoked sessions.
