# Issue operations

GET /projects/{projectId}/issues and GET /issues share AND filters, literal case-insensitive q or exact display key, status (including open), priority, assignee (me, unassigned or ID), due=overdue, sort (updated, priority, due), page and pageSize. Cross-project reads accept projectId. Project reads accept labelId and owner-only deleted=true. Ties use descending immutable ID. Due sorts put undated records last. Counts use the same match as the rows.

POST project issues accepts strict issueInput and optional Idempotency-Key. A transaction allocates the counter, validates current roster and labels, creates the issue, history and assignment notification. Returns 201 issueDetail. PATCH /issues/{issueId} accepts version and editable fields. Unchanged requests return the current detail. Stale edits return 409. Status resolution notifies reporter and assignee excluding the actor.

DELETE /issues/{issueId} requires owner and quoted If-Match. POST /issues/{issueId}/restore requires owner and body version. Soft deletion retains number and status. Restore clears ineligible assignment. Updates and roster changes coordinate through a project write guard.

GET and POST /projects/{projectId}/labels list and create. Owner creation accepts name, color and project version. DELETE /projects/{projectId}/labels/{labelId} retires the label with quoted If-Match project version. Retired labels remain on existing issues but cannot be attached.

Integration checks exercise concurrent numbering and editing, unchanged edits, invalid assignment, deletion and restore, departed access, literal punctuation, tied pagination, exact totals, duplicate retry and activity rollback.
