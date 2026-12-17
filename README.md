# IssueFlow

**A focused issue-tracking and project collaboration platform for software teams.**

IssueFlow brings projects, issues, ownership, priorities and progress into a single workspace. It is designed for teams that need a straightforward way to manage development work without the complexity of a large enterprise project management system.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) ![Express](https://img.shields.io/badge/Express-000000?logo=express) ![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white) ![pnpm](https://img.shields.io/badge/pnpm-F69220?logo=pnpm&logoColor=white) ![Turborepo](https://img.shields.io/badge/Turborepo-000000?logo=turborepo) ![Vercel](https://img.shields.io/badge/Deployment-Vercel-000000?logo=vercel)

## Overview

IssueFlow is a full-stack MERN application developed for the Frigga Cloud Labs Software Developer Intern assessment. The project emphasizes maintainable architecture, reliable persistence, secure access control, accessible interfaces and independently verified development workflows.

The intended workflow is simple: create a project, add teammates, report an issue, assign ownership, track progress and review changes.

## Development status

The foundation phase has been completed according to the latest development report. The remaining capabilities below describe the target product, not a claim that they have already shipped.

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Monorepo, API, frontend and MongoDB foundation | Complete (reported) |
| 2 | Account lifecycle and authentication | Complete (integration and browser checks passed) |
| 2.5 | Landing page and authentication UI | Complete (responsive browser and session regression checks passed) |
| 3 | Projects and membership | Planned |
| 4 | Issue management and activity | Planned |
| 5 | Kanban, dashboard and UI refinement | Planned |
| 6 | End-to-end testing and production deployment | Planned |

## Product capabilities

- **Account lifecycle:** registration, login, logout, session restoration and protected routes.
- **Project management:** create projects, manage project details and control team membership.
- **Issue tracking:** create, edit, assign and prioritize issues with project-scoped identifiers, descriptions and due dates.
- **Issue views:** searchable, filterable and paginated lists, plus a personal assigned-issues view.
- **Kanban:** move issues between workflow states with optimistic updates and rollback on failure.
- **Dashboard:** project progress, assigned work, overdue issues and recent activity derived from persisted records.
- **Collaboration:** issue comments and activity history showing relevant changes and their authors.
- **Responsive interface:** accessible forms, keyboard navigation and meaningful loading, empty and error states.

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, TypeScript |
| UI | Tailwind CSS, shadcn/ui, Lucide React |
| Routing | React Router |
| Server state | TanStack Query, Axios |
| Forms and validation | React Hook Form, Zod |
| Board interactions | dnd-kit |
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

Target structure (verify against the current checkout before editing paths):

```text
issueflow/
├── apps/
│   ├── web/                 # React application
│   │   └── src/
│   │       ├── app/
│   │       ├── components/
│   │       ├── features/
│   │       ├── hooks/
│   │       └── lib/
│   └── api/                 # Express application
│       └── src/
│           ├── config/
│           ├── middleware/
│           ├── modules/
│           ├── models/
│           ├── app.ts
│           └── server.ts
├── packages/
│   ├── shared/              # Shared validation and types
│   ├── typescript-config/
│   └── eslint-config/
├── docs/
│   └── code0-usage.md
├── PROJECT_REQUIREMENTS.md
├── AGENTS.md
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
├── turbo.json
└── package.json
```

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

Copy the checked-in environment example files to their corresponding local environment files. Use the actual paths and variable names defined in the repository. The planned configuration includes:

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

The planned domain model uses MongoDB references and project-scoped access checks.

| Collection | Responsibility |
| --- | --- |
| Users | Account identity and password hashes |
| Projects | Project metadata, ownership and membership |
| Issues | Project-scoped work items, assignment, priority and status |
| Comments | Issue discussion and authorship |
| Activity | Audit records for meaningful issue changes |

```mermaid
erDiagram
    USER ||--o{ PROJECT : owns
    PROJECT ||--o{ ISSUE : contains
    USER o|--o{ ISSUE : assigned_to
    USER ||--o{ ISSUE : reports
    ISSUE ||--o{ COMMENT : has
    USER ||--o{ COMMENT : writes
    ISSUE ||--o{ ACTIVITY : records
    USER ||--o{ ACTIVITY : performs
```

Unique indexes protect email addresses and project-scoped issue identifiers. Issue number allocation must be concurrency-safe. Where issue changes and audit records must succeed together, use MongoDB transactions on a replica set.

## API reference

The following is the planned REST contract. Consult the implemented routes and `PROJECT_REQUIREMENTS.md` for the final endpoint names and payloads.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Application health |
| POST | `/api/auth/register` | Register an account |
| POST | `/api/auth/login` | Authenticate |
| POST | `/api/auth/logout` | End session |
| GET | `/api/auth/me` | Current account |
| GET | `/api/projects` | List accessible projects |
| POST | `/api/projects` | Create project |
| GET | `/api/projects/:id` | Project details |
| PATCH | `/api/projects/:id` | Update project |
| POST | `/api/projects/:id/members` | Manage membership |
| GET | `/api/projects/:id/issues` | List and filter issues |
| POST | `/api/projects/:id/issues` | Create issue |
| GET | `/api/issues/:id` | Issue details |
| PATCH | `/api/issues/:id` | Update issue |
| DELETE | `/api/issues/:id` | Delete issue |
| GET | `/api/issues/:id/activity` | Issue activity |
| POST | `/api/issues/:id/comments` | Add comment |
| GET | `/api/dashboard` | Dashboard metrics |

The API should return consistent JSON errors, validate identifiers and request payloads, and enforce project membership independently of frontend visibility. Use bounded pagination and allowlisted filters.

## Security and reliability

Implementation requirements include password hashing, secure cookie settings, CSRF protection for cookie-authenticated mutations, session expiry and invalidation, rate limiting, server-side authorization and centralized error handling. Production errors must not disclose secrets or stack traces.

Project isolation is a core acceptance criterion: changing an issue or project identifier must never grant access to another team's data. Assignment must be restricted to eligible project members. Concurrent edits must not silently overwrite newer changes. Failed optimistic updates must restore the previous interface state and provide actionable feedback.

## UI and design system

IssueFlow targets a compact, developer-focused interface with neutral surfaces, clear typography, restrained accents and consistent component states. The planned public landing page introduces the product; authenticated navigation connects Overview, My Issues, Projects, project issue lists, boards and team management.

The Google Stitch design specification provides screen-level references. Approved designs should be translated into reusable tokens and components rather than copied as isolated static pages. Design examples are illustrative; live dashboards must use real API data.

## Testing and quality checks

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

The latest reported Phase 1 results are: frozen-lockfile installation, lint, type checking, production build and responsive browser checks passed; 5 of 5 foundation tests passed. These results are historical development reports, not a fresh test run for this README.

Subsequent test coverage should include account registration and duplicate email rejection, login and session expiry, cross-project access denial, invalid assignments, issue creation and filtering, concurrency conflicts, board rollback and production route refreshes. Integration tests must use an isolated test database and never delete application data.

## Production deployment

Vercel Services deploy the Vite frontend and Express API together on one origin. The checked-in `vercel.json` defines an `api` service rooted at `apps/api` and a `web` service rooted at `apps/web`. `/api/*` routes to the API without changing its path; HTML navigations use the web app's SPA entry, and other requests go to the web service for static-file handling. Both services are public on their respective routes. The browser uses the same-origin `/api` URL, so there are no service-to-service bindings.

1. Import the repository into Vercel and keep the repository root as the project root.
2. Set `WEB_ORIGIN` to the exact HTTPS deployment origin, plus the API's `MONGODB_URI` and `JWT_SECRET` as server-side environment variables. Use separate preview and production data where appropriate.
3. Verify health, readiness, registration, login, secure session cookies, issue persistence and direct navigation to protected routes.

Reuse MongoDB connections across warm function invocations. Do not depend on local filesystem persistence, persistent background processes or in-memory session state.

A public deployment URL will be added after successful deployment and smoke testing.

## Code0 development evidence

The assessment requires genuine use of Frigga's Code0 VS Code extension. The intended evidence log is `docs/code0-usage.md`. Each completed activity should record the objective, actual prompt, relevant files, assistance received, accepted or rejected suggestions, independent verification and observed results.

Planned activities include session middleware, project authorization, issue filtering, genuine debugging and test review. Only completed interactions should be presented as evidence; no Code0 usage is claimed here without a verified record.

## Screenshots and demonstration

Add screenshots of the actual running application after the relevant features are complete: landing page, project issue list, issue details, Kanban board and mobile layout. Add a public demo URL and walkthrough when available. Do not substitute design mockups for implementation evidence.

## License

No license is asserted by this draft. Refer to the repository's actual license file, if present.
