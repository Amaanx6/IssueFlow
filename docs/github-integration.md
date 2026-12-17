# GitHub integration architecture proposal

Future Phase 5.5 only. The [product requirements](../PROJECT_REQUIREMENTS.md) govern scope and authorization. This proposal defines no live endpoints or schema changes.

## Connection and trust

Keep account authorization and GitHub App installation separate. Bind the authorization callback to the signed-in owner and intended project with single-use state. Recheck ownership and verify the selected repository's stable ID, owning account, installation and required permissions against GitHub before saving. List only repositories accessible through both grants. Keep credentials and signing secrets server-side. A GitHub identity never grants IssueFlow membership.

Process `installation` and `installation_repositories` changes against stored installation and account IDs. Suspend affected connections on removal or lost permissions. Disconnect invalidates pending work without deleting local issues. Reauthorize on reconnect, reconcile existing links for the same repository and never send old operations to a replacement repository. Check the active binding again before each external write.

## Proposed Atlas records

| Record | State and constraints |
|---|---|
| Projects | Optional connection reference. Enforce one active connection per project. |
| GitHub installations | Unique `githubInstallationId`, owning account ID, permission state and suspension or removal time. |
| Repository connections | Project ID, `githubInstallationId`, `githubRepositoryId`, authorized account ID, repository visibility, status, connection generation and priority label preferences. Index installation and repository together for routing. |
| Issues | Optional `githubRepositoryId`, `githubIssueId`, `githubIssueNumber`, `githubIssueUrl`, `githubSyncStatus`, `githubLastSyncedAt`, sanitized `githubSyncError`, closure reason, last open status and `linkedPullRequests` with section 3 fields keyed by stable PR ID. Use a partial unique index on project, repository and stable GitHub issue ID for linked records. Retain links on soft deletion to prevent reimport. |
| Webhook deliveries | Unique delivery ID, event, action, verified routing IDs, minimal necessary event data, receipt time and processing outcome. Limit retention of private data. |
| Synchronization operations | Unique logical operation key, connection generation, direction, issue reference, source version, last synchronized field values, state, attempts, next attempt time and lease expiry. Index due work. |

Use UTC timestamps and stable external IDs as strings. Keep verified user-to-GitHub identity mappings separate from email matching. Represent external reporters and actors explicitly without inventing local accounts. Preserve one transactional activity per changed issue version. Store project events and operational events separately with unique source keys, then combine authorized entries for display. Hide deleted issue history.

## Delivery and recovery

1. Isolate webhook intake from browser mutations. Bound the raw body and verify its signature with the webhook secret before JSON parsing. Reject invalid signatures. Validate event and action, then verify installation, repository and owner against the connection. Keep section 7 protections on browser requests.
2. Persist the verified delivery and pending work atomically before acknowledging. A duplicate delivery succeeds without repeating work. If storage fails, report failure and support redelivery. Reconcile missed changes against GitHub after outages.
3. For local mutations, commit the issue, activity and outbound intent in one Atlas transaction. Perform network calls after commit. Return the saved issue with pending status even when GitHub is unavailable.
4. Use authenticated scheduled invocations of Vercel Functions to claim bounded batches with expiring leases. Resume abandoned work on later invocations. Require no permanent worker, in-memory timer or work after the response. Honor rate-limit reset and retry hints, persist bounded backoff with jitter for transient failures and surface exhausted attempts for authorized retry.
5. Correlate outbound creates with an opaque operation marker. Reconcile an early webhook or ambiguous API timeout against that marker and the repository before retrying. If the result remains uncertain, pause for review. Never blindly repeat a create. Match subsequent events by stable IDs and suppress already-applied values and echoes.

## Applying changes

- Handle `issues` actions `opened`, `edited`, `assigned`, `unassigned`, `closed`, `reopened`, `labeled` and `unlabeled`. Import through the existing counter and transactional history rules. Validate incoming text against local limits and flag incompatible values for review. Subscribe to `issue_comment` only if comments are implemented.
- Compare current local and GitHub values with the last successful snapshot. Fetch current remote state before applying stale or ambiguous events. Merge independent changes. For divergent edits to the same field retain both versions for explicit resolution, then recheck the local version before committing. Never revive deleted issues. Advance the successful sync time only after reconciliation.
- Map only eligible GitHub identities to project participants. Preserve unrelated labels and assignees. Flag ambiguous multiple assignments or conflicting priority labels. Removing a mapped label must not silently erase a required priority. Let the owner configure a fallback or review the mapping.
- Both To do and In progress map to open. Local Done requests completed closure and local reopening requests open. For inbound resolution require a verified `issues.closed` event with completed reason and matching current state. Record “not planned” separately, exclude it from completed resolutions and flag any conflicting local Done for review. Reopening restores the previous open status or To do. Reconcile missed closure deliveries before crediting resolution.
- Use `pull_request` events and verified GitHub references to update linked PRs. Resolve references against the connected repository and issue number. A PR event changes PR metadata and history only.

## Integration scenarios

Use an isolated disposable replica set, signed test deliveries and a controlled GitHub API substitute. Verify persisted records, activity counts and outbound calls. Use authorized test repositories for the final end-to-end check.

| Exercise | Expected result |
|---|---|
| Connect public and private repositories, attempt a second link, test member and outsider access | Only authorized repositories appear. One active link persists. Member management attempts return 403 and outsiders receive generic 404. |
| Forge a signature, alter signed bytes or mismatch installation, owner or repository | No unauthorized work or data disclosure. Browser mutation checks still pass their regression tests. |
| Create from either side, replay delivery, deliver an echo before the create response, simulate response loss | One issue pair, one local number and one creation activity. No duplicate create or feedback loop. |
| Edit title and body, assign and unassign, add and remove labels, try unmapped identities | Supported changes round-trip. Unrelated metadata survives. No unauthorized assignment. |
| Race edits, reorder close and reopen, deliver an update after deletion | Independent edits merge, conflicts require review, newest confirmed state wins over stale events and deleted records stay hidden. |
| Link, close or merge a PR, then deliver completed closure twice, reopen and close as not planned | PR details persist. Only the completed issue event produces a resolution, exactly once. Reopening restores open counts and not planned adds no completion. |
| Fail storage, interrupt processing, rate-limit GitHub and exhaust retries | Redelivery or lease recovery resumes work. Committed local edits remain visible. Retry reconciles once and clears the failure. |
| Revoke permissions, remove installation, disconnect and reconnect with queued changes | Old work cannot write to another repository. Reauthorization restores valid links. Unconnected projects retain normal CRUD, history and counts. |
