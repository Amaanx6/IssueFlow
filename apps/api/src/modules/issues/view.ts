import { issueSummary, issueDetail } from "@issueflow/shared";
import type { ClientSession } from "mongoose";
import type { Context, Issue } from "../context.js";
export async function issueViews(
  ctx: Context,
  issues: Issue[],
  actor: string,
  detail = false,
  session?: ClientSession,
) {
  const projects = await ctx.projects
      .find({ _id: { $in: issues.map((i) => i.projectId) } })
      .session(session ?? null);
  const users = await ctx.users
      .find({
        _id: {
          $in: issues.flatMap((i) =>
            [i.reporterId, i.assigneeId].filter(Boolean),
          ),
        },
      })
      .select("name")
      .session(session ?? null);
  const labels = await ctx.labels
      .find({ _id: { $in: issues.flatMap((i) => i.labelIds) } })
      .session(session ?? null);
  const projectMap = new Map(projects.map((p) => [String(p._id), p])),
    people = new Map(
      users.map((u) => [String(u._id), { id: String(u._id), name: u.name }]),
    );
  return issues.map((i) => {
    const p = projectMap.get(String(i.projectId))!;
    const base = {
      id: String(i._id),
      key: p.key + "-" + i.issueNumber,
      project: { id: String(p._id), key: p.key, name: p.name },
      title: i.title,
      status: i.status,
      priority: i.priority,
      assignee: i.assigneeId
        ? (people.get(String(i.assigneeId)) ?? null)
        : null,
      labels: labels
        .filter((l) => i.labelIds.some((id) => id.equals(l._id)))
        .map((l) => ({
          id: String(l._id),
          name: l.normalizedName,
          color: l.color,
        })),
      dueDate: i.dueDate,
      version: i.version,
      updatedAt: i.updatedAt.toISOString(),
    };
    return detail
      ? issueDetail.parse({
          ...base,
          description: i.description,
          reporter: people.get(String(i.reporterId)),
          createdAt: i.createdAt.toISOString(),
          permissions: {
            canEdit: p.state === "active",
            canDelete: p.state === "active" && String(p.ownerId) === actor,
          },
        })
      : issueSummary.parse(base);
  });
}
