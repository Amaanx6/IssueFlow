# Projects and membership

All routes require a session and existing mutation protections. GET /projects accepts page, pageSize and state (active by default). Owner trash and participant archived lists are explicit. GET /projects/{projectId} returns projectDetail.

POST /projects accepts name, key and optional description, returns 201 projectDetail. Optional Idempotency-Key (8–128 word characters or hyphens) binds actor, operation and payload. PATCH accepts version and at least one of name or description.

POST /projects/{projectId}/members accepts normalized email and project version, returns 201 person with member role. The owner lookup is limited to 20 attempts per 15 minutes. Unknown accounts return ACCOUNT_NOT_FOUND only to the owner.

DELETE /projects/{projectId}/members/{userId} uses quoted If-Match project version. Owner removes another member, or a member leaves. Returns affectedCount and version. The transaction supports 100 assigned issues including deleted issues. Larger batches return 409 without any changes. Unassign first. Ownership cannot leave.

POST transfer accepts userId, version and exact key. The target must be a member. Owner/key conflicts roll back. POST archive and restore accept version. DELETE project accepts quoted If-Match and JSON key, requires archived state and returns 204. Restore moves trash to archived, then archived to active.

Outsiders receive generic 404. Member owner-only attempts return 403. Stale versions and inactive writes return 409. Invalid inputs return 400. No user email is returned in roster views.

Replica-set integration coverage verifies two owners, shared membership, outsider isolation, duplicate keys, concurrent membership, transfer collision, ownership change, departure rollback at 101 assignments and success at 100, archive and recovery. GitHub disconnect enforcement is integrated with connection persistence in the integration checkpoint.
