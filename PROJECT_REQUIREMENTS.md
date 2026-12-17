# IssueFlow | Product requirements and implementation plan

**Version 2.0 · December 17, 2026 · Frigga Cloud Labs software developer internship**

**Backend-first edition · Start with 3.1 only**

This version supersedes the mixed frontend and backend roadmap. The team reports Phases 1, 2 and 2.5 complete. Preserve the working landing page, authentication screens, session lifecycle and protected welcome route. Code0 A is recorded as merged in PR #1. Deployment, current branch state and later phases require evidence. This document defines planned work and does not certify a build.

**Decision rule.** Define the whole user journey first. Deliver the remaining API and data behavior through 3.7 before building the authenticated dashboard in 4.1. One approved decimal subphase per turn. “Start Phase 3” authorizes 3.1 only. A checkpoint response resumes its current subphase only. Never treat this file as permission to publish, deploy, change DNS or modify live data.

**Product promise**  
A small development team can record a bug, assign one responsible person, follow its progress and verify who closed it. The list, board and dashboard must agree after a refresh.

**Delivery**  
One public GitHub repository, runnable MERN application, setup guide, actual screenshots or short demo, tested workflows, known limitations and evidence of three to five real Code0 activities. The assessment deadline calculated from the supplied email is December 18, 2026 at 3:20 PM IST, assuming the displayed receipt time was IST. Recheck available time before starting.

