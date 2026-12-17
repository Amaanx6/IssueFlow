# Read APIs

GET /dashboard returns UTC asOf, open/inProgress/done/overdue counts, five open assignments ordered by due date with undated last, eight visible issue events, five assignments due today through six following UTC dates, five recently updated active projects with total/done counts, priorityCounts and unreadCount.

GET /projects/{projectId}/stats returns total, done, open, inProgress, overdue, priorityCounts and completionRatio (null for zero issues). Archived and trashed projects contribute nothing to normal summaries. GET /search?q= returns at most ten accessible active projects and ten visible issue titles, with literal text matching. A blank query returns empty arrays.

Board consumers use existing project issue queries independently per status. Each lane has its own page and total. All moves use the versioned issue PATCH. No board persistence or frontend changes.

Integration coverage reconciles UTC yesterday/today/six-day/seven-day boundaries, overlapping counts, independent lane totals, null due dates, empty accounts, outsider searches, archive/restore and revoked membership. A representative project/status query plan is inspected in the isolated replica set.
