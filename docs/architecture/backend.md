# Backend boundaries · 3.1

Baseline main at 43982373e4d6b7e479022c6d66f02f9324d89fb5, with the user's PRD v2.0 replacement pending. Frozen install and seven baseline unit tests passed. The baseline Playwright run reached /login instead of / after sign-out following session recovery. Vite warned about a chunk over 500 kB. Live hosting has not been verified.

## Request and trust boundaries

Express in apps/api/src/app.ts assigns a request ID and disables caching. Browser mutations require exact WEB_ORIGIN and X-IssueFlow-Request set to 1. Parse JSON up to 64 KB. Validate strict shared inputs, derive identity from the session, authorize each scoped service, serialize allowlisted DTOs and finish with JSON 404 and sanitized errors. Return the request reference on failure. Keep cookies, hashes, raw exceptions, request bodies and URIs out of logs. Health reads state even during outages. Readiness requires a successful ping. Dependent operations fail closed with 503.

The current Vercel Services entry src/function.ts calls ensureConnection on demand. One pending promise and a pool of five serve a warm instance. Failure releases the promise for retry. Standalone server.ts owns listening, reconnect and shutdown. Vercel Services compiles the TypeScript entrypoint itself; its build command compiles the shared package and typechecks the API without emitting a second API entrypoint. Standalone builds continue to emit dist. Production runtime verification remains required.

Existing users store name, unique emailNormalized, hidden passwordHash and sessionVersion. auth_windows stores keyed attempt counts with TTL expiry. Register and login return data directly containing the account. GET /auth/me verifies JWT claims and matches the current version. Logout revokes that version across devices and clears the cookie. Keep these collections unchanged. No membership exists on users.

## Domain and write protocol

src/modules/models.ts binds six collections to a supplied connection. ObjectIds stay internal. Return strings, UTC ISO timestamps and nullable calendar dates without timezone conversion. All business operations below are planned.

* Projects embed unique non-owner memberIds and one ownerId. Reserve owner/key even in trash. Transfer swaps owner and membership atomically after disconnect and collision checks. Only active ↔ archived ↔ trashed transitions are valid. Disconnect before archive. Archived is read-only, trash owner-only. Restore one step at a time. Inactive projects leave ordinary lists, counts, search and inbox.
* Every assignment, restore and departure transaction must write the same project document under a revision guard before changing issues. Recheck the roster on retry. Departure removes access, clears assignments, increments issue versions and emits events together. Establish and test a bounded batch in 3.2 and abort the whole operation above it. Never remove the owner.
* Increment nextIssueNumber with $inc and read the updated counter in the creation transaction. Keys are display-only. Use immutable IDs in URLs. Check active project labels and participant IDs. Retire labels without removing history. Soft deletion preserves number and status. Hide deleted parents and their comments, events and notifications. Restore clears invalid assignments.
* Match expected version on edits and state actions, quoted If-Match on deletes. Return 409 on conflict and preserve drafts for reload. Unchanged patches emit nothing. Actor-scoped create keys bind a request digest to its result. Reject changed payloads on replay. Reconcile uncertain outcomes before retry.
* Use config/transaction.ts with the same session on every operation. Fail on unsupported topology. Never perform external calls in retryable callbacks. Commit the issue, exactly one versioned activity and required notification or sync intents together. Unique event keys deduplicate retries. Only created, updated, deleted and restored carry issueVersion. Other actions use namespaced names. Record actor source and changed fields, omitting long description contents. Comments retain authors and tombstones. Inbox uniqueness is per recipient, source event and type. Exclude actors and recheck current access.
* Aggregate over accessible active projects, exclude deleted rows before grouping and share filters between totals and data. Join people in batches. Count overdue only for open issues before today UTC.

## Provider boundary for 3.6

See [integration notes](../github-integration.md). Reserve github_installations (unique installation ID, account, permissions, status), github_connections (settings, actor, visibility, generation, separate active project and repository uniqueness), github_issue_links (unique connection/local and connection/remote pairs, URLs, numbers, snapshots and state), pull_requests (unique repository/number and linked issues), github_sync_operations (unique dedupe key, target, source version, lease, attempts, sanitized failure, state/nextAttemptAt index) and webhook_deliveries (unique delivery ID, minimal routing payload, processing status, TTL after success).

Only signed bounded raw webhook intake precedes JSON middleware. Persist before acknowledgement. Recheck repository rights and connection generation, use expiring leases and bounded retries, reconcile ambiguous creates and quarantine conflicts. Disconnect stops writes. Only authoritative completed closure resolves work. Keep credentials server-side and local work available without GitHub.

## Rollout and recovery

No backfill for new collections. Automatic creation and indexing disabled on domain models. Test with pnpm test:integration against issueflow_test only. test/replica.ts checks a writable replica set, uses random collection prefixes and removes only those named collections. Before enabling routes, inspect existing data for duplicates, verify a backup, compare declared keys and partial filters against listIndexes, then explicitly create missing indexes in an approved environment and verify again. Stop on conflicts. Never run destructive sync. Roll back by disabling the new routes and reverting code, retaining records and indexes for review.
