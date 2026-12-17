# GitHub synchronization

[Setup](github-environments.md) · [Implementation](../apps/api/src/modules/github) · [Integration tests](../apps/api/test/github.integration.ts)

The GitHub App uses OAuth for the user's grant and installation credentials for repository work. IssueFlow project membership controls workspace access. The owner chooses which repository the project may share with its members.

```mermaid
sequenceDiagram
    participant App as IssueFlow
    participant DB as MongoDB
    participant Worker
    participant GH as GitHub
    App->>DB: Commit issue, receipt, activity and outbound job
    Worker->>DB: Claim job and check connection generation
    Worker->>GH: Find or write issue
    Worker->>DB: Save link and synchronized fields
    GH->>App: Signed issue or pull request event
    App->>DB: Record delivery ID and inbound job
    Worker->>GH: Read current issue or pull request
    Worker->>DB: Reconcile fields and record changes
```

## What crosses the boundary

| Action | Behavior |
| --- | --- |
| Create or edit a linked issue | The worker sends title, description, state, configured priority labels and mapped assignments. A marker in the body helps recover remote creation. |
| Complete an issue on GitHub | A completed closure maps to Done. A closure marked not planned has separate handling. |
| Merge a pull request | A closing reference such as `Fixes #42` or `Fixes PAY-3` in the PR body can resolve the linked issue. A plain mention does not qualify. |
| Open the issue discussion | The API checks current access and the link's remote ID. It reads GitHub comments in pages of 30 and returns the closing account when available. The panel refreshes every minute while open. |
| Disconnect or trash | The app cancels outstanding work and invalidates the old generation. It does not delete the remote repository. |

## Failure handling

The [webhook](../apps/api/src/modules/github/webhook.ts) verifies the raw payload signature and deduplicates delivery IDs. The [worker](../apps/api/src/modules/github/worker.ts) uses leases, checks repository access and retries transient failures. The scheduled worker also processes deferred jobs.

If a write times out, retry the unchanged form. If remote creation has an uncertain outcome, inspect GitHub for the linked issue before attempting another create. If both sides edited a field, the owner should compare versions before choosing the local or remote resolution. Multiple assignees or an unmapped remote assignee can require review. Restore app permissions before retrying a revoked grant.
