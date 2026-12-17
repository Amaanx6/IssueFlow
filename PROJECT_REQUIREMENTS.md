# IssueFlow | Product requirements and implementation plan

**Version 1.0 · December 17, 2026 · Frigga Cloud Labs software developer internship**

**Product promise**  
A small development team can record a bug, assign one responsible person, follow its progress and verify who closed it. The list, board and dashboard must agree after a refresh.

**Delivery**  
One public GitHub repository, runnable MERN application, setup guide, actual screenshots or short demo, tested workflows, known limitations and evidence of three to five real Code0 activities. The assessment deadline calculated from the supplied email is December 18, 2026 at 3:20 PM IST, assuming the displayed receipt time was IST. Recheck available time before starting.

**Quick navigation**  
[Phase checklists](#9-implementation-phases-and-acceptance-checks) · [Code0 prompts](#10-code0-handoffs-and-evidence) · [Acceptance tests](#11-release-proof-and-review-checklist) · [Codex start command](#12-phase-report-and-next-command)

## 1. Instructions for Codex

This file defines the whole product. **Only the user's current instruction authorizes work on a phase.** If given this file alone, read it, inspect the repository and identify the first unverified phase. Wait for a phase number before writing code. If the message says “Start Phase 1 only”, proceed directly with Phase 1.

1. Read this file and applicable repository instructions. Inspect the working tree, package manifests, scripts, lockfile and existing tests. Preserve unrelated user work. IssueFlow is independent of TraceGrid and ORION. Do not import the archive.
2. Check the prior phase's exit criteria against the actual repository. Reuse working files. A previous chat or an unchecked list does not establish implementation status. If a prerequisite fails, report the exact blocker and continue independent work within the authorized phase.
3. State the phase goal and planned edits briefly. Implement that phase only. Include its tests and failure paths now. Avoid stubs that look functional. Hide actions for later phases.
4. Observe the Code0 checkpoints in section 10. At a reserved task, prepare the files and prompt. Pause before doing that specific work. Resume the same phase after receiving actual Code0 output or the user's revised instruction.
5. Run the relevant checks. Fix failures introduced by this phase. Mark blocked checks as unverified with the exact reason. Never claim that tests, builds, database writes, screenshots or Code0 sessions happened without evidence.
6. Report using section 12 and **stop**. Approval for Phase N does not authorize Phase N+1. A request to fix a defect stays within the same phase. Respect the user's Git instructions. Do not push, deploy, publish a repository or send the submission based on this document alone.

### Phase index

| Phase | Demonstrable outcome | Required verification |
|---|---|---|
| 1. Foundation (complete) | React reaches Express through Vite. Readiness reflects MongoDB state. | Build, checks, both health states |
| 2. Account lifecycle (complete) | A user registers, returns after refresh and signs out. | Session, validation and expiry tests |
| 2.5. Landing page and authentication UI | Guests can find registration and sign-in. | Responsive layout and session regression checks |
| 3. Projects | An owner adds an existing account. A third user cannot read the project. | Role and isolation tests |
| 4. Issues | A member creates, assigns, filters, edits and closes an issue. | Persisted changes, conflicts, activity and search |
| 5. Board and overview | A move stays consistent across board, list, My issues and overview. | Rollback, keyboard, mobile and counts |
| 5.5. GitHub integration and synchronization (planned) | Teams can follow one issue across IssueFlow, GitHub and linked pull requests. | Connection, two-way sync, resolution and recovery tests |
| 6. Final testing, deployment and submission | A reviewer can run and verify the project from a clean clone. | Full tests, demo evidence, README and Code0 record |

### Scope under deadline pressure

The first complete workflow is Phases 1 through 4 plus the release checks in Phase 6. If time is short, propose dropping optional features first. Then propose a status selector in place of drag gestures or a smaller overview. Get explicit scope approval before changing phases. Keep working authentication, access checks, persistent data, validation, tests, setup instructions and genuine Code0 evidence. Do not promise unfinished features.

## 2. Product and user journeys

**Audience.** Two to ten people shipping a software project. They need a shared answer to three questions. What needs attention? Who owns it? What changed since I last looked?

**Unit of collaboration.** A project is the access boundary. Each user sees a personal view across projects they belong to. There is no separate workspace entity, paid tier or global admin. The creator owns the project. An owner can add an existing account using its exact email address. Email invitations are outside the first release.

### The demonstration journey

These are instructions for a real demonstration. Do not insert these records into production automatically.

1. Amaan registers and creates **Checkout** with key `CHK`. He sees an empty list and creates “Payment button stays disabled after retry”. IssueFlow assigns `CHK-1`.
2. A teammate registers in a separate browser profile. Amaan adds the registered email and assigns the issue with High priority and a due date.
3. The teammate opens **My issues**, selects `CHK-1`, reads the reproduction steps and moves it to **In progress**. The owner refreshes and sees the updated status and actor.
4. The teammate marks it **Done**. After a refresh, it appears in Done, leaves the open count and retains its history. A member can reopen it if the bug returns.
5. A third account follows the copied link and receives a generic unavailable page. The API returns no issue details. A signed-out user first goes through sign-in.

### Capability and permission matrix

| Action | Owner | Member | Outsider |
|---|---|---|---|
| Create a personal project | Yes | Yes | Any signed-in account |
| View project, member names, issues and activity | Yes | Yes | No |
| Edit project name or description | Yes | No | No |
| Add a registered user by exact email | Yes | No | No |
| Create, edit, assign, move or reopen an issue | Yes | Yes | No |
| Delete an issue with confirmation | Yes | No | No |
| Add a comment, if enabled | Yes | Yes | No |

Members include the owner for assignment. The server derives identity from the verified session and checks access on every request, including dashboard queries, counts, filters and direct issue links. Never trust client-supplied role, actor, project owner or reporter.

**Deliberate limits.** One assignee or none. No team hierarchy, invitation service, account recovery, file uploads, real-time sockets, AI features, sprints, billing, custom workflows, project deletion, member removal or ownership transfer in v1. Use test accounts and non-sensitive projects for the assessment. No email verification in v1, so exact email alone does not prove account ownership. Disclose this limitation. Optional comments wait until core workflows pass.

### GitHub workflow planned for Phase 5.5

Connect project tracking to development without asking teams to enter the same issue twice. Keep this capability out of available-feature lists and product screens until implemented and verified. Unconnected projects retain the full local workflow.

Only the project owner may authorize a GitHub account, install and authorize the GitHub App, list repositories accessible to both, select one public or private repository per project, configure synchronization, disconnect or reconnect. Show the repository visibility and explain which issue content will leave IssueFlow before confirmation. Pause synchronization on revoked permissions, repository access loss or installation removal. Preserve local work and show how to restore access.

Create a GitHub issue automatically for each new local issue while connected. Automatically import issues opened on GitHub. Synchronize title, description, mapped assignees, configurable priority labels and supported status changes in both directions. Preserve local changes on GitHub failure and offer a visible retry. Keep the GitHub issue's stable ID, number and URL alongside the independent local key.

A developer or authorized coding agent can investigate the mirrored issue and reference it in a pull request. Show the link through review and merge. When GitHub closes the issue after a qualifying merge, use the authoritative completed issue closure webhook to mark it Done and record the resolution. A PR link or merge alone never resolves an issue. Record a “not planned” closure separately without treating it as completion. Reopening restores an open state and records the change. Autonomous code fixes and PR creation by IssueFlow are outside this phase.

## 3. UI and interaction specification

### Visual direction

Build a compact, light developer workspace. The most prominent item on a project screen is the actual work list. Keep one primary action per context. Use a small original mark with two offset square outlines beside the IssueFlow wordmark. Avoid hero banners, decorative charts, giant statistic tiles, gradients and unnecessary onboarding steps.

| Element | Design decision |
|---|---|
| Surfaces | White canvas, `#F7F8FA` sidebar and board lanes, `#E4E7EC` dividers |
| Text and accent | `#171A21` primary, `#475467` secondary, `#4338CA` action and focus, `#B42318` destructive |
| Status | Hollow circle for To do, half-filled circle for In progress, checked circle for Done. Include readable labels. |
| Priority | Low, Medium, High, Urgent. Use increasing signal bars and text. Reserve red for urgency, errors and destructive actions. |
| Type | Inter when bundled, system sans fallback. 22/28 px page heading, 14/20 body, 12/16 metadata. Use monospace for issue keys. |
| Geometry | 4 px spacing base, 8 px controls radius, 12 px panels, 1 px borders. Shadows only on floating menus, drawers and dialogs. |
| Motion | 120 to 180 ms for drawers and hover. Respect reduced motion. No animation needed to understand a change. |

**Desktop, 1024 px and wider.** A 224 px left rail holds the wordmark, Overview, My issues, Projects, then recent accessible projects. Put the account menu and sign-out at the bottom. The main region has a 60 px header with breadcrumbs at left and a single primary action at right. Use 24 px content padding. Keep filters immediately above the work, with clear active states.

**Tablet, 768 to 1023 px.** Collapse the rail to an accessible menu. Keep the project title, list and board switch, and primary action visible. Fold secondary filters into a popover.

**Mobile, below 768 px.** Use a top menu, 16 px gutters, stacked issue rows and full-screen details. Give the board a status switcher with counts and one visible lane. Use the same status menu as desktop. Keep forms scrollable with reachable actions above the mobile keyboard. No horizontal page overflow at 360 px.

### Screen contracts

| Route | What the user sees and does | Empty or failure behavior |
|---|---|---|
| `/register` and `/login` | Centered 400 px form, visible labels, password reveal, submit and account-switch link. Registration adds name and password confirmation. | Inline field errors, focus first error, generic login rejection. Preserve safe fields. |
| `/` | While checking the session, show a neutral shell. Route guests to login. Signed-in users go to Projects until Phase 5, then Overview. | A network error shows Retry, never a false logout. |
| `/overview` | Compact counts for Open, In progress, Done and Overdue. Below them show a prioritized attention list and recent issue activity. | First use offers Create project. With projects but no issues, offer the project picker. |
| `/my-issues` | A cross-project list limited to the current assignee. Show project key, title, status, priority and due date. Default to open, allow Done and All. | “Nothing assigned to you” differs from “No issues match these filters”. |
| `/projects` | Name and key, owner, role, member count. Open a project or create one. Show issue counts only once the API provides them. | “Create your first project” opens the creation dialog. |
| `/projects/:projectId/issues` | Breadcrumb, project name, New issue, tabs for List, Board and Members. Search plus status, priority, assignee and due filters. | New project offers Create issue. Filtered empty state offers Clear filters. |
| `/projects/:projectId/board` | Same project header and compatible filters. Three lanes in workflow order. Count, labeled cards and status menu per card. | Empty lanes remain valid drop targets. Report per-lane retrieval failures. |
| `/projects/:projectId/members` | Member names and role badges. Owner sees Add member and Edit project. | Unknown email explains that the person must register first. Duplicate adds keep one row. |
| `/issues/:issueId` | Shareable details. From a list or board, open a 520 px right drawer over the prior screen. A direct link renders a standalone page. | Invalid or inaccessible resource gets “Issue unavailable” and a safe return link. |
| Unmatched path | Short 404 with a route home. | Never lose access to sign-out or navigation. |

### Exact composition of the three main work areas

**Project list.** Row one contains the project title and New issue. Row two contains the view tabs, then search and filters. The table uses 48 px rows with the issue key, flexible title, status, priority, assignee and due date. Use a real link on the title. Show the person’s initials and visible name, or “Unassigned”. Changes to filters reset pagination. Store non-sensitive filter values, search, sort and page in URL search parameters so Back restores context. Clear incompatible parameters when switching views.

**Issue editor.** New issue opens a focused dialog with title first, a plain-text description, then priority, assignee, status and due date. Default to Medium, Unassigned, To do and no due date. The project comes from context. Save once on explicit submit. An issue detail drawer starts with copyable key, status and title, followed by editable properties, description and activity with the newest event first. Show explicit Save changes and Cancel when dirty. Closing a dirty form asks whether to discard edits. The owner's delete action names the key and title in a confirmation dialog.

**Board.** Place To do, In progress and Done side by side with 16 px gaps. Cards show key and priority, a wrapping title, then due date and assignee. Status changes update the actual issue. Dragging changes only status. No in-column reordering. Allow dismissal with Escape. Preserve keyboard focus and announce the new column. A keyboard or touch user can complete the same task from the status menu.

**Overview.** Open means To do plus In progress. Overdue is the subset of open issues whose due date is before today's UTC date. Show an “as of” time and a UTC label on due-date explanations. Do not sum overlapping counts. The attention list shows at most five open issues assigned to me, earliest due dates first, undated last. Show the latest eight events on visible, undeleted issues. Every row links to its issue. Refresh on focus and after mutations.

### Interaction quality

- Use semantic tables, buttons, headings and label associations. Provide visible focus, accessible names for icon buttons and text equivalents for color. Support Tab, Enter and Escape. Restore focus on close. Target 44 px touch controls and 4.5 to 1 text contrast.
- Use skeleton rows while loading. Do not show zero counts before data resolves. Keep prior data visible during a refetch with a small updating indicator. Label stale data on refresh failure.
- Put validation errors next to fields. Use persistent inline errors with Retry for failed page loads. Use short live-region notices for successful changes and actionable error messages for failed moves.
- Confirm screenshots at 1440, 768 and 390 px and test keyboard-only navigation. Never require hover or drag to change an issue.

### Planned GitHub surfaces for Phase 5.5

| Surface | Required behavior |
|---|---|
| Project integrations | Offer Connect GitHub, repository selection dialog, connected repository details, status, synchronization preferences, disconnect confirmation and reconnect. Restrict management to owners. |
| Issue list | Show a labeled GitHub icon, GitHub issue number, sync status and linked PR indicator where applicable. |
| Issue details | Include Open on GitHub, sync status, last successful sync time, safe failure details, Retry synchronization and a GitHub activity timeline. Show each linked PR's number, title, author, branch, open/closed/merged state, GitHub URL and merge time when merged. |
| History | Record repository connection at project level. Record GitHub issue creation, PR linking and merge, GitHub closure with reason, reopening and sync failure against the issue. Attribute external actions clearly. |

## 4. Architecture and repository boundaries

For Phase 5.5 only, see the [proposed GitHub architecture](docs/github-integration.md) for webhook authentication, durable processing on Vercel Functions with Atlas, conflict handling and optional extensions to section 5. Existing browser security and local issue invariants continue to apply.

Use a modular Express application with one React client and one MongoDB database. Keep functions small enough to explain in an interview. Use TypeScript strict mode throughout.

```mermaid
flowchart TD
  W["React 19 and Vite"] --> Q["TanStack Query and Axios"]
  S["Shared Zod schemas and DTOs"] --> W
  S --> V["Request validation"]
  Q -->|"Same-origin /api"| A["Express routing and session"]
  A --> V
  V --> P["Project access checks"]
  P --> B["Feature services"]
  B --> M["Mongoose models"]
  M --> D[("MongoDB replica set")]
  V --> E["Error middleware"]
  B --> E
```

| Layer | Choice | Responsibility |
|---|---|---|
| Workspace | pnpm workspaces, Turborepo | One lockfile, dependency-aware tasks, shared settings |
| UI | React 19, Vite, React Router, Tailwind CSS, shadcn/ui, Lucide | Page routing, accessible primitives and consistent styling |
| Forms and state | React Hook Form, Zod, TanStack Query, Axios | Form state, typed contracts, server cache and one scoped HTTP client |
| Board | dnd-kit plus accessible status menu | Pointer and keyboard interactions over the existing issue update endpoint |
| API | Node.js, Express 5, TypeScript | HTTP, session, validation, authorization, service calls and typed errors |
| Storage | MongoDB Atlas or a local replica set, Mongoose | Indexed queries, atomic counters and transactional issue history |
| Tests | Vitest, Testing Library, Supertest, Playwright | Pure logic, UI behavior, API with MongoDB and real browser journeys |

### Repository map

Use these paths in the IssueFlow repository. Create folders when the authorized phase needs them. Keep the requirements file at the root.

| Path | Contents |
|---|---|
| `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `turbo.json` | Private root, `apps/*` and `packages/*`, pinned pnpm version and tasks |
| `apps/web/src/main.tsx`, `app/router.tsx`, `app/providers.tsx` | Browser entry point, protected layout, routes, query client and error boundary |
| `apps/web/src/components/{ui,layout}` | Reusable controls, sidebar, header, dialog and feedback states |
| `apps/web/src/features/{auth,projects,issues,board,dashboard}` | Feature pages, components, scoped queries, mutations and tests |
| `apps/web/src/lib/{http,queryKeys,dates}.ts` | One Axios client, cache keys and date formatting |
| `apps/api/src/{app,server}.ts` | Export app factory for tests. Server owns listening, database lifecycle and shutdown. |
| `apps/api/src/config`, `middleware` | Validated environment, DB connection, session, origin checks, request IDs, errors |
| `apps/api/src/modules/{auth,projects,issues,dashboard}` | Each feature owns routes, HTTP controller, service and relevant model files |
| `apps/api/src/modules/projects/access.ts` | Shared project loading and role checks for direct and nested resources |
| `packages/shared/src/{schemas,types,index.ts}` | Browser-safe Zod inputs, public DTOs, enums and error codes |
| `packages/typescript-config`, `packages/eslint-config` | Shared compiler and lint settings |
| `apps/api/test`, `apps/web/e2e` | Integration database lifecycle, API suites and Playwright journeys |
| `docs/code0-usage.md`, `README.md`, `.github/workflows/ci.yml` | Real evidence, setup and continuous integration |

**Dependency direction.** Name packages `@issueflow/web`, `@issueflow/api` and `@issueflow/shared`. Both apps depend on shared via `workspace:*`. No app imports another app. Never export database models, secrets or server code through shared. Compile shared ESM and declarations into `dist`. Build shared before starting development, then watch it alongside the apps. Validate imports from a clean clone.

**Task contract.** Pin a compatible Node LTS and pnpm release after checking the environment. Commit only `pnpm-lock.yaml`. Root `pnpm dev` prepares shared and runs persistent uncached development tasks. Configure `build` with upstream `^build` dependencies and `dist/**` outputs. Typecheck and test depend on compiled shared types. Root scripts expose `build`, `typecheck`, `lint`, `test`, `test:integration` and `test:e2e` as their test suites land. Keep database, browser and development tasks uncached. Pass required environment names through Turbo deliberately. Do not store secrets in cache artifacts or logs.

### Request lifecycle and client state

1. React owns temporary UI state. React Hook Form owns drafts. TanStack Query owns server records. The URL owns shareable navigation and filters. Avoid duplicating server state in a second global store.
2. Axios calls relative `/api` with cookies. Vite proxies to `http://localhost:4000` on development port 5173. Production uses one HTTPS origin. Set a bounded timeout. Apply mutation headers only to this API.
3. Express assigns a request ID, checks method and origin, parses bounded JSON, authenticates protected routes and validates input. Project-scoped services authorize the actor before reading or changing data. Controllers serialize a public DTO.
4. Queries include account ID, project ID when applicable, filters, sort and page in their keys. Deduplicate queries. Clear all personal data and cancel in-flight requests on account change. Polling and sockets are unnecessary. Refetch on focus, reconnect and successful changes.
5. On a board move, cancel relevant reads, snapshot visible state and disable a second move on that card. Optimistically patch the visible board only. Persist through `PATCH /api/issues/:issueId`. On failure restore the snapshot, announce the failure and refetch. Invalidate list, board, issue, activity, My issues and dashboard queries on settlement. Keep simultaneous moves serialized per project for the first release.

## 5. Data model and invariants

Use ObjectIds internally and string `id` fields externally. Store timestamps in UTC and return ISO strings. Use Mongoose timestamps on mutable documents. Each issue uses an explicit integer `version` starting at 1. Map it consistently to a public field. Reject unknown input properties.

| Collection | Fields | Required indexes |
|---|---|---|
| `users` | `name`, `emailNormalized`, `passwordHash`, `sessionVersion`, timestamps | Unique `emailNormalized` |
| `projects` | `name`, immutable `key`, `description`, `ownerId`, `memberIds[]` excluding owner, `nextIssueNumber` initially 0, timestamps | Unique `(ownerId,key)`, lookup `memberIds` |
| `issues` | `projectId`, `issueNumber`, `title`, `description`, `status`, `priority`, nullable `assigneeId`, `reporterId`, nullable `dueDate`, `version`, nullable `deletedAt`, timestamps | Unique `(projectId,issueNumber)`, `(projectId,status,updatedAt)`, `(assigneeId,status,dueDate)` |
| `activities` | `projectId`, `issueId`, `actorId`, `action`, `changes[]`, `issueVersion`, `createdAt` | Unique `(issueId,issueVersion)` for issue events, `(projectId,createdAt)` |
| `comments`, optional | `issueId`, `authorId`, `body`, `createdAt` | `(issueId,createdAt)` |

- A project key matches `^[A-Z][A-Z0-9]{1,7}$` after normalization. Issue keys combine project key and number. They are display labels scoped to a project. Links always use immutable IDs. Include project name in cross-project views where labels can coincide.
- For access, match `ownerId == actorId` or membership in `memberIds`. Never rely on displayed project keys. Use an atomic conditional add with `$addToSet`. Reject duplicates and owner re-adds. Public member summaries expose ID, display name and role only.
- Allocate issue numbers by incrementing the project counter with `$inc` and reading its updated value. Never use collection count. Within one MongoDB transaction create the issue and initial activity with the same session. Verify the assignee belongs to that project. Never reuse deleted numbers.
- For PATCH and DELETE, require the client's last seen version. Update only an accessible, undeleted issue matching that version. Increment the version and write one event for the changed fields in the same transaction. A stale version returns `409 VERSION_CONFLICT`. An unchanged patch returns the existing issue without a new event.
- Activity actions are `created`, `updated` or `deleted`. Track old and new status, priority, assignee and due date. For long description edits store only that the field changed. Set the actor and timestamps on the server. Soft deletion excludes an issue from direct reads, lists, dashboard counts, comments and visible activity.
- Transactions require a supported MongoDB deployment. Use Atlas or a local replica set, including in integration tests. Confirm a rollback test leaves neither an orphan activity nor a partially edited issue. If transactions are unavailable, surface a configuration error. Never silently switch to inconsistent writes.
- Use server aggregation over authorized project IDs for totals. Exclude deleted issues before grouping. Avoid one request or database lookup per row. Defer indexing optimizations until real queries justify them.

### Validation contract

| Input | Rules |
|---|---|
| Account | Name 2 to 60 characters. Normalize email by trimming and lowercasing. Validate email syntax and length. Never trim or log passwords. |
| Password | At least 12 characters and at most 72 UTF-8 bytes with bcryptjs. Reject longer input explicitly. Confirm in the UI. |
| Project | Name 2 to 80 characters, description up to 1,000, immutable normalized key as above |
| Issue | Title 3 to 160 trimmed characters, plain-text description up to 5,000. Optional assignee must be an active participant. |
| Status | `todo`, `in_progress`, `done`. Any transition among the three is valid, including reopening. |
| Priority | `low`, `medium`, `high`, `urgent`. Sort by mapped rank, never alphabetically. |
| Due date | Nullable, real calendar date `YYYY-MM-DD`. Allow past dates. Preserve date-only strings without converting through local midnight. |
| Comment, optional | Trimmed plain text, 1 to 2,000 characters |
| Lists | Positive integer page, page size 1 to 50, default 20. Search up to 80 characters. Validate ObjectId syntax and allowed enum values. |

## 6. HTTP contracts

Prefix every path below with `/api`. Successful single responses use `{ data }`. Paged responses use `{ data: [...], meta: { page, pageSize, total, totalPages } }`. A 204 has no body. On errors return a stable machine code, safe message, optional field errors and request ID. Do not expose stack traces, hashes or raw database exceptions.

| Method | Path | Request and success |
|---|---|---|
| GET | `/health` | 200 if the process is alive, with `data.status` and the observed database state |
| GET | `/ready` | 200 after verified DB readiness, otherwise 503 |
| POST | `/auth/register` | Name, email, password. 201 and session cookie with public user |
| POST | `/auth/login` | Email and password. 200 and session cookie with public user |
| GET | `/auth/me` | 200 with ID, name and own email, otherwise 401 |
| POST | `/auth/logout` | Invalidate valid session version, clear cookie and return 204. Safe to repeat. |
| GET | `/projects` | Paged accessible projects, role and member count, newest first |
| POST | `/projects` | Name, key and optional description. 201 with project |
| GET | `/projects/:projectId` | Project details, viewer role and owner plus member summaries for assignment |
| PATCH | `/projects/:projectId` | Owner edits name or description. 200 with project |
| POST | `/projects/:projectId/members` | Owner supplies email. 201 with member summary |
| GET | `/projects/:projectId/issues` | Paged filtered project issues. The board calls once per status. |
| POST | `/projects/:projectId/issues` | Issue fields. Server sets number, project, actor and version. 201 with issue |
| GET | `/issues` | Cross-project paged list. Require `assignee=me` for My issues. |
| GET | `/issues/:issueId` | 200 with issue, project summary, reporter, assignee and viewer permissions |
| PATCH | `/issues/:issueId` | `version` plus at least one editable field. 200 with authoritative issue |
| DELETE | `/issues/:issueId` | Owner only. Send current version in `If-Match` as quoted integer. 204 on soft deletion |
| GET | `/issues/:issueId/activity` | Paged activity, newest first with actor names and changes |
| GET | `/dashboard` | Authorized counts, assigned attention list, recent events and `asOf` UTC |
| GET, POST | `/issues/:issueId/comments` | Optional. Paged comments or 201 after validated creation |

### List rules

Accept `q` for literal case-insensitive title text or exact issue key. Escape pattern characters. Accept `status` as a workflow enum or `open`, `priority` as an enum, `assignee` as `me`, `unassigned` or a member ID, and `due=overdue`. Omit a filter for All. Combine filters with AND. Support `sort=updated`, `priority` or `due`. Default to newest update. Sort priority highest first and due earliest first with nulls last. Tie-break using ID. Reset page on filter changes and debounce search by about 250 ms.

The board replaces the status filter with three separate status queries and retains the other filters. Each lane uses its own total and Load more control. Never calculate full-project counts from a loaded page. When changing to board, explain that all statuses are shown. Preserve the previous list filter when returning.

### Public response shapes

Keep these views in the shared package. Use them for API contract tests. Always supply empty arrays and explicit nullable fields where the UI expects them.

| View | Public fields |
|---|---|
| Person | `id`, `name`. Add `email` only for the signed-in user's own account response. |
| Project summary | `id`, `name`, `key`, `owner`, `viewerRole`, `memberCount`, `updatedAt`. The count includes the owner. |
| Project detail | Summary plus `description` and `members` containing unique people with their roles, including the owner |
| Issue summary | `id`, `key`, `project` with ID, key and name, `title`, `status`, `priority`, `assignee` or null, `dueDate` or null, `version`, `updatedAt` |
| Issue detail | Summary plus `description`, `reporter`, `createdAt` and `permissions` with `canEdit` and `canDelete`. Issue mutations return this same shape, except DELETE. |
| Activity | `id`, `issueId`, `issueKey`, `actor`, `action`, `changes` with field and old/new values when applicable, `createdAt` |
| Dashboard | `counts` with `open`, `inProgress`, `done`, `overdue`, plus `attention`, `recentActivity`, `asOf` |

### Example of a stale edit

A member submits `PATCH /api/issues/:issueId` with this body.

```json
{
  "version": 3,
  "status": "in_progress"
}
```

If another member already saved version 4, the API returns HTTP 409.

```json
{
  "error": {
    "code": "VERSION_CONFLICT",
    "message": "This issue changed while you were editing. Review the latest version.",
    "requestId": "example-request-id"
  }
}
```

Preserve the local draft, fetch the latest record and show what changed. Let the user reapply their edits against the current version. Never issue a silent overwrite.

## 7. Authentication, failures and recovery

### Session design

- Use the agreed JWT and bcryptjs stack. Hash with an asynchronous bcrypt cost of 12 as a starting point, benchmark on the target host and enforce the byte limit. Never return a password hash. Rate-limit login and registration. Return a generic invalid-credentials response for failed sign-in.
- Issue a short-lived signed JWT in a host-only HttpOnly cookie, SameSite=Lax, path `/`, Secure under production HTTPS. Use a one-hour lifetime and matching cookie expiry. No refresh endpoint in v1. Validate a fixed allowed algorithm, signature, expiry, issuer, audience, subject and the user's current `sessionVersion`. Keep tokens out of URLs, browser storage and JSON responses.
- Sign-out increments the user's session version to invalidate all their active sessions. Label this behavior in the UI. Clear the cookie with matching attributes. Clear the personal query cache before showing login. On expired sessions, redirect once to sign-in and preserve only safe internal return paths.
- Under the same-origin design, require a matching trusted `Origin` and a custom `X-IssueFlow-Request: 1` header on browser mutations including login and logout. Require JSON for requests with bodies. Deny untrusted origins and credentialed wildcard CORS. Use the Vite proxy in development. Test rejected origins and missing headers.
- Apply a 64 KB JSON body limit, allowlist fields and sort names, validate every ID, reject untrusted query operators and render user text as plain text. Never log passwords, tokens, cookies, full bodies or database connection strings.

### Failure matrix

| Situation | Server behavior | User experience and recovery |
|---|---|---|
| Malformed input or missing version | 400 `VALIDATION_ERROR` with field errors | Keep changes, focus the first invalid field. |
| Missing or expired session | 401 `UNAUTHENTICATED` | Clear stale account data, return to login once. |
| Member tries owner action | 403 `FORBIDDEN` | Explain missing permission. Refresh viewer role. |
| Unknown, deleted or inaccessible project or issue | 404 `NOT_FOUND` with the same response to an outsider | Show unavailable state without disclosing title, members or existence. |
| Duplicate email, key or member | 409 with stable code for the conflicting field | Explain correction, keep valid fields. Never duplicate a record. |
| Unknown account during Add member | 404 `ACCOUNT_NOT_FOUND` only after owner check | Ask the owner to verify the address or have the person register. Rate-limit lookup. |
| Assignee outside project | 400 `INVALID_ASSIGNEE` | Refresh the member picker. Preserve the other edits. |
| Stale write | 409 `VERSION_CONFLICT` | Restore the board or retain form draft. Fetch latest and offer review. |
| Too many requests | 429 with `Retry-After` | Pause retries and show when the action can be retried. |
| Database unreachable | Readiness and dependent routes return 503 `DB_UNAVAILABLE` | Keep the app shell. Show a retry action. Never show zero results for an outage. |
| Network loss during a write | Outcome may be unknown | Disable duplicate submits. Refetch before retrying. Look up the saved issue before creating again. No automatic write retries. |
| Unexpected exception | 500 `INTERNAL_ERROR` with request ID. Log sanitized context. | Show a support reference and retry option. Preserve unsaved form state when safe. |

Safe GET requests may retry once on transient network errors or 5xx responses. Never retry validation, permission or missing-resource errors automatically. If offline, show a banner. No offline queue in v1.

## 8. Local setup, deployment and verification

### Configuration

Use a checked-in `apps/api/.env.example` with placeholders and load the real ignored `apps/api/.env` deliberately. The browser needs only a relative API base path. Keep the web build independent of database credentials.

| Setting | Purpose |
|---|---|
| `PORT=4000` | Express HTTP listener |
| `WEB_ORIGIN=http://localhost:5173` | Expected browser origin, replaced with the HTTPS deployment origin in production |
| `MONGODB_URI` | Private application database connection string |
| `MONGODB_TEST_URI` | Separate disposable replica-set database for tests |
| `JWT_SECRET` | Strong randomly generated server secret, required from Phase 2 |
| `NODE_ENV` | Development, test or production configuration |

Fail fast on invalid production configuration. In development, allow the shell and health endpoint to run without a DB connection, return 503 for dependent work, log a sanitized reason and retry with bounded backoff. Track connection loss and recovery. Handle process termination by draining HTTP and closing Mongoose. Tests import `app.ts` without opening a real network listener by default.

### Commands expected at handoff

From the repository root after configuring the environment, a reviewer should be able to run the following commands. Codex must implement and verify the scripts as their phases land. These are intended commands, not evidence of successful execution.

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

From a second PowerShell terminal, verify the server and Vite proxy.

```powershell
Invoke-RestMethod http://localhost:4000/api/health
Invoke-RestMethod http://localhost:5173/api/ready
```

Run checks against an isolated test database. Configure Playwright to start its own test servers on dedicated ports or explicitly stop development servers first.

```powershell
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm build
pnpm --filter @issueflow/web exec playwright install chromium
pnpm test:e2e
```

The initial scaffold uses `pnpm install` to generate the lockfile. Subsequent reproducible installs use the frozen lockfile. Test startup must refuse the application DB, require a dedicated test database name and isolate parallel runs. Never clear a non-test database. Controlled test fixtures belong only in test setup. The running application starts with real empty states.

### Deployment target

**Vercel production target.** Use one project rooted at the repository, Node 24, the pinned pnpm release, frozen install and Turbo build. Publish apps/web/dist as static assets. Route /api and its descendants to a Node function exporting the Express app. Keep the original path, method and query. Serve index.html for React Router HTML navigations only. Unknown API paths stay JSON 404 and missing assets stay 404. Check direct links, cookies over HTTPS, cold and warm requests and production builds before release. Public deployment requires separate authorization.

Set NODE_ENV=production, WEB_ORIGIN to the exact HTTPS origin, MONGODB_URI to the application database and JWT_SECRET to a private random secret in host settings. Never expose them through VITE_ variables or use application data for previews or tests. Reuse one bounded MongoDB connection pool and pending connection promise per warm instance. Retry failed initialization on later requests. Do not listen, schedule background retries or disconnect per request in the function. Use atomic, expiring MongoDB rate limits shared across instances. Only trust platform-provided client addresses on Vercel. Enforce section 7 host-only Secure cookies and same-origin mutation checks.

**Standalone Node target.** Keep the following long-running server path for local production checks and alternate hosting.

Build the Vite client and API in one pipeline. Use one Node host with HTTPS and MongoDB Atlas. Express mounts `/api` and its JSON 404 handler before serving `apps/web/dist`. Serve the SPA entry for eligible HTML navigation requests only. A missing API route or asset must not return the HTML shell. Resolve paths from built files and test a direct browser refresh on an issue link.

Provide a root `pnpm start` for production. Keep secrets in host configuration. Set the public origin, verify readiness and test cookie behavior over HTTPS. Use the host-assigned port. CI runs a frozen install, static checks, unit tests, isolated MongoDB integration tests, build and browser smoke test. Check that the API uses a test DB throughout CI. Do not expose credentials to untrusted pull requests.

A public GitHub repository with screenshots or a short demo is required for the supplied assessment. A live deployment is optional. If unavailable, document how to run locally and provide a real recorded walkthrough. Never share live database access or credentials.

## 9. Implementation phases and acceptance checks

Each phase ends with a report and a hard stop. Treat unchecked items as targets. Add relevant tests while building each feature. Keep releases small enough that a failing change can be located.

### Phase 1. Workspace and connectivity

**Goal.** Establish a working pnpm and Turborepo foundation.

- [ ] Inspect existing files. If a root Vite starter exists, move it safely into `apps/web`. Otherwise scaffold React 19, TypeScript and Vite. Remove only confirmed unused starter files. No Next.js example apps.
- [ ] Create the API, shared validation, compiler and lint packages from section 4. Configure the workspace, Turbo tasks, environment examples, ignored files, lockfile and root scripts.
- [ ] Mount a minimal responsive IssueFlow shell with a working API connectivity panel, error and retry states. Configure Tailwind, shadcn/ui foundations, Lucide, React Router, Axios and TanStack Query. No sample project or user data.
- [ ] Implement `/health`, `/ready`, scoped origin handling, JSON errors, unknown routes and shutdown. Add automated health and proxy checks. Add the blank Code0 log template.
- [ ] Run install, lint, typecheck, test, build and dev. Verify ports 5173 and 4000, health through the proxy, a real DB ping and a controlled unavailable case.

**Exit.** Both processes start from the root. Readiness agrees with reality. If credentials are missing, report real DB verification as blocked. Stop before implementing accounts.

### Phase 2. Account lifecycle

**Goal.** A signed-in account can return to a protected page after reloading.

- [ ] Implement the user model, unique normalized email index, shared input schemas, password hashing, register and login forms.
- [ ] Complete Code0 checkpoint A before finishing session verification. Implement cookie issuance, sign-out, `/auth/me`, origin protection, rate limits and protected routing.
- [ ] Test duplicate email, wrong password, missing or expired token, unexpected origin, sign-out invalidation and a browser refresh. Confirm secrets stay out of the client.
- [ ] Until Projects exists, show a signed-in welcome state and working sign-out action. No dead navigation.

**Exit.** Demonstrate registration, refresh, valid login, logout and rejection of a formerly valid cookie. Stop before project code.

### Phase 2.5. Landing page and authentication UI

- [ ] Give guests a landing page with registration and sign-in entry points. Keep protected links and signed-in routing intact.
- [ ] Check responsive layouts, keyboard access, validation, refresh and sign-out against the existing account lifecycle.

**Exit.** Guests can reach both account flows and returning users retain their session. Stop before projects.

### Phase 3. Projects and team access

**Goal.** Two registered accounts can share a project. A third stays outside it.

- [ ] Build the project schema, ownership-scoped unique key, list, create, detail and edit. Add member management using existing accounts.
- [ ] Complete Code0 checkpoint B before implementing the project access helper. Apply the same access rules to all current project endpoints.
- [ ] Build Projects, Members and edit dialogs with loading, empty and error states. Until Issues exists, open new projects on Members.
- [ ] Run isolated API tests for owner, member and outsider. Test repeated membership, unknown email, duplicate key, cross-project reads and member attempts to edit project settings.

**Exit.** Show three independent sessions, one shared project, no leakage in lists and a denied direct link. Stop before issues.

### Phase 4. Issues and activity

**Goal.** Deliver a complete workflow from creation through closure.

- [ ] Add issue and activity models, transactional numbering, assignment rules, version checks, valid status changes and owner-only soft deletion.
- [ ] Build issue forms, direct links, list, detail drawer, activity timeline and My issues. Implement status changes through an accessible menu before drag-and-drop.
- [ ] Pause for Code0 checkpoint C after drafting the base project query and before implementing its filters and pagination. Add validated filters, search, pagination and stable sort. Preserve navigation across refresh.
- [ ] Test concurrent issue creation, invalid assignee, outsider access, stale updates, rollback, deletion and filters. Assert persisted rows and events. Refresh and restart the API to verify data survives.
- [ ] Run the two-account browser journey in section 2 with a third-account access check. Record actual results.

**Exit.** The full issue lifecycle works with persistent history and no board dependency. Stop before board or overview work.

### Phase 5. Board, overview and interaction polish

**Goal.** Show the same project through multiple consistent views.

- [ ] Reuse issue queries and mutations to build three status lanes, pagination, status menus, dnd-kit interactions, optimistic movement and recovery.
- [ ] Implement overview aggregation and the attention list. Verify empty, all-complete, overdue and mixed-status projects. Prove an outsider's records never change the counts.
- [ ] Exercise a failed move, two tabs editing the same issue, a keyboard-only move and a phone-sized viewport. Verify counts against database records and repeat after reload.
- [ ] Review focus, contrast, responsive layouts, long titles, touch targets and error messages. Add optional comments only if separately selected after the required work passes.

**Exit.** Show one successful move, one rejected move with recovery and a refresh where board, list and dashboard agree. Stop before GitHub work.

### Phase 5.5. GitHub integration and synchronization

**Entry.** Start only with explicit authorization after verifying the core workflows through Phase 5, including access isolation, transactional history and consistent views. This phase is planned and unimplemented.

- [ ] Demonstrate owner-only connection and recovery for public and private repositories. Confirm unconnected projects work without GitHub credentials.
- [ ] Demonstrate creation and edits from each side with one linked pair, correct mappings and no echo writes. Verify visible failure, conflict review and retry without local data loss.
- [ ] Verify all section 3 GitHub surfaces, PR metadata and history. Demonstrate merge without closure, completed closure, reopening and “not planned” across list, board and overview after refresh.
- [ ] Pass the [integration scenarios](docs/github-integration.md#integration-scenarios) and repeat the core regression suite.

**Exit.** Record evidence of both sync directions, verified closure and recovery across function invocations. Stop before release work.

### Phase 6. Release and assessment evidence

**Goal.** Make the submission independently reproducible.

- [ ] Run the complete check suite from a clean clone. Verify a production build, server start, real connection and browser smoke journey. Test unknown API routes and deep links.
- [ ] Fix regressions, rerun affected checks and add coverage for defects. Use Code0 D or E when applicable. Record actual failures honestly.
- [ ] Verify the README includes name, problem, working features, architecture, stack, prerequisites, environment setup, commands, test results, screenshots or demo, limitations and a summary of three to five actual Code0 tasks.
- [ ] Capture the populated project list, issue history and board from genuine user actions. Include a mobile view. Remove personal data and secrets. Use the recorded demo plan below.
- [ ] Run a final tracked-file review. Exclude secrets, credentials, dependency folders, build outputs, unrelated ZIPs, internal notes and fake analytics. Publish only when explicitly authorized. Verify any supplied public link as a signed-out visitor.

**Exit.** Provide working setup steps, results, limitations, evidence and the repository or demo URLs that actually exist. Leave sending the employer submission to the user unless separately authorized.

## 10. Code0 handoffs and evidence

The assignment requires three to five genuine activities using the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0). Plan A, B and C as the three main activities. D and E are alternatives or additions. Confirm the actual paths before handing off. Keep prompts focused and do not paste secrets, session cookies, database strings or private user records.

At a checkpoint, Codex should supply the specific files, a ready-to-copy prompt adapted to the actual implementation, the expected change and verification command. The user runs Code0 in VS Code. After the user shares the response or edits, Codex should inspect the diff, compare it to the requirements, help run verification and record the outcome. A checkpoint is complete only with real assistance and a verification result. Never substitute a Codex response for Code0.

### A. Phase 2, session handling

Open `apps/api/src/modules/auth`, the user model and session middleware.

> Review the existing sign-in handler and user model. Suggest a minimal implementation for checking the session cookie, expiration and session version on GET /api/auth/me. Identify what must happen after logout. Keep the response free of sensitive fields. Explain one rejected request and propose a test.

Independently verify a valid cookie, a missing cookie, an expired token and replay after logout with the auth integration suite. Inspect the browser cookie settings.

### B. Phase 3, permissions

Open `apps/api/src/modules/projects/access.ts`, the project model and member route.

> Given the ownerId and memberIds model, review how project reads and owner-only membership changes should enforce access. Show a focused helper or change that returns 404 for a stranger and 403 for a member attempting an owner-only action. Identify one way a list query could disclose another project.

Verify with three users and two projects. Compare list results and direct reads. Confirm a rejected action leaves the database unchanged.

### C. Phase 4, issue queries

Open the issue service, shared query schema and integration tests.

> Review this project issue search and pagination implementation. Help combine a literal title query, status, priority, assignee and due filters with the access boundary. Identify how page totals can drift from the visible filter and suggest a stable tie-breaker. Limit proposed edits to this query and its tests.

Verify a literal search containing punctuation, combined filters, tied timestamps, an empty page, deleted rows and inaccessible projects. Compare API totals with direct counts in the isolated database.

### D. Optional debugging

Open a genuine failing test and the smallest relevant code path. Remove secrets.

> Diagnose the observed failure using this sanitized error and the reproduction steps. Identify the first incorrect state, propose the smallest fix and give a regression test that fails before the correction.

Save the real failure output and the rerun. Skip this activity if no defect occurred.

### E. Optional testing

Open the issue mutation and activity test suite.

> Review the issue update transaction for missing concurrency tests. Propose one deterministic test using two clients editing the same version. Describe the expected HTTP responses, final issue version and activity count.

Verify one success, one 409 and exactly one successful update event. Run `pnpm test:integration` and explain the result in your own words.

### Evidence template for each completed activity

| Field | Record |
|---|---|
| Task and date | Actual phase, files and objective |
| Code0 input | Exact prompt used, with secrets omitted |
| Code0 contribution | Specific suggestion or change and any advice rejected |
| Independent check | Command or manual reproduction, expected versus observed behavior |
| Outcome | Final decision, actual results and a commit, diff or redacted screenshot if available |

Keep the detailed record in `docs/code0-usage.md` and summarize it in the README. Planned work does not count. The candidate should be able to explain every choice and test.

## 11. Release proof and review checklist

### Minimum test matrix

| ID | Scenario | Pass condition |
|---|---|---|
| T01 | API running with database disconnected | Health responds, readiness is 503 and UI offers Retry. |
| T02 | Register twice with case variants of the same email | One account exists, second request gets 409. |
| T03 | Replay a session after logout | Protected endpoint returns 401. |
| T04 | Outsider requests a known project or issue | Generic 404. No project names, activity or dashboard leakage. |
| T05 | Member attempts to add a user or delete an issue | 403. Data remains unchanged. |
| T06 | Create issues concurrently in the same project | Distinct numbers, one creation event per issue. |
| T07 | Assign to a user outside the project | 400. Previous assignment and version remain unchanged. |
| T08 | Two clients edit the same version | One update succeeds. One gets 409. One update event exists. |
| T09 | Activity insert fails in a controlled transaction test | The issue write rolls back. |
| T10 | Filter and paginate across deleted and inaccessible rows | Correct totals, deterministic order and no leakage. |
| T11 | Reject a board move, then reload | UI recovers, original status persists, totals agree. |
| T12 | Due yesterday, today and completed yesterday | Only yesterday's open issue is overdue. |
| T13 | Mobile and keyboard-only use | Create, assign, move and return without dragging. |
| T14 | Restart API, open a direct link in production mode | Saved issue loads and unknown API paths return JSON 404. |
| T15 | Repeat the Phase 5.5 integration scenarios | Verified two-way sync, accurate resolution, isolation and recovery with no duplicate effects. |

### Suggested 90-second demo

- **0 to 15 seconds.** Sign in, create a project and show the empty state.
- **15 to 35 seconds.** Add a registered teammate. Create an issue with a clear title, assignee, priority and due date.
- **35 to 55 seconds.** Switch to the teammate's browser profile. Find the issue under My issues and move it across the board.
- **55 to 75 seconds.** Refresh the owner view. Show the stored actor, status change and updated counts.
- **75 to 90 seconds.** Show a denied outsider link and the actual test summary. End on the repository README.

**Interview preparation.** Explain why the counter is atomic, why edits carry a version, how the app prevents cross-project disclosure, when optimistic updates roll back, how data persists across a restart and which Code0 suggestion you changed after testing.

## 12. Phase report and next command

Use this compact format at each stop.

```text
Phase N | Complete, partial or blocked
Delivered
  Working user journey and changed paths
Verification
  Commands, observed results and checks that could not run
Manual review
  Route, actions and expected behavior
Code0
  Completed evidence, pending handoff or none in this phase
Remaining
  Defects, blockers, scope decisions and next phase name
Stopped
  Waiting for explicit authorization
```

**First command to paste into Codex**

> Read PROJECT_REQUIREMENTS.md in full. Inspect the existing IssueFlow workspace. Implement Phase 1 only using Turborepo and pnpm. Reuse existing work, run the Phase 1 checks and report actual outcomes using section 12. Do not implement authentication, publish anything or start Phase 2. Stop after the report.

**Later phases**

> Start Phase N only. Check the preceding exit criteria, follow the matching Code0 checkpoint if present, verify this phase and stop. Do not start another phase.

Replace N with the approved phase number.

## Technical references

- [Turborepo task configuration](https://turborepo.dev/docs/crafting-your-repository/configuring-tasks)
- [MongoDB transactions and deployment requirements](https://www.mongodb.com/docs/manual/core/transactions/)
- [OWASP session management guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- [OWASP cross-site request forgery prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- [OWASP password storage and bcrypt limitations](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)