**Quick navigation**  
[Phase checklists](#9-implementation-phases-and-acceptance-checks) · [Code0 prompts](#10-code0-handoffs-and-evidence) · [Acceptance tests](#11-release-proof-and-review-checklist) · [Codex start command](#12-phase-report-and-next-command)

**Repository filename**  
Store this document at the repository root as `PROJECT_REQUIREMENTS.md`. Reconcile newer verified details from the checkout before replacing older text. Keep one authoritative roadmap.

## 1. Instructions for Codex

This file defines the whole product. **Only the user's current instruction authorizes work on a phase.** If given this file alone, read it, inspect the repository and identify the first unverified phase. Wait for a phase number before writing code.

1. Read this file and applicable repository instructions. Inspect the working tree, package manifests, scripts, lockfile and existing tests. Preserve unrelated user work. IssueFlow is independent of TraceGrid and ORION. Do not import the archive.
2. Check the prior phase's exit criteria against the actual repository. Reuse working files. A previous chat or an unchecked list does not establish implementation status. If a prerequisite fails, report the exact blocker and continue independent work within the authorized phase.
3. State the phase goal and planned edits briefly. Implement that phase only. Include its tests and failure paths now. Avoid stubs that look functional. Hide actions for later phases.
4. Observe the Code0 checkpoints in section 10. At a reserved task, prepare the files and prompt. Pause before doing that specific work. Resume the same phase after receiving actual Code0 output or the user's revised instruction.
5. Run the relevant checks. Fix failures introduced by this phase. Mark blocked checks as unverified with the exact reason. Never claim that tests, builds, database writes, screenshots or Code0 sessions happened without evidence.
6. Report using section 12 and **stop**. Approval for Phase N does not authorize Phase N+1. A request to fix a defect stays within the same phase. Respect the user's Git instructions. Do not push, deploy, publish a repository or send the submission based on this document alone.

### Phase index

| Phase | Outcome | Gate |
|---|---|---|
| 1. Foundation | Turborepo, React, Express, MongoDB | Reported complete |
| 2. Accounts | Real authentication and protected session | Reported complete, Code0 A |
| 2.5. Public UI | Dark landing page and auth, protected welcome screen | Reported complete, preserve |
| 3.1. Architecture | Domain model, indexes, shared contracts, API boundaries and test harness | Start here |
| 3.2. Projects | Team lifecycle and permissions | Code0 B and three-account tests |
| 3.3. Issues | CRUD, history, lifecycle, queries and concurrency | Code0 C and transaction tests |
| 3.4. Collaboration | Discussions, event feed and notifications | Recipient isolation |
| 3.5. Read APIs | Dashboard, search, project statistics and board queries | Aggregate reconciliation |
| 3.6. GitHub | Repository connection, synchronization, PR tracking and recovery | Authorized integration evidence |
| 3.7. Backend acceptance | Security, contracts, OpenAPI and reproducible API suite | Explicit sign-off before UI |
| 4.1–4.6. Dashboard | Six separate UI deliveries against verified endpoints | One subphase per approval |
| 5. Integration QA | Cross-account, browser, accessibility and deployment tests | Release candidate |
| 6. Release | Vercel, documentation, evidence and submission package | Explicit publication approval |

### Priorities and time pressure

- **P0, assessment minimum.** Preserve authentication. Ship project creation and editing, membership and permissions, issue creation, assignment, status, priority, due dates, filtering, pagination, conflict handling, history, owner soft deletion, personal work list, functional navigation, tests, documentation and Code0 evidence.
- **P1, full planned product.** Add member removal and leaving, archive and restore, issue restore, labels, comments, notifications, project statistics, dashboard, keyboard-accessible board and drag interactions.
- **P2, advanced work.** GitHub synchronization is the flagship integration. Ownership transfer and reversible project deletion are additional workflows. No autonomous repository writes beyond explicitly enabled issue synchronization.

All tiers are in the full roadmap. Priorities define a contingency plan. Before 3.1 compare the remaining time with the supplied deadline. If necessary, propose a P0 release track that retains 3.7, the matching parts of 4.1 through 4.4, and Phases 5 and 6. Record approved deferrals and hide their UI. Never skip gates, silently cut scope or mark deferred work complete. Do not hold up unrelated local work for an external preview deployment.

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

**Limits.** One assignee per issue, no outbound invitation email, file uploads, chat, billing, sprints, custom workflows, password reset or global administrator. No verified-email assumption. Confirm the intended person's identity before sharing sensitive data. Only two project roles. Ownership transfer is the only role change.

### Operations beyond the basic matrix

| Operation | Allowed actor | Required effect |
|---|---|---|
| Remove another participant, transfer ownership, archive or trash a project | Current owner | Confirm target, check version and record actor |
| Leave a project | Non-owner member | Revoke own access and clear assignments. Owner transfers first. |
| Create or retire labels, restore a deleted issue | Owner | Preserve historical references |
| Attach active project labels, comment, reopen or unassign | Any active participant | Check project access and record changes |
| Edit or delete a comment | Original author with current access | Mark edited or remove body, retain event metadata |
| Read or dismiss a notification | Recipient with current resource access | Never expose another user's inbox |
| Manage GitHub connection or retry writes | Owner with verified repository permissions | Require authorization for the exact repository |

All write operations require an active project except explicit recovery actions. A removed user is an outsider even on older issue links.

### GitHub workflow for 3.6 and 4.6

Connect project tracking to development without asking teams to enter the same issue twice. Keep this capability out of available-feature lists and product screens until implemented and verified. Unconnected projects retain the full local workflow.

Only the project owner may authorize a GitHub account, install and authorize the GitHub App, list repositories accessible to both, select one public or private repository per project, configure synchronization, disconnect or reconnect. Show the repository visibility and explain which issue content will leave IssueFlow before confirmation. Pause synchronization on revoked permissions, repository access loss or installation removal. Preserve local work and show how to restore access.

Create a GitHub issue automatically for each new local issue while connected. Automatically import issues opened on GitHub. Synchronize title, description, mapped assignees, configurable priority labels and supported status changes in both directions. Preserve local changes on GitHub failure and offer a visible retry. Keep the GitHub issue's stable ID, number and URL alongside the independent local key.

A developer or authorized coding agent can investigate the mirrored issue and reference it in a pull request. Show the link through review and merge. When GitHub closes the issue after a qualifying merge, use the authoritative completed issue closure webhook to mark it Done and record the resolution. A PR link or merge alone never resolves an issue. Record a “not planned” closure separately without treating it as completion. Reopening restores an open state and records the change. Autonomous code fixes and PR creation by IssueFlow are outside this phase.

## 3. UI and interaction specification

### Visual direction

Build a compact, dark graphite developer workspace. The most prominent item on a project screen is the actual work list. Keep one primary action per context. Use a small original mark with two offset square outlines beside the IssueFlow wordmark. Inside the signed-in workspace avoid hero banners, decorative charts, giant statistic tiles, gradients and unnecessary onboarding steps.

| Element | Design decision |
|---|---|
| Surfaces | `#09090B` canvas, `#0E0E11` sidebar, `#121215` lanes, `#18181B` elevated surface, `#27272A` dividers |
| Text and accent | `#FAFAFA` primary, `#A1A1AA` secondary, `#B6F36B` action and focus with dark button text, `#F87171` destructive |
| Status | Hollow circle for To do, half-filled circle for In progress, checked circle for Done. Include readable labels. |
| Priority | Low, Medium, High, Urgent. Use increasing signal bars and text. Reserve red for urgency, errors and destructive actions. |
| Type | Geist Sans when bundled, system sans fallback. 22/28 px page heading, 14/20 body, 12/16 metadata. Use monospace for issue keys. |
| Geometry | 4 px spacing base, 8 px controls radius, 12 px panels, 1 px borders. Shadows only on floating menus, drawers and dialogs. |
| Motion | 120 ms hover, 200 ms tabs, 250 ms drawers. Respect reduced motion. No animation needed to understand a change. |

### Public site and shared identity

Use the latest approved Stitch PNGs and DESIGN.md for visual fidelity. The centered hero and circular dots supersede older split-layout and ASCII references. Reuse Phase 2.5 typography, tokens, controls, focus states and motion in the signed-in shell. Consult AGENTS.md, SKILLS.md, skills.txt and installed Charles skills for design principles, color, unslop, UX animation, polish and craft. Apply Motion for React, selected KokonutUI components and Transitions.dev patterns where useful. Check existing dependencies first.

Public navigation links Product, How it works and Features must lead to meaningful sections. Center “Less tracking. More shipping.” above the description and Get started and Explore the product actions. Render a decorative, pointer-responsive canvas of small circular dots behind the hero. Use gentle displacement, spring recovery, subtle lime highlights and a static mobile or reduced-motion fallback. Pause offscreen. Never intercept input.

Place the interactive workspace preview below the hero. Show a selectable issue, detail drawer and status change. Follow with Board-first List / Board / Activity switching, three walkthrough steps, closing CTA and footer. Remove design frame labels. Isolate illustrative records in the public demo. No demo records in signed-in views or MongoDB. Hide GitHub product claims until verified.

**Desktop, 1024 px and wider.** A 224 px left rail holds the wordmark, Overview, My issues, Projects, then recent accessible projects. Put the account menu and sign-out at the bottom. The main region has a 60 px header with breadcrumbs at left and a single primary action at right. Use 24 px content padding. Keep filters immediately above the work, with clear active states.

**Tablet, 768 to 1023 px.** Collapse the rail to an accessible menu. Keep the project title, list and board switch, and primary action visible. Fold secondary filters into a popover.

**Mobile, below 768 px.** Use a top menu, 16 px gutters, stacked issue rows and full-screen details. Give the board a status switcher with counts and one visible lane. Use the same status menu as desktop. Keep forms scrollable with reachable actions above the mobile keyboard. No horizontal page overflow at 360 px.

### Screen contracts

| Route | What the user sees and does | Empty or failure behavior |
|---|---|---|
| `/register` and `/login` | Signed-in users go to `/dashboard`. Guests see a centered 400 px form, visible labels, password reveal, submit and account-switch link. Registration adds name and password confirmation. | Inline field errors, focus first error, generic login rejection. Preserve safe fields. |
| `/` | Public landing for everyone. Guests see Sign in and Get started. Signed-in users see Open dashboard. | Session failures offer Retry. Sign-out returns here. |
| `/dashboard` | Protected destination after login or registration unless resuming a safe private link. Phase 2.5 shows name, email and sign-out. Keep the welcome screen through 3.7. Phase 4.1 adds the shell and Overview. Phase 4.2 activates project creation. | Guests go to login. Refresh restores the session. |
| `/overview` | Phase 4.1 compatibility alias. Redirect once to `/dashboard`. The following row describes the Overview content. | No redirect loop. |
| Overview content at `/dashboard` from Phase 4.1 | Compact counts for Open, In progress, Done and Overdue. Below them show a prioritized attention list and recent issue activity. | First use offers Create project. With projects but no issues, offer the project picker. |
| `/my-issues` | A cross-project list limited to the current assignee. Show project key, title, status, priority and due date. Default to open, allow Done and All. | “Nothing assigned to you” differs from “No issues match these filters”. |
| `/projects` | Name and key, owner, role, member count. Open a project or create one. Show issue counts only once the API provides them. | “Create your first project” opens the creation dialog. |
| `/projects/:projectId/issues` | Breadcrumb, project name, New issue, tabs for List, Board and Members. Search plus status, priority, assignee and due filters. | New project offers Create issue. Filtered empty state offers Clear filters. |
| `/projects/:projectId/board` | Same project header and compatible filters. Three lanes in workflow order. Count, labeled cards and status menu per card. | Empty lanes remain valid drop targets. Report per-lane retrieval failures. |
| `/projects/:projectId/members` | Member names and role badges. Owner sees Add member and Edit project. | Unknown email explains that the person must register first. Duplicate adds keep one row. |
| `/issues/:issueId` | Shareable details. From a list or board, open a 520 px right drawer over the prior screen. A direct link renders a standalone page. | Invalid or inaccessible resource gets “Issue unavailable” and a safe return link. |
| Unmatched path | Short 404 with a route home. | Never lose access to sign-out or navigation. |

### Dashboard navigation and task flow

| Destination | Entry and action | Empty, failure and return behavior |
|---|---|---|
| `/dashboard` | Brand or Overview. Show cross-project totals, open work, approaching deadlines, recent updates and accessible projects. | First account opens Create project when available. No eligible project means no New issue action. |
| `/notifications` | Bell with unread count. Switch All or Unread. Open item or mark read. | Removed targets disappear. Unavailable link returns to inbox. |
| `/projects/:projectId/activity` | Activity tab with actor, timestamp, field change and links. | Read-only. Show “No changes yet” only after success. |
| `/projects/:projectId/settings` | Owner edits project details, manages labels and opens archive, transfer or trash actions. | Show current project key as immutable. Hide management for members. |
| `/projects/:projectId/settings/github` | Owner opens Integrations, selects an authorized repository and reviews data sharing. | Show disconnected, pending, connected, paused, error and retry states. |
| `/projects/:projectId/trash` | Owner opens Deleted issues in settings and selects Restore. | Show former status and assignee fallback. Do not restore silently. |
| Account menu | Show current name and email, Projects shortcut and sign out of all sessions. | A failed sign-out shows Retry. No password or profile controls without endpoints. |
| Global search | Button or Ctrl/Cmd+K opens a keyboard-navigable dialog. Search accessible project names, keys and issue titles. | Escape restores focus. Show bounded results, keyboard selection and an explicit empty state. |

**Route staging.** The table describes the finished product. Only expose destinations implemented in the current approved subphase. Selecting a project opens Members in 4.2 and List from 4.3 onward. Show the active project in the sidebar and keep shared project actions in the header. Show List, Board, Members and Activity as available. Settings opens from the project menu. A former member who loses access must leave the project view and clear cached private data.

**Dashboard drill-down.** Counts for Open, In progress, Done and Overdue link to `/issues` with the corresponding filters across accessible projects. My issues adds the current assignee. Priority distribution uses labeled counts with accessible links. Sort up to five upcoming assignments by due date. List up to five recently updated projects with completed/total counts. No percentage when there are zero issues. A row opens details and browser Back restores scroll, filters and pagination. Show eight latest accessible events. Show loading and retry per region so one failed request cannot erase unrelated content.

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

### Interaction contracts for adding, editing and removing records

| User action | Interaction and persistence | Failure and recovery |
|---|---|---|
| Create project | Projects → New project. Suggest a key from the name, let the owner edit it and preview CHK-1. Submit once. Add the saved row, open the new project and show its empty workflow. | Keep fields on error. Focus duplicate key and offer another value. |
| Add teammate | Members → Add member → exact registered email → confirm. Refresh roster, count and assignee options. | Explain duplicate and unknown accounts only to the owner. Offer no invitation claim. |
| Remove teammate or leave | Confirm name and affected assignment count. Show that issues remain and become unassigned. Refresh roster, issues and totals. | Revalidate membership at commit. Reject owner removal. Preserve the roster if the write fails. |
| Transfer ownership | Owner selects an existing member, reviews privileges and types project key. Demote previous owner to member. | Reject nonmembers and target key collisions. Disconnect integration before transfer. |
| Archive or trash | Settings → archive with confirmation. Archived projects are read-only. Owner may restore or type the key to trash an archived project. | Require disconnect before archive. Only the owner sees trash and can restore to Archived. No permanent purge in this release. |
| Create issue | Select project from global entry or inherit it inside a project. Add title and optional fields. On success open the returned key. | Keep input after validation. On uncertain result reconcile before retry. |
| Assign or remove assignee | Choose roster member or Unassigned. Refresh My issues for affected accounts on next fetch. | Stale roster triggers reload without discarding other inputs. |
| Add or remove label | Owner creates project labels. Members select or deselect active ones in the editor. Retired labels disappear from choices. | Reject foreign label IDs. Preserve historical mentions. |
| Resolve or reopen | Change status from row, drawer or board. Record the actor and new status. Reopening defaults to To do unless another open state is selected. | On conflict show newest values and the user's draft side by side. Never silently overwrite. |
| Delete or restore issue | Owner confirms key and title. Remove from current views. Trash restores the prior status, clearing an ineligible assignee. | Preserve issue number. Explain that local deletion leaves an external issue intact. |
| Discuss | Add a plain-text comment from detail. Author can edit or confirm removal. Mark edited content and show a tombstone on removal. | Keep failed drafts. Avoid duplicate retries. Never send an internal comment to GitHub automatically. |
| Read updates | Open notification, mark it read and navigate to the linked record. Mark all read affects only current viewer. | Recheck access before showing metadata. Refetch unread count after errors. |

### Planned GitHub surfaces for 4.6

| Surface | Required behavior |
|---|---|
| Project integrations | Offer Connect GitHub, repository selection dialog, connected repository details, status, synchronization preferences, disconnect confirmation and reconnect. Restrict management to owners. |
| Issue list | Show a labeled GitHub icon, GitHub issue number, sync status and linked PR indicator where applicable. |
| Issue details | Include Open on GitHub, sync status, last successful sync time, safe failure details, Retry synchronization and a GitHub activity timeline. Show each linked PR's number, title, author, branch, open/closed/merged state, GitHub URL and merge time when merged. |
| History | Record repository connection at project level. Record GitHub issue creation, PR linking and merge, GitHub closure with reason, reopening and sync failure against the issue. Attribute external actions clearly. |

## 4. Architecture and repository boundaries

Express owns the API gateway responsibilities. Keep the existing `/api` prefix and wire format. No separate gateway process. Route order is request ID, bounded raw GitHub webhook route with signature verification, normal browser middleware, validated feature routes, JSON 404 and error handling. Keep the webhook exception narrow. Existing auth routes are the regression baseline.

Use section 6 for integration contracts. Reconcile any existing GitHub engineering notes with these requirements in 3.6. Never depend on client-only permission checks.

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
| `projects` | `name`, immutable `key`, `description`, `ownerId`, `memberIds[]` excluding owner, `version`, `state`, `nextIssueNumber` initially 0, timestamps | Unique `(ownerId,key)`, lookup `memberIds` |
| `issues` | `projectId`, `issueNumber`, `title`, `description`, `status`, `priority`, nullable `assigneeId`, `labelIds[]`, `reporterId`, nullable `dueDate`, `version`, nullable `deletedAt`, timestamps | Unique `(projectId,issueNumber)`, `(projectId,status,updatedAt)`, `(assigneeId,status,dueDate)` |
| `activities` | `projectId`, `issueId`, `actorId`, `action`, `changes[]`, `issueVersion`, `createdAt` | Partial unique `(issueId,issueVersion)` for versioned issue mutations only, `(projectId,createdAt)` |
| `comments` | `issueId`, `projectId`, `authorId`, `body`, version, edit and deletion timestamps | `(issueId,createdAt)` |
| `labels` | Project, normalized name, accessible preset color, retiredAt | Unique `(projectId,normalizedName)` |
| `notifications` | Recipient, project, optional issue, source event, type, readAt, createdAt | Unique recipient/event/type, inbox by recipient, read status and time |
| `github_installations` | Stable installation ID, account ID, permission snapshot, status | Unique installation ID |
| `github_connections` | Installation, project, repository ID and visibility, settings, authorized actor, state, generation | Unique active project and active repository separately |
| `github_issue_links` | Connection, local issue, remote stable ID, number, URL, last synchronized values, state, timestamps | Unique connection/local issue and connection/remote ID |
| `github_sync_operations` | Dedupe key, operation, source version, target, lease, attempts, nextAttemptAt, safe failure | Unique dedupe key, index state and nextAttemptAt |
| `webhook_deliveries` | Delivery ID, event, validated routing IDs, minimum required data, receipt and processing state | Unique delivery ID, bounded retention after success |
| `pull_requests` | Repository, number, title, URL, author, branch, state, merge time and linked issue IDs | Unique repository and number |

- A project key matches `^[A-Z][A-Z0-9]{1,7}$` after normalization. Issue keys combine project key and number. They are display labels scoped to a project. Links always use immutable IDs. Include project name in cross-project views where labels can coincide.
- For access, match `ownerId == actorId` or membership in `memberIds`. Never rely on displayed project keys. Use an atomic conditional add with `$addToSet`. Reject duplicates and owner re-adds. Public member summaries expose ID, display name and role only.
- Allocate issue numbers by incrementing the project counter with `$inc` and reading its updated value. Never use collection count. Within one MongoDB transaction create the issue and initial activity with the same session. Verify the assignee belongs to that project. Never reuse deleted numbers.
- For PATCH and DELETE, require the client's last seen version. Update only an accessible, undeleted issue matching that version. Increment the version and write one event for the changed fields in the same transaction. A stale version returns `409 VERSION_CONFLICT`. An unchanged patch returns the existing issue without a new event.
- Versioned issue actions include `created`, `updated`, `deleted` and `restored`. Project, comment and GitHub events use distinct types, optional issue reference, explicit actor source and unique event keys. Track old and new status, priority, assignee and due date. For long description edits store only that the field changed. Set the actor and timestamps on the server. Soft deletion excludes an issue from direct reads, lists, dashboard counts, comments and visible activity.
- Transactions require a supported MongoDB deployment. Use Atlas or a local replica set, including in integration tests. Confirm a rollback test leaves neither an orphan activity nor a partially edited issue. If transactions are unavailable, surface a configuration error. Never silently switch to inconsistent writes.
- Use server aggregation over authorized project IDs for totals. Exclude deleted issues before grouping. Avoid one request or database lookup per row. Defer indexing optimizations until real queries justify them.

### Cross-record consistency

- Use embedded member IDs for the intended small teams. Maintain one owner and no duplicate membership. Ownership transfer updates owner and membership in one transaction. Membership changes and assignment writes must coordinate on the same project revision or write guard so a concurrent edit cannot reassign a removed member. Test the race.
- On departure, clear assigned issues, increment affected versions, record events and remove access atomically within the supported small-project limit. Test the largest supported batch. Abort cleanly when the limit is exceeded. Recheck active membership on restore. Historical actors remain attributed without exposing email.
- Project state transitions are active to archived, archived to active, archived to trashed, trashed to archived. Exclude inactive projects from normal totals, search, assignments and notifications. Require an owner for recovery. Keep keys reserved. No cascade purge.
- Save issue changes, activity and required durable notification or sync work within the same transaction. No external HTTP calls inside a database transaction. No event on unchanged input. Add unique event identifiers to prevent duplicates during retries. Never export internal fields in shared contracts.
- Reuse the existing auth, session and rate-limit storage. Verify actual model names and fields before altering code. Do not reset Atlas, drop production indexes or perform destructive migrations. Provide backfill and rollback instructions for any required data change.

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
| Comment | Trimmed plain text, 1 to 2,000 characters |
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
| GET | `/issues` | Accessible cross-project list. My issues supplies `assignee=me`. Dashboard drill-down omits it. |
| GET | `/issues/:issueId` | 200 with issue, project summary, reporter, assignee and viewer permissions |
| PATCH | `/issues/:issueId` | `version` plus at least one editable field. 200 with authoritative issue |
| DELETE | `/issues/:issueId` | Owner only. Send current version in `If-Match` as quoted integer. 204 on soft deletion |
| GET | `/issues/:issueId/activity` | Paged activity, newest first with actor names and changes |
| GET | `/dashboard` | Authorized counts, assigned attention list, recent events and `asOf` UTC |
| GET, POST | `/issues/:issueId/comments` | Paged comments or 201 after validated creation |

### Additional contracts by backend subphase

All paths share the `/api` prefix. Do not prefix browser routes. Use one version convention per resource, body `version` on edits and state actions, quoted `If-Match` for deletes. Owner-only project changes require the current project version. Reject stale writes with 409 and a safe recovery path. For creates support an actor-scoped idempotency key where retries risk duplication. A repeated key with a different body conflicts. Record final wire examples in OpenAPI.

| Phase | Method and path | Behavior |
|---|---|---|
| 3.2 | GET `/projects?state=active` | Explicit archived filter for participants, trashed filter restricted to owner |
| 3.2 | DELETE `/projects/:id/members/:userId` | Owner removes a member or a member leaves by own ID. Return 200 with affected count and new version. |
| 3.2 | POST `/projects/:id/transfer` | Existing target user ID, version, confirmed key. Return updated roles. |
| 3.2 | POST `/projects/:id/archive` and `/projects/:id/restore` | Guard transition, return 200 with project and state |
| 3.2 | DELETE `/projects/:id` | Archived project only. Verify version and exact key confirmation. Return 204. |
| 3.3 | GET, POST `/projects/:id/labels` | List available labels or owner creates a label, 201 |
| 3.3 | DELETE `/projects/:id/labels/:labelId` | Retire within this project, 204 |
| 3.3 | GET `/projects/:id/issues?deleted=true` | Owner-only trash, bounded pagination |
| 3.3 | POST `/issues/:id/restore` | Owner restores with expected version, return updated issue |
| 3.4 | PATCH, DELETE `/issues/:id/comments/:commentId` | Verify participant, author and parent. Return edited comment or 204. |
| 3.4 | GET `/projects/:id/activity` | Newest first, paginated shared project and issue events |
| 3.4 | GET `/notifications` | Viewer scoped, optional unread filter, paged rows plus unread total |
| 3.4 | PATCH `/notifications/:id` and POST `/notifications/read-all` | Mark one or all visible entries read. Idempotent. |
| 3.5 | GET `/projects/:id/stats` | Total, done, open, overdue, priority grouping, completion ratio or null |
| 3.5 | GET `/search?q=…` | Accessible projects and issues, max ten per type, blank query returns no results |
| 3.5 | GET `/dashboard` and existing list filters | Add priority counts, five upcoming assignments and five recent projects. Reuse per-status queries and issue PATCH for the board. |
| 3.6 | POST `/github/connect` and GET `/github/callback` | Owner starts authorization. Verify actor, short-lived state, installation and repository rights before linking. |
| 3.6 | GET `/github/repositories` | Paginate repositories the actor and installation both have access to |
| 3.6 | GET, POST, PATCH, DELETE `/projects/:id/github` | Owner reads, connects, configures or disconnects. Never return tokens. |
| 3.6 | GET `/issues/:id/github` and POST `/issues/:id/github/retry` | Eligible viewer sees link, PRs and status. Owner retries a recoverable operation, 202. |
| 3.6 | POST `/github/webhook` | Validate raw delivery and durably enqueue before 2xx. Duplicate delivery is a safe no-op. |

Use a single parameter name for each path in OpenAPI. Here `:id` denotes the preceding resource. Document exact methods, success bodies, errors, authorization, pagination and examples for every operation. Distinguish draft operations from implemented operations. Preserve verified Phase 2 contracts if the original plan differs and record discrepancies.

### GitHub sync contract

1. Before linking, disclose which project data will be shared and require explicit owner consent. Require authorization to share private repository data with the selected project membership. Do not automatically expose old private issues. Sync new records from connection time. Keep credentials server-side. Recheck repository access on connection changes. Revoke processing on installation removal, permission loss or disconnect.
2. Validate `X-Hub-Signature-256` against the original bytes with a timing-safe comparison. Deduplicate `X-GitHub-Delivery`. Check installation, repository, event and action. Handle installation, installation_repositories, issues and pull_request. Ignore unknown actions safely. An ordinary browser cannot enqueue external events.
3. Persist a work item before acknowledging receipt. Use a protected bounded runner triggered by an approved scheduler or queue compatible with the deployed Vercel plan. No reliance on an in-process timer after returning a response. Claim work atomically with an expiring lease. Use capped retries with backoff and provider retry hints. Surface exhausted work to the owner. Check connection generation again before outbound writes.
4. Use stable provider IDs. Ignore duplicate echoes by comparing last synced values and origin. Reconcile ambiguous creation timeouts before replay. If identity is uncertain, stop for owner review. Reject stale events by reconciling current remote state. For divergent edits retain both versions and expose explicit conflict resolution through connection or retry controls.
5. Mirror titles, descriptions, verified identity mappings and configured priority labels. Never infer accounts by display name. Local open states map to GitHub open. Preserve In progress while still open. Remote issue opens default to To do. Done closes as completed. A completed closure marks Done. Reopening returns to To do. A not-planned closure records a distinct external state, flags review and never auto-reopens or marks Done. A linked or merged PR by itself never changes issue status.
6. Soft deletion suspends the link without deleting the remote issue. Restore requires reconciliation. Disconnect stops queued changes and hides restricted external metadata. Local issues continue working without a connection.
7. Verify signed fixtures and a separately authorized sandbox repository round trip. Check invalid signatures, duplicate and late events, create in both directions, PR without closure, completed closure, reopening, not-planned closure, unmapped assignee, conflicts, rate limiting, restart recovery and revoked installation. Report unavailable credentials or unverified live behavior explicitly.

### List rules

Support `projectId` on the cross-project list and `labelId` within a project, subject to authorization. Accept `q` for literal case-insensitive title text or exact issue key. Escape pattern characters. Accept `status` as a workflow enum or `open`, `priority` as an enum, `assignee` as `me`, `unassigned` or a member ID, and `due=overdue`. Omit a filter for All. Combine filters with AND. Support `sort=updated`, `priority` or `due`. Default to newest update. Sort priority highest first and due earliest first with nulls last. Tie-break using ID. Reset page on filter changes and debounce search by about 250 ms.

The board replaces the status filter with three separate status queries and retains the other filters. Each lane uses its own total and Load more control. Never calculate full-project counts from a loaded page. When changing to board, explain that all statuses are shown. Preserve the previous list filter when returning.

### Public response shapes

Keep these views in the shared package. Use them for API contract tests. Always supply empty arrays and explicit nullable fields where the UI expects them.

| View | Public fields |
|---|---|
| Person | `id`, `name`. Add `email` only for the signed-in user's own account response. |
| Project summary | `id`, `name`, `key`, `owner`, `viewerRole`, `memberCount`, `version`, `state`, `updatedAt`. The count includes the owner. |
| Project detail | Summary plus `description` and `members` containing unique people with their roles, including the owner |
| Issue summary | `id`, `key`, `project` with ID, key and name, `title`, `status`, `priority`, `assignee` or null, `labels`, `dueDate` or null, `version`, `updatedAt` |
| Issue detail | Summary plus `description`, `reporter`, `createdAt` and `permissions` with `canEdit` and `canDelete`. Issue mutations return this same shape, except DELETE. |
| Activity | `id`, `issueId`, `issueKey`, `actor`, `action`, `changes` with field and old/new values when applicable, `createdAt` |
| Dashboard | `counts` with `open`, `inProgress`, `done`, `overdue`, plus `attention`, `recentActivity`, `upcoming`, `recentProjects`, `priorityCounts`, `asOf` |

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
- Issue a short-lived signed JWT in a host-only HttpOnly cookie, SameSite=Lax, path `/`, Secure under production HTTPS. Use a one-hour lifetime and matching cookie expiry. No refresh endpoint in the current scope. Validate a fixed allowed algorithm, signature, expiry, issuer, audience, subject and the user's current `sessionVersion`. Keep tokens out of URLs, browser storage and JSON responses.
- Sign-out increments the user's session version to invalidate all their active sessions. Label this behavior in the UI. Clear the cookie with matching attributes. Clear the personal query cache and return to the public landing page after explicit sign-out. On expired sessions, redirect once to sign-in and preserve only safe internal return paths.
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

### Backend reproducibility

From 3.7 include `docs/api/openapi.yaml`, a Postman collection with local variables and no live credentials, and `docs/api/verification.md`. A reviewer can exercise the API without the React dashboard. Document the cookie jar, exact local Origin and mutation header. Use synthetic users on the isolated database. Include a clean setup, test run, cleanup and recovery procedure.

### Deployment target

**Vercel production target.** Use one project rooted at the repository, Node 24, the pinned pnpm release, frozen install and Turbo build. Publish apps/web/dist as static assets. Route /api and its descendants to a Node function exporting the Express app. Keep the original path, method and query. Serve index.html for React Router HTML navigations only. Unknown API paths stay JSON 404 and missing assets stay 404. Check direct links, cookies over HTTPS, cold and warm requests and production builds before release. Public deployment requires separate authorization.

Set NODE_ENV=production, WEB_ORIGIN to the exact HTTPS origin, MONGODB_URI to the application database and JWT_SECRET to a private random secret in host settings. Never expose them through VITE_ variables or use application data for previews or tests. Reuse one bounded MongoDB connection pool and pending connection promise per warm instance. Retry failed initialization on later requests. Do not listen, schedule background retries or disconnect per request in the function. Use atomic, expiring MongoDB rate limits shared across instances. Only trust platform-provided client addresses on Vercel. Enforce section 7 host-only Secure cookies and same-origin mutation checks.

**Phase 2.5 test deployment.** The user will deploy to Vercel and later configure a reverse proxy under mubashirbuilds.me. Confirm the actual hostname. Keep API calls relative and use the exact configured public HTTPS origin. Test the deployed host and later the proxy separately for registration, login, refresh, logout, protected deep links, JSON API errors and asset routing. Record observed outcomes separately from local build results. Do not change DNS or deploy without authorization. A pending external smoke test does not prevent local Phase 3 work after local exit checks pass.

**Standalone Node target.** Keep the following long-running server path for local production checks and alternate hosting.

Build the Vite client and API in one pipeline. Use one Node host with HTTPS and MongoDB Atlas. Express mounts `/api` and its JSON 404 handler before serving `apps/web/dist`. Serve the SPA entry for eligible HTML navigation requests only. A missing API route or asset must not return the HTML shell. Resolve paths from built files and test a direct browser refresh on an issue link.

Provide a root `pnpm start` for production. Keep secrets in host configuration. Set the public origin, verify readiness and test cookie behavior over HTTPS. Use the host-assigned port. CI runs a frozen install, static checks, unit tests, isolated MongoDB integration tests, build and browser smoke test. Check that the API uses a test DB throughout CI. Do not expose credentials to untrusted pull requests.

A public GitHub repository with screenshots or a short demo is required for the supplied assessment. Vercel deployment is a project goal required for release. The employer accepts screenshots or a demo. If hosting is blocked, report that separately and supply a working local walkthrough for the assessment. Never share live database access or credentials.

## 9. Implementation phases and acceptance checks

**Execution rule.** One numbered subphase per approval. Each delivery includes code, corresponding automated tests, updated contract documentation, scoped regressions and the section 12 report. Stop after each subphase even when all checks pass. At B and C pause inside the subphase before solving the reserved decision. Do not ship placeholder responses, empty scaffolds masquerading as endpoints or test-only shortcuts in application code.

### Completed baseline

| Phase | Preserve | Regression check when affected |
|---|---|---|
| 1 | pnpm and Turbo, shared package, Express app factory, Atlas readiness, Vite proxy | Frozen install, lint, typecheck, tests, build and readiness |
| 2 | Register, login, current user, session expiry and sign-out across devices | Existing auth suite and rejected cookie replay |
| 2.5 | Public site, real account forms and protected welcome route | Landing, account lifecycle, responsive behavior and direct refresh |

### Phase 3. Backend only

Leave `apps/web` and the signed-in placeholder intact through 3.7. Shared types must remain compatible with the existing web build. For every upcoming screen, record its query, mutation, access rule, success data and failure response. Architecture work can define future schemas and draft contracts. Implement business behavior in the owning subphase.

### 3.1. Architecture, schemas and API foundation

**Inputs.** Inspect the current branch, package scripts, shared exports, auth and error contracts, Vercel entry, Atlas connection and test harness. Record the starting commit and any pre-existing failures. Do not reinitialize the workspace.

- [ ] Create a screen-to-endpoint matrix in `docs/api/coverage.md` including all section 3 actions. Mark existing, planned and optional endpoints. Record P0, P1 or P2, owning subphase and tests. Define permission outcomes on paper without writing the Code0 B guard.
- [ ] Document boundaries and decisions in `docs/architecture/backend.md`. Include the data relationships, assignment/removal race, project states, soft deletion, concurrency, event consistency, GitHub isolation, failure recovery, sensitive data handling and index rollout. Reconcile actual auth and membership storage with section 5.
- [ ] Implement browser-safe Zod enums, IDs, date and pagination schemas, DTO and error conventions. Reuse existing shared utilities. Keep compatibility aliases when required by existing consumers. Validate exports through both app builds.
- [ ] Implement concrete Mongoose models and index declarations for projects, issues, activities, comments, labels and notifications. Preserve users and auth storage. Specify integration data and indexes now, defer provider-specific persistence code to 3.6. Validate required fields and index behavior in isolation. No production index changes.
- [ ] Verify request IDs, sanitized errors, input limits, session middleware mounts, same-origin guards, 404 handling and serverless connection reuse. Fix only missing foundation behavior. Provide reusable transaction and isolated test helpers where needed. Keep health and readiness semantics intact.
- [ ] Start OpenAPI with verified existing routes and shared schemas. Track future endpoints separately. Do not advertise unimplemented operations. Test malformed IDs, invalid dates, invalid query types, duplicate keys, transactional rollback, connection failure, sanitized errors and existing auth.
- [ ] Run actual repo equivalents of `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:integration` and `pnpm build`. Inspect scripts before running. Report missing scripts, missing secrets or incompatible DB setup separately. Use only `issueflow_test` or explicitly isolated equivalents for writes.

**Exit.** Models, index tests, shared contract tests, existing auth checks and builds pass. Matrix and architecture cover planned workflows. Report blocked checks honestly. No project CRUD, runtime role condition, issue sort implementation, GitHub handlers, dashboard components or Code0 handoffs yet. Stop before 3.2.

### 3.2. Projects and team access

- [ ] Implement project creation, accessible list and detail, update and membership operations. Start with route definitions and model context. Before writing the permission condition, pause at Code0 B. Do not expose unguarded handlers.
- [ ] Implement owner checks, member read access, lookup limits, duplicate handling, member removal, self-leave, reassignment cleanup, ownership transfer and lifecycle actions according to agreed scope. Use controlled issue fixtures to verify cleanup before issue endpoints exist.
- [ ] Verify two projects, two owners, one shared member and an outsider. Test concurrent membership operations, owner removal denial, access after departure, key collisions, archive read-only enforcement, trash isolation and restoration.

**Exit.** API-only demonstration of create, share, edit, denied actions, removal and recovery. Update OpenAPI and stop.

### 3.3. Issue lifecycle and history

- [ ] Implement transactional numbering, issue create/read/update, assignment, status, priority, label lifecycle, due dates, activity, soft deletion and restore.
- [ ] Implement authorized project and cross-project queries. Pause for C before finalizing the pagination tie-breaker. Use one filter definition for data and totals.
- [ ] Test concurrent creates, simultaneous edits, reassignment during removal, malformed filters, inaccessible IDs, label isolation, unchanged edits, transaction rollback and restart persistence.

**Exit.** Complete the two-account issue demonstration through HTTP and verify denied outsider access, timeline and exact result counts. Stop.

### 3.4. Collaboration and notifications

- [ ] Implement paged comments and author-only edits and tombstones. Integrate project history with issue events from 3.3. Preserve original actors and avoid duplicate event creation.
- [ ] Notify the new assignee, added participant, affected reporter or assignee for comments and resolution, and owner for sync failures. Exclude the actor, deduplicate recipients, suppress formerly accessible records and implement read-one and read-all.
- [ ] Verify actor exclusion, two recipients, repeated delivery, cross-project access, deleted targets, revoked membership, author edits and read-state persistence.

**Exit.** Demonstrate a comment, a persisted notification, read acknowledgement and denial after membership removal. Stop.

### 3.5. Dashboard, search and board API coverage

- [ ] Implement authorized summaries, statistics, upcoming work, priority groups, recent projects, unread count and visible events. Define upcoming as open personal assignments from today through the following six UTC dates.
- [ ] Implement search and drill-down filters. Verify independent status pages, unassigned filters and status transitions with the existing PATCH. No duplicate board database.
- [ ] Reconcile results against test fixtures with more than one page, no records, complete projects, UTC boundaries and hidden records. Check representative query plans and repeated lookups.

**Exit.** All local dashboard and board states can be driven from documented JSON. Confirm counts after close, reopen, archive, remove and restore. Stop.

### 3.6. GitHub backend

- [ ] Implement the integration contract in section 6. Keep local projects working without GitHub secrets. Implement least-privilege repository authorization, mapping, status, connection lifecycle, durable delivery and guarded retries.
- [ ] Define server-only app credentials, callback and webhook URLs, queue configuration and test credentials in environment examples without values. Never use personal repositories for tests without authorization.
- [ ] Run the integration scenarios in section 6, save redacted results and distinguish fixture tests from a real round trip. If blocked, report the exact unverified scope. Require explicit deferral before calling the reduced backend complete.

**Exit.** A linked pair stays consistent across retry and restart, GitHub resolution is accurate, and disconnect halts writes. Stop.

### 3.7. Backend acceptance and contract freeze

- [ ] Compare the screen matrix, OpenAPI, route registrations, status codes, input validation and actual serialized responses. Verify all approved operations. No secrets in fixtures or exports.
- [ ] Exercise a clean API-only setup using the Postman collection. Run full unit, integration, contract and auth regression checks. Test unauthorized users, malformed and oversized requests, origin protection, rate limits, external callbacks, stale edits, retries and DB failure recovery.
- [ ] Verify health and readiness separately, cold and warm request behavior where available, test DB protection, Vercel build compatibility and current frontend compilation. Record live checks separately.
- [ ] Publish an internal acceptance report in `docs/api/verification.md` listing tested commit, commands, counts, evidence, known limitations, approved deferrals and unresolved blockers. Document the verified contract version.

**Exit.** All in-scope backend workflows pass. No unresolved critical data loss, isolation or authentication issue. No claim of full coverage for skipped checks. Ask for explicit approval before 4.1. Subsequent integration defects must be reproduced against the API independently. Fix the layer responsible, update tests and document any changed contract.

### Phase 4. Dashboard frontend only after backend acceptance

Use the approved dark design system. Build from real data. No new parallel backend. Browser-test each subphase with existing services, real empty states, loading, failure and permission variants. Maintain public-page and session regressions. Stop at each exit.

### 4.1. Shell, navigation and personal overview

- [ ] Replace the temporary welcome page with the responsive app shell and Overview. Implement account controls, protected routing, read-only metrics, attention list, activity and empty states. Introduce interactive links only as destinations ship.
- [ ] Verify authenticated refresh and sign-out, 360 to 1440 px layouts, keyboard, error recovery, data clearing on account switch and aggregates.

**Exit.** Signed-in users see only their own accessible workspace. Stop.

### 4.2. Projects and membership

- [ ] Build the directory, create and edit dialogs, recent list, member management, owner settings, archive, trash, restore and ownership actions. Enable project creation from Overview. Route to Members until issue views exist.
- [ ] Verify owner and member UI differences, denied direct navigation, stale roster handling and recovery from removal.

**Exit.** Owner adds a registered teammate, both reopen the project and a third person receives no details. Stop.

### 4.3. Issues and personal work

- [ ] Implement project List, My issues, dashboard drill-down, global search, editor, drawer and full-page detail, labels, comments, history, activity tab, inbox and issue recovery. Activate related overview links. Default project destination becomes List.
- [ ] Verify URL filters and pagination, direct links, draft retention, optimistic conflicts, removal and return focus. Recheck saved state after reload.

**Exit.** Demonstrate an issue from creation through resolution and reopening using two accounts, plus a denied outsider. Stop.

### 4.4. Board

- [ ] Build three lanes, independent loading and pagination, pointer and keyboard movement, touch menus, optimistic rollback and focus restoration. Reuse existing status actions and cache keys.
- [ ] Test rejected writes, stale versions, multiple tabs, empty lanes and consistency across My issues, Overview and List after refresh.

**Exit.** Move a card and reverse a failed move without duplicates. Stop.

### 4.5. Interaction and responsive review

- [ ] Review layout, keyboard-only use, reduced motion, contrast, loading, errors, mobile navigation and focus at 360, 390, 768, 1280 and 1440 px. Capture comparisons to the approved design.
- [ ] Check long names, empty projects, dense tables and narrow drawers. Remove accidental demo records, dead controls and overlapping interfaces.

**Exit.** Record browser evidence and remaining visual deviations. Stop.

### 4.6. GitHub UI

- [ ] Build owner settings, connection consent and selection, sync details, retry, conflicts, linked PRs and safe disconnect. Show explicit private-data implications before confirmation.
- [ ] Verify disconnected, pending, synced, failed, revoked, restricted and stale states. Confirm dashboard behavior remains intact with integrations disabled.

**Exit.** Demonstrate authorized connection, linked issue and recovery. Only claim live sync if actually verified. Stop.

### Phase 5. Full-stack integration and quality assurance

- [ ] Run all applicable section 11 scenarios, including direct links and two simultaneous sessions. Test user journeys through the production build against isolated data. Check routing, mutations, responsive layouts and regressions in public pages.
- [ ] Test approved preview deployment separately. Reproduce discrepancies with direct API calls before assigning a defect to the client or server. Update the smallest responsible layer, add a regression test and rerun.
- [ ] Record accessibility, responsive, browser, API, deployment and data-isolation results, known issues and release decision.

**Exit.** No unresolved blocker for the approved scope. Stop for release authorization.

### Phase 6. Release and assessment evidence

**Goal.** Make the submission independently reproducible.

- [ ] Run the complete check suite from a clean clone. Verify a production build, server start, real connection and browser smoke journey. Test unknown API routes and deep links.
- [ ] Fix regressions, rerun affected checks and add coverage for defects. Use Code0 D or E when applicable. Record actual failures honestly.
- [ ] Verify the README includes name, problem, working features, architecture, stack, prerequisites, environment setup, commands, test results, screenshots or demo, limitations and a summary of three to five actual Code0 tasks.
- [ ] Capture the populated project list, issue history and board from genuine user actions. Include a mobile view. Remove personal data and secrets. Use the recorded demo plan below.
- [ ] Run a final tracked-file review. Exclude secrets, credentials, dependency folders, build outputs, unrelated ZIPs, internal notes and fake analytics. Publish only when explicitly authorized. Verify any supplied public link as a signed-out visitor.

**Exit.** Provide working setup steps, results, limitations, evidence and the repository or demo URLs that actually exist. Leave sending the employer submission to the user unless separately authorized.

## 10. Code0 handoffs and evidence

The assignment requires three to five genuine activities using the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0). A is complete per the merged report. Preserve its actual record and leave the original prompt unconfirmed if unavailable. B and C are the two remaining planned activities. D and E are alternatives or additions. Confirm the actual paths before handing off. Keep prompts focused and do not paste secrets, session cookies, database strings or private user records.

