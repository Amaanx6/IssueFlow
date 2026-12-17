import { z } from "zod";

export const objectId = z.string().regex(/^[a-f\d]{24}$/i);
export const calendarDate = z.iso.date().nullable();
export const projectState = z.enum(["active", "archived", "trashed"]);
export const role = z.enum(["owner", "member"]);
export const issueStatus = z.enum(["todo", "in_progress", "done"]);
export const priority = z.enum(["low", "medium", "high", "urgent"]);
export const labelColor = z.enum(["lime", "blue", "amber", "violet"]);
export const version = z.int().positive();
export const projectKey = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z][A-Z0-9]{1,7}$/);
const queryNumber = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(version);
export const pagination = z.strictObject({
  page: queryNumber.default(1),
  pageSize: queryNumber.pipe(z.number().max(50)).default(20),
});
const filters = pagination.extend({
  q: z.string().trim().max(80).optional(),
  status: issueStatus.or(z.literal("open")).optional(),
  priority: priority.optional(),
  assignee: z.union([objectId, z.enum(["me", "unassigned"])]).optional(),
  due: z.literal("overdue").optional(),
  sort: z.enum(["updated", "priority", "due"]).default("updated"),
});
export const issueQuery = filters.extend({ projectId: objectId.optional() });
export const projectIssueQuery = filters.extend({
  labelId: objectId.optional(),
  deleted: z.literal("true").optional(),
});
export const projectInput = z.strictObject({
  name: z.string().trim().min(2).max(80),
  key: projectKey,
  description: z.string().max(1000).optional(),
});
export const issueInput = z.strictObject({
  title: z.string().trim().min(3).max(160),
  description: z.string().max(5000).optional(),
  priority: priority.optional(),
  status: issueStatus.optional(),
  assigneeId: objectId.nullable().optional(),
  dueDate: calendarDate.optional(),
  labelIds: z.array(objectId).optional(),
});
export const issuePatch = issueInput
  .partial()
  .extend({ version })
  .refine((value) => Object.keys(value).some((key) => key !== "version"));
export const commentInput = z.strictObject({
  body: z.string().trim().min(1).max(2000),
});

const time = z.iso.datetime();
const count = z.int().nonnegative();
export const pageMeta = z.strictObject({
  page: version,
  pageSize: version.max(50),
  total: count,
  totalPages: count,
});
export const paged = <T extends z.ZodType>(item: T) =>
  z.strictObject({ data: z.array(item), meta: pageMeta });
export const person = z.strictObject({ id: objectId, name: z.string() });
export const member = person.extend({ role });
const projectRef = z.strictObject({
  id: objectId,
  key: projectKey,
  name: z.string(),
});
export const projectSummary = projectRef.extend({
  owner: person,
  viewerRole: role,
  memberCount: version,
  version,
  state: projectState,
  updatedAt: time,
});
export const projectDetail = projectSummary.extend({
  description: z.string(),
  members: z.array(member).min(1),
});
export const label = z.strictObject({
  id: objectId,
  name: z.string(),
  color: labelColor,
});
export const issueSummary = z.strictObject({
  id: objectId,
  key: z.string().regex(/^[A-Z][A-Z0-9]{1,7}-[1-9]\d*$/),
  project: projectRef,
  title: z.string(),
  status: issueStatus,
  priority,
  assignee: person.nullable(),
  labels: z.array(label),
  dueDate: calendarDate,
  version,
  updatedAt: time,
});
export const issueDetail = issueSummary.extend({
  description: z.string(),
  reporter: person,
  createdAt: time,
  permissions: z.strictObject({ canEdit: z.boolean(), canDelete: z.boolean() }),
});
const changeValue = z.string().nullable().optional();
export const activity = z.strictObject({
  id: objectId,
  issueId: objectId.nullable(),
  issueKey: z.string().nullable(),
  actor: person,
  action: z.string(),
  changes: z.array(
    z.strictObject({ field: z.string(), old: changeValue, new: changeValue }),
  ),
  createdAt: time,
});
export const dashboard = z.strictObject({
  unreadCount: count.default(0),
  counts: z.strictObject({
    open: count,
    inProgress: count,
    done: count,
    overdue: count,
  }),
  attention: z.array(issueSummary).max(5),
  recentActivity: z.array(activity).max(8),
  upcoming: z.array(issueSummary).max(5),
  recentProjects: z
    .array(projectSummary.extend({ done: count, total: count }))
    .max(5),
  priorityCounts: z.record(priority, count),
  asOf: time,
});
export type Person = z.infer<typeof person>;
export type ProjectSummary = z.infer<typeof projectSummary>;
export type ProjectDetail = z.infer<typeof projectDetail>;
export type IssueSummary = z.infer<typeof issueSummary>;
export type IssueDetail = z.infer<typeof issueDetail>;
export type Activity = z.infer<typeof activity>;
export type Dashboard = z.infer<typeof dashboard>;
export type Page<T> = { data: T[]; meta: z.infer<typeof pageMeta> };
