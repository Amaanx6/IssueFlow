# Screen and operation coverage

Paths below follow /api. Only existing rows are registered. P0 and P1 rows after 2.5 are planned. P2 rows are optional for a reduced assessment release and planned for the full product. No deferrals approved. Tests reference PRD section 11 or describe planned assertions. Phase numbers identify backend ownership.

All protected calls require a session (401). Scoped reads and writes require current membership. Return generic 404 to outsiders, 403 to members attempting owner actions. Validate before writing (400), reject stale versions (409), and offer Retry on outage (503). Return data with page, pageSize, total and totalPages in meta for paged reads. Versions travel in edit and action bodies or quoted If-Match for DELETE.

| Screen or action | Phase / priority | Query or mutation | Access and success | Failure and check |
|---|---|---|---|---|
| Connectivity | Existing 1 P0 | GET /health, /ready | Public state and ping | T01 outage and recovery |
| Landing, product links, preview drawer, status and tabs | Existing 2.5 P0 | Local demo only, GET /auth/me for CTA | Public, account opens dashboard | Guest 401, Retry for outage, responsive browser suite |
| Register, login, resume private link | Existing 2 P0 | POST /auth/register, /auth/login | Guest, account and cookie | T02 duplicate 409, generic 401, 429 |
| Welcome, account menu, protected refresh | Existing 2 P0 | GET /auth/me, POST /auth/logout | Own account, clear sessions 204 | T03 replay, T22 refresh, retry failed logout |
| Unknown routes, Back, copy link, cancel draft | Existing shell / planned 4.3 P0 | Local navigation, no write | Browser history and immutable links | T14 distinguish API 404 and HTML |
| Projects directory and recent selector | 3.2 P0 | GET /projects?state=active | Participant page with roles, counts and versions | T04 two projects, empty picker |
| New project and edit settings | 3.2 P0 | POST /projects, PATCH /projects/{projectId} | Signed-in creator 201, owner edits 200 | Key collision 409, immutable key, T05 |
| Members and assignee picker | 3.2 P0 | GET /projects/{projectId}, POST /projects/{projectId}/members | Participants see roster, owner adds exact email 201 | Owner-only unknown 404, duplicate 409, T04–05 |
| Remove or leave | 3.2 P1 | GET /projects/{projectId}/issues?assignee={userId} for total (3.3), DELETE /projects/{projectId}/members/{userId} | Owner removes or member leaves, affected count and version | T16 race, owner removal denied |
| Transfer | 3.2 P2 | POST /projects/{projectId}/transfer | Owner confirms key, new roles | T17 collision and disconnect prerequisite |
| Archive or recover | 3.2 P1 | GET /projects?state=archived, POST /projects/{projectId}/archive or /restore | Participants read, owner transitions, updated project | T18 read-only and disconnect |
| Project trash | 3.2 P2 | DELETE /projects/{projectId}, GET /projects?state=trashed, POST /projects/{projectId}/restore | Owner confirms archived key, 204, recover to archived | T18 reject wrong order |
| List, search, page, filters | 3.3 P0 | GET /projects/{projectId}/issues | Participant issue summaries, q/status/priority/assignee/due/labelId/sort/page/pageSize | T10 literal search, combined totals and empty pages |
| My issues and drill-down | 3.3 P0 | GET /issues?assignee=me&status=open or /issues with projectId and shared filters | Viewer across accessible projects | T10, T21 revoke and clear cache |
| New issue | 3.3 P0 | POST /projects/{projectId}/issues | Participant, numbered detail 201 | T06–09 invalid assignee, rollback and retry |
| Drawer, direct link, assign, edit, resolve, reopen | 3.3 P0 | GET, PATCH /issues/{issueId} | Participant detail, permissions, version | T04, T07–09 stale draft and unchanged patch |
| History and delete | 3.3 P0 | GET /issues/{issueId}/activity, DELETE /issues/{issueId} | Participants see events, owner deletes 204 | T05, T09–10 hidden history |
| Issue trash | 3.3 P1 | GET /projects/{projectId}/issues?deleted=true, POST /issues/{issueId}/restore | Owner page and restored detail | T20 departed assignee |
| Labels | 3.3 P1 | GET, POST /projects/{projectId}/labels, DELETE /projects/{projectId}/labels/{labelId}, PATCH issue labelIds | Participants list and attach, owner creates or retires | Foreign and retired IDs rejected |
| Discussion | 3.4 P1 | GET, POST /issues/{issueId}/comments, PATCH, DELETE /issues/{issueId}/comments/{commentId} | Participants read and post, current author edits or removes | T19 tombstone, preserve failed draft |
| Activity tab | 3.4 P1 | GET /projects/{projectId}/activity | Participant event page | T21 hidden issues, duplicate events |
| Bell, inbox, open and dismiss | 3.4 P1 | GET /notifications?unread=true, PATCH /notifications/{notificationId}, POST /notifications/read-all | Recipient page and unread total, idempotent acknowledgement | T19, T21 dedupe and access loss |
| Overview and /overview alias | 3.5 P1 | GET /dashboard | Viewer counts, priority groups, five attention, upcoming and recent projects each, eight events, UTC asOf | T12, T21 reconcile drill-down, empty states and partial retry |
| Project progress | 3.5 P1 | GET /projects/{projectId}/stats | Participant totals and priority groups | Null ratio at zero, T12 |
| Global search | 3.5 P1 | GET /search?q= | Viewer, up to ten projects and ten issues | Blank empty, T21 |
| Board lanes, menu, keyboard and drag | 3.5 P1 | GET project issues per status, PATCH /issues/{issueId} (3.3) | Participant independent pages and updated detail | T11 rollback, T13 focus and touch |
| GitHub consent and picker | 3.6 P2 | POST /github/connect, GET /github/callback, GET /github/repositories | Owner, verified state and paged authorized repos | T15 revoked grant or bad state |
| Integration settings | 3.6 P2 | GET, POST, PATCH, DELETE /projects/{projectId}/github | Verified owner, visibility, preferences, reconnect and disconnect | T15 private consent and stale generation |
| Issue sync badge, PRs, history and retry | 3.6 P2 | GET /issues/{issueId}/github, POST /issues/{issueId}/github/retry | Eligible viewer sees status and links, owner retry 202 | T15, T23 conflict and ambiguous timeout |
| External events | 3.6 P2 | POST /github/webhook | Signed verified delivery, durable 2xx | T15, T23 duplicate, forged signature, merge without closure |
