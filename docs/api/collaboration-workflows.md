# Discussions and notifications

GET /issues/{issueId}/comments returns a paged author-attributed list. POST accepts body and optional Idempotency-Key, returns 201 comment. PATCH /issues/{issueId}/comments/{commentId} accepts body and version. DELETE requires quoted If-Match comment version. Only the original author with current project access can edit or delete. Deletion returns 204 and leaves a body-free tombstone. Edited timestamps are explicit.

GET /issues/{issueId}/activity and /projects/{projectId}/activity return paged events with original actors, newest first. Inactive project and deleted issue events are hidden.

GET /notifications accepts page, pageSize and unread=true. Returns recipient-scoped rows, meta and unreadTotal. PATCH /notifications/{notificationId} with {} marks a visible entry read. POST /notifications/read-all with {} returns 204. Read operations are idempotent. Removed membership, inactive projects and deleted issues suppress notifications.

Membership additions, assignments, comments and resolution create durable notifications in the same transaction as the change. Actor recipients are excluded and recipient/event/type is unique. Internal comments never leave IssueFlow.
