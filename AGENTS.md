<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": true` in the root `turbo.json` or `turbo.jsonc` to opt in; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->

# IssueFlow repository instructions

## Before editing

- Read PROJECT_REQUIREMENTS.md in full. It is the single source of truth. Read SKILLS.md before any UI, UX or browser interaction work. Preserve the managed block above.
- Inspect Git status, staged changes, manifests, lockfile, scripts, tests and applicable instructions. Protect existing user edits. Reuse working setup. Keep this repository independent of other projects and archives.
- Work only on the explicitly authorized phase or requested correction. Check the preceding exit criteria against actual behavior. State the goal, edits and blockers. A phase report, review, Git request or approval of completed work does not start the next phase.
- Follow PRD v2.0 section 9 one approved subphase at a time. Preserve 1, 2 and 2.5. Deliver backend 3.1 through 3.7 before dashboard 4.1 through 4.6, then integration QA 5 and release 6. Leave apps/web and the protected welcome screen intact through backend acceptance. Require explicit sign-off before 4.1. Never silently cut scope, add future features, seed application data or present placeholders as working features.

## Small, reversible changes

- Group one coherent change and its checks per commit. Keep the project runnable at each checkpoint. Avoid mixing unrelated refactors, formatting or another contributor's changes.
- Review the diff and staged paths. Stage intended files explicitly. Exclude credentials, real environment files, cookies, logs, dependencies, generated outputs, archives and private notes. Track sanitized examples and the single pnpm lockfile.
- Use the existing Git identity. Never alter identity to impersonate someone, add tool branding, generated signatures or assistant co-author trailers. Use a concise imperative commit subject and explain how and why in the body when helpful.
- Observe explicit local-only instructions, including the 3.1 no-push gate. Otherwise, under the user's standing Git instruction, push each verified checkpoint to its configured GitHub branch unless the user requests manual push or local work. Check the destination and verify the remote hash. Report the commit message, short hash, what changed, how it works, checks and push outcome. If blocked, preserve local commits and give the manual command.
- Never force push, rewrite shared history, discard edits, deploy, create a public repository or send the submission without explicit authorization. Prefer a reviewed revert commit for rollback. A push does not authorize another phase.

## Architecture and data

- Follow sections 4–8. Use pinned Node and pnpm, Turbo, strict TypeScript, React 19 with Vite, Express 5 and Mongoose on Atlas or a local replica set. Keep shared compiler and lint settings. Use the repository map and create paths only when needed.
- Both apps depend on @issueflow/shared via workspace:*. Export browser-safe Zod schemas, DTOs and codes as ESM and declarations. Never import across apps or expose server models or secrets. Build shared before consumers and watch it during development. Keep dev, database and browser tasks uncached.
- Keep the app factory separate from listening, database lifecycle and shutdown. Use relative /api, a scoped Axios client with credentials and bounded timeout, Vite 5173 to Express 4000, and one HTTPS origin in production. Preserve liveness during outages. Require a real ping for readiness and return 503 DB_UNAVAILABLE on failure.
- Validate inputs strictly. Enforce trusted origins, X-IssueFlow-Request on mutations, JSON and the 64 KB limit. Use section 6 envelopes and safe errors with request IDs. Never log credentials, private payloads or raw database errors. Keep secrets in ignored apps/api/.env or host configuration.
- When authorized, follow section 7 for bcryptjs, expiring HttpOnly JWT cookies, session version invalidation and rate limits. Derive identity and permissions on the server. Check membership on every scoped read, mutation, list and aggregate. Return generic 404 to outsiders and 403 for member attempts at owner actions.
- Preserve section 5 indexes, UTC timestamps, string public IDs, project membership, atomic numbering, explicit issue versions, soft deletion and transactional history. Never downgrade transactions to separate writes. Reject stale changes and exclude inaccessible or deleted records from counts.

## Verification and handoffs

- Include success, failure and recovery tests with each change. Run relevant checks before pushing and all phase checks at completion. Use pnpm lint, typecheck, test and build, plus integration, browser and manual checks as suites land. Verify clean installs with pnpm install --frozen-lockfile. Report actual results and exact blockers.
- Use only isolated disposable replica-set test databases. Refuse the application database and unsafe names, isolate parallel runs and never clear non-test data. Keep fixtures in test setup.
- Follow section 10. A is complete. Pause at B in 3.2 after route definitions and model context, before the permission condition. Pause at C in 3.3 after the base query, before the pagination tie-breaker. D and E are optional genuine activities only.
- Provide actual paths, sanitized prompt, expected change and verification command. Await real output or revised instructions. Review the diff, independently verify and record genuine evidence in docs/code0-usage.md. Never invent sessions, test results, screenshots or completed work.
- Finish each phase with the section 12 report covering status, delivered paths, verification, manual review, Code0, remaining work and the explicit stop. Wait for authorization.

## Local design skills

Read skills.txt and the applicable .agents/skills/<name>/SKILL.md files before UI work. Apply the Charles workflow in SKILLS.md. Keep upstream resources, license and credits intact. Their bundled script lockfiles belong only to the vendored tools. Never install them as workspace packages. Product requirements, accessibility, phase gates and privacy take precedence.

## Remaining Code0 scope

Activity A is complete. Use only B and C next. Give Code0 one small decision in one file per checkpoint, with a short answer and no broad implementation or test run. For B request the outsider versus member status check only. For C request the stable pagination tie-breaker only. Keep the original handoff timing and verify all surrounding behavior independently.
