# IssueFlow

**A focused issue-tracking and project collaboration platform for software teams.**

IssueFlow brings projects, issues, ownership, priorities and progress into a single workspace. It is designed for teams that need a straightforward way to manage development work without the complexity of a large enterprise project management system.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) ![Express](https://img.shields.io/badge/Express-000000?logo=express) ![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white) ![pnpm](https://img.shields.io/badge/pnpm-F69220?logo=pnpm&logoColor=white) ![Turborepo](https://img.shields.io/badge/Turborepo-000000?logo=turborepo) ![Vercel](https://img.shields.io/badge/Deployment-Vercel-000000?logo=vercel)

## Overview

IssueFlow is a full-stack MERN application developed for the Frigga Cloud Labs Software Developer Intern assessment. The project emphasizes maintainable architecture, reliable persistence, secure access control, accessible interfaces and independently verified development workflows.

The intended workflow is simple: create a project, add teammates, report an issue, assign ownership, track progress and review changes.

## Development status

[PROJECT_REQUIREMENTS.md v2.0](PROJECT_REQUIREMENTS.md) governs development. The public preview uses illustrative data. Registration, sign-in, session restoration and sign-out use the API. The protected dashboard remains a welcome page through backend acceptance.

Phase 3.1 adds shared contracts, models and isolated tests. Project access, issues, collaboration, read APIs and GitHub integration are planned for 3.2–3.6. Backend acceptance in 3.7 precedes dashboard deliveries 4.1–4.6, integration QA in 5 and release in 6. Each subphase needs separate approval.

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, TypeScript |
| UI | Tailwind CSS, shadcn/ui (planned), Lucide React |
| Routing | React Router |
| Server state | TanStack Query, Axios |
| Forms and validation | React Hook Form, Zod |
| Board interactions | dnd-kit (planned) |
| Backend | Node.js, Express, TypeScript |
| Database | MongoDB Atlas, Mongoose |
| Authentication | JWT, HttpOnly cookies, bcryptjs |
| Tooling | Turborepo, pnpm workspaces |
| Testing | Vitest, Supertest, Playwright browser workflows |
| Deployment target | Vercel |

## Architecture

```mermaid
flowchart TD
    U[Browser] --> W[React and Vite]
    W --> Q[TanStack Query and Axios]
    Q -->|REST /api| A[Express API on Node.js]
    A --> M[Authentication, authorization and validation]
    M --> S[Application services]
    S --> D[Mongoose]
    D --> DB[(MongoDB Atlas)]
    SH[Shared schemas and types] -.-> W
    SH -.-> A
```

The frontend and backend remain separate applications within a pnpm workspace. Turborepo coordinates development, builds and quality checks. Shared contracts reduce duplication while server-side validation remains authoritative.

The API separates HTTP concerns from business logic and persistence. Express application initialization is separate from the local listener so the backend can be adapted to Vercel's serverless runtime without changing domain logic.

### Repository layout

See [backend architecture](docs/architecture/backend.md) for module boundaries, persistence and index rollout. Both apps consume the browser-safe contracts in `packages/shared`.

## Getting started

### Prerequisites

- Node.js version compatible with the repository's engine configuration.
- pnpm version specified by the root `packageManager` field.
- A MongoDB Atlas cluster or compatible local replica set.
- Git.

Clone the repository using its GitHub clone URL, enter the repository directory and install dependencies:

```bash
pnpm install --frozen-lockfile
```

### Environment configuration

Copy `apps/api/.env.example` to ignored `apps/api/.env`. Use separate databases on a replica set.

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Application database connection; select `issueflow` |
| `MONGODB_TEST_URI` | Isolated integration-test database; select `issueflow_test` |
| `JWT_SECRET` | High-entropy signing secret for authentication |
| `WEB_ORIGIN` | Trusted frontend origin |
| `NODE_ENV` | Runtime environment |
| `PORT` | Local API port, normally 4000 |

Generate a local signing secret when authentication is configured:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Never commit real credentials. Keep database and authentication secrets exclusively on the server. Do not prefix secrets with `VITE_`.

### Run locally

```bash
pnpm dev
```

| Service | Local URL |
| --- | --- |
| Web application | http://localhost:5173 |
| Express API | http://localhost:4000 |
| API health | http://localhost:4000/api/health |

Vite proxies `/api` requests to the local Express server. The latest foundation report confirms Atlas authentication, database ping, replica-set availability, API health and readiness, and proxy connectivity.

## Data model

The [model declarations](apps/api/src/modules/models.ts) cover projects, issues, activities, labels, comments and notifications. Only account and rate-limit storage is active in the running API.

## API reference

[OpenAPI](docs/api/openapi.yaml) describes the existing health, readiness and account routes. The [coverage matrix](docs/api/coverage.md) separates future operations and tests.

## Security and reliability

Implementation requirements include password hashing, secure cookie settings, CSRF protection for cookie-authenticated mutations, session expiry and invalidation, rate limiting, server-side authorization and centralized error handling. Production errors must not disclose secrets or stack traces.

Project isolation is a core acceptance criterion: changing an issue or project identifier must never grant access to another team's data. Assignment must be restricted to eligible project members. Concurrent edits must not silently overwrite newer changes. Failed optimistic updates must restore the previous interface state and provide actionable feedback.

## UI and design system

IssueFlow targets a compact, developer-focused interface with neutral surfaces, clear typography, restrained accents and consistent component states. The centered landing page uses circular dots. Planned authenticated navigation connects Overview, My Issues, Projects, project issue lists, boards and team management.

The Google Stitch design specification provides screen-level references. Approved designs should be translated into reusable tokens and components rather than copied as isolated static pages. Design examples are illustrative; live dashboards must use real API data.

## Testing and quality checks

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm build
pnpm --filter @issueflow/web exec playwright install chromium
pnpm test:e2e
```


Subsequent test coverage should include account registration and duplicate email rejection, login and session expiry, cross-project access denial, invalid assignments, issue creation and filtering, concurrency conflicts, board rollback and production route refreshes. Integration tests must use an isolated test database and never delete application data.

## Production deployment

The current vercel.json configures Vercel Services to serve the Vite frontend and Express API together on one origin. The checked-in `vercel.json` defines an `api` service rooted at `apps/api` and a `web` service rooted at `apps/web`. `/api/*` routes to the API without changing its path; HTML navigations use the web app's SPA entry, and other requests go to the web service for static-file handling. Deployment is unverified. PRD section 8 targets one root project with static web assets and a Node function. Reconcile routing before release. The browser uses the same-origin `/api` URL, so there are no service-to-service bindings.

1. Import the repository into Vercel and keep the repository root as the project root.
2. Set `WEB_ORIGIN` to the exact HTTPS deployment origin, plus the API's `MONGODB_URI` and `JWT_SECRET` as server-side environment variables. Use separate preview and production data where appropriate.
3. Verify health, readiness, registration, login, secure session cookies, issue persistence and direct navigation to protected routes.

Reuse MongoDB connections across warm function invocations. Do not depend on local filesystem persistence, persistent background processes or in-memory session state.

A public deployment URL will be added after successful deployment and smoke testing.

## Code0 development evidence

[Activity A](docs/code0-usage.md) covers session verification and logout invalidation in merged PR #1. The original prompt remains unconfirmed. B (permissions, 3.2) and C (pagination, 3.3) are pending.

## Screenshots and demonstration

Add screenshots of the actual running application after the relevant features are complete: landing page, project issue list, issue details, Kanban board and mobile layout. Add a public demo URL and walkthrough when available. Do not substitute design mockups for implementation evidence.

## License

No license is asserted by this draft. Refer to the repository's actual license file, if present.
