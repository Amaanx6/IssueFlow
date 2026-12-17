# Backend architecture

[Overview](../../README.md) · [GitHub sync](../github-integration.md) · [Verification](../release-evidence.md)

## Runtime and trust boundaries

[app.ts](../../apps/api/src/app.ts) constructs Express. [server.ts](../../apps/api/src/server.ts) owns local listening, connection retries and shutdown. [function.ts](../../apps/api/src/function.ts) adapts the API to Vercel. A warm instance reuses the connection and shares one pending connection attempt. The pool limit of five applies per instance.

Browser mutations require the configured origin and `X-IssueFlow-Request: 1`. The API limits ordinary JSON bodies to 64 KB. GitHub uses a separate signed raw-body endpoint. Errors contain a code, safe message and request ID. Record the ID when diagnosing failures and omit tokens, cookies and request bodies from reports.

Passwords use bcryptjs. The server verifies the signed HttpOnly session cookie against the user's current session version. Logout invalidates that version. Protected queries check current membership. An outsider receives a generic 404 for inaccessible resources. Members receive 403 for owner-only operations.

## Storage and consistency

```mermaid
erDiagram
  USER ||--o{ PROJECT : owns
  USER }o--o{ PROJECT : participates
  PROJECT ||--o{ ISSUE : numbers
  PROJECT ||--o{ LABEL : defines
  ISSUE ||--o{ COMMENT : contains
  ISSUE ||--o{ ACTIVITY : records
  ACTIVITY ||--o{ NOTIFICATION : triggers
  PROJECT ||--o{ CONNECTION : retains
  CONNECTION ||--o{ SYNC_JOB : queues
  CONNECTION ||--o{ ISSUE_LINK : maps
  ISSUE ||--o{ ISSUE_LINK : references
```

- **Projects** embed an owner and member IDs. Owner and project key form a unique pair. The counter allocates issue numbers inside transactions. Project IDs stay stable through ownership changes.
- **Issues** have a unique project and number pair. API paths use IDs. Edits carry an expected version. Deletes use a quoted version in `If-Match`. A stale mutation returns 409. Reload the current record before reconciling the draft.
- **Collaboration** stores comments, activity and per-recipient notifications. Issue deletion preserves the original number. A trashed project is visible only to its owner. Moving to Trash invalidates the connection generation and cancels outstanding GitHub work in the same transaction.
- **Receipts** bind actor and idempotency key to the request digest and saved response. Distinct submissions may share a title. The server can replay a matching create request even if the first response never reached the browser.
- **Reads** scope dashboards, search and lists to authorized projects. The client invalidates affected queries after mutations. Cached records can cover transient network failures. Authorization failures must clear access to private data.

## Initialize development indexes

The domain models disable automatic indexing. After `pnpm build`, run this PowerShell block from the repository root for a fresh local database. It uses the same schema declarations as the API and checks the development database name before creating indexes.

```powershell
Push-Location apps/api
@'
import mongoose from "mongoose"
import { authConfig, env } from "./dist/config/env.js"
import { context } from "./dist/modules/context.js"
import { limitModel } from "./dist/modules/auth/limit.js"
if (env.NODE_ENV !== "development") throw Error("Development only")
try {
  await mongoose.connect(env.MONGODB_URI)
  const db = mongoose.connection
  if (db.name !== "issueflow_dev") throw Error("Expected issueflow_dev")
  const models = [...Object.values(context(authConfig)), limitModel(db)]
  for (const model of models) {
    if (typeof model === "function" && model.createIndexes) {
      await model.createIndexes()
      console.log(model.collection.name)
    }
  }
} finally {
  await mongoose.disconnect()
}
'@ | node --input-type=module
Pop-Location
```

Expect collection names including `projects`, `issues`, `receipts` and `github_sync_operations`. On an existing database, inspect records for duplicates, verify a backup and compare installed indexes with the declarations in [domain models](../../apps/api/src/modules/models.ts), [GitHub models](../../apps/api/src/modules/github/models.ts) and [context](../../apps/api/src/modules/context.ts). Review any conflicts before applying missing indexes. Avoid destructive index synchronization.