At a checkpoint, Codex should supply the specific files, a ready-to-copy prompt adapted to the actual implementation, the expected change and verification command. The user runs Code0 in VS Code. After the user shares the response or edits, Codex should inspect the diff, compare it to the requirements, help run verification and record the outcome. A checkpoint is complete only with real assistance and a verification result. Never substitute a Codex response for Code0.

### A. Phase 2, session handling

See `docs/code0-usage.md` and merged PR #1 for session verification evidence. Do not reconstruct a prompt from examples.

### B. Phase 3.2, permissions

Use only the actual project access helper file. Ask for one short answer.

> Review the access condition in this file. How should it return 404 for outsiders and 403 for members attempting an owner-only action? Suggest only the necessary condition.

Verify with three users and two projects. Compare list results and direct reads. Confirm a rejected action leaves the database unchanged.

### C. Phase 3.3, issue queries

Use only the actual issue query file. Ask for one short answer.

> Which single stable tie-breaker should we append to the updated-time sort so tied records paginate deterministically? Show only the sort expression.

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
| T15 | Repeat the 3.6 integration scenarios | Verified two-way sync, accurate resolution, isolation and recovery with no duplicate effects. |

### Additional lifecycle tests

| ID | Scenario | Pass condition |
|---|---|---|
| T16 | Leave while an issue is being assigned | No assignment to a departed user survives. |
| T17 | Transfer ownership then reuse an old owner-only request | Only the new owner has privileges. Conflicting keys leave ownership unchanged. |
| T18 | Archive, trash and recover | Correct visibility and recovery order. No silent loss of issues. |
| T19 | Edit another author's comment or another user's inbox | Denied. Neither record changes. |
| T20 | Restore a deleted issue after assignee removal | Same key, valid status, unassigned, one restore event. |
| T21 | Search after losing access | No private records, counts, notification details or cached rows. |
| T22 | Refresh a private route via the custom hostname | Correct session or login, no redirect loop or HTML returned from API. |
| T23 | Cold start, interrupted worker and replayed delivery | No lost local write, duplicate external issue or duplicate activity. |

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

**Starting instruction**

> Read PROJECT_REQUIREMENTS.md v2.0. Start Phase 3 with subphase 3.1 only. Inspect existing work, produce the architecture and screen-to-API map, implement the shared contracts, core models, indexes and test foundation, then verify and report. Do not change dashboard UI, implement project endpoints, consume Code0 B or C, push, deploy or begin 3.2. Stop after the 3.1 report.

**Later instruction**

> Start only the named subphase. Verify prior exit criteria, preserve the approved scope and stop at its Code0 checkpoint if applicable. Run the relevant checks, update the evidence and stop for review.

## Technical references

- [Turborepo task configuration](https://turborepo.dev/docs/crafting-your-repository/configuring-tasks)
- [MongoDB transactions and deployment requirements](https://www.mongodb.com/docs/manual/core/transactions/)
- [OWASP session management guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- [OWASP cross-site request forgery prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- [OWASP password storage and bcrypt limitations](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)

- [GitHub delivery verification](https://docs.github.com/en/webhooks/using-webhooks/validating-webhook-deliveries)
- [GitHub webhook practices](https://docs.github.com/en/webhooks/using-webhooks/best-practices-for-using-webhooks)
- [GitHub issue and PR links](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue)
