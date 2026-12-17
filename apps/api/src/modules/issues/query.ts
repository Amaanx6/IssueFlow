import { Types, type PipelineStage } from "mongoose";
import { issueQuery, projectIssueQuery } from "@issueflow/shared";
import type { Context } from "../context.js";
import { parse, meta } from "../http.js";
import { access, membership } from "../projects/access.js";
import { issueViews } from "./view.js";
export const literal = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export async function listIssues(
  ctx: Context,
  actor: string,
  query: unknown,
  projectId?: string,
) {
  const q = projectId
    ? parse(projectIssueQuery, query)
    : parse(issueQuery, query);
  const deleted = "deleted" in q && q.deleted === "true";
  const requested = projectId ?? ("projectId" in q ? q.projectId : undefined);
  const projects = requested
    ? [await access(ctx, requested, actor, { owner: deleted })]
    : await ctx.projects.find({ ...membership(actor), state: "active" });
  const allowed = projects.filter((p) => p.state !== "trashed");
  const match: Record<string, unknown> = {
    projectId: { $in: allowed.map((p) => p._id) },
    deletedAt: deleted ? { $ne: null } : null,
  };
  if (q.status)
    match.status =
      q.status === "open" ? { $in: ["todo", "in_progress"] } : q.status;
  if (q.priority) match.priority = q.priority;
  if (q.assignee)
    match.assigneeId =
      q.assignee === "unassigned"
        ? null
        : new Types.ObjectId(q.assignee === "me" ? actor : q.assignee);
  if (q.due)
    match.dueDate = { $ne: null, $lt: new Date().toISOString().slice(0, 10) };
  if (q.due && !q.status) match.status = { $in: ["todo", "in_progress"] };
  if (q.due && q.status === "done") match.status = { $in: [] };
  if ("labelId" in q && q.labelId)
    match.labelIds = new Types.ObjectId(q.labelId);
  if (q.q) {
    const alternatives: Record<string, unknown>[] = [
      { title: { $regex: literal(q.q), $options: "i" } },
    ];
    const key = /^([A-Z][A-Z0-9]{1,7})-([1-9]\d*)$/i.exec(q.q);
    if (key)
      alternatives.push({
        projectId: {
          $in: allowed
            .filter((p) => p.key === key[1]!.toUpperCase())
            .map((p) => p._id),
        },
        issueNumber: Number(key[2]),
      });
    match.$or = alternatives;
  }
  const sort: Record<string, 1 | -1> =
    q.sort === "priority"
      ? { rank: -1, _id: -1 }
      : q.sort === "due"
        ? { undated: 1, dueDate: 1, _id: -1 }
        : { updatedAt: -1, _id: -1 };
  const stages: PipelineStage[] = [
    { $match: match },
    {
      $addFields: {
        rank: {
          $indexOfArray: [["low", "medium", "high", "urgent"], "$priority"],
        },
        undated: { $cond: [{ $eq: ["$dueDate", null] }, 1, 0] },
      },
    },
    { $sort: sort },
    { $skip: (q.page - 1) * q.pageSize },
    { $limit: q.pageSize },
  ];
  const [rows, total] = await Promise.all([
    ctx.issues.aggregate(stages),
    ctx.issues.countDocuments(match),
  ]);
  return {
    data: await issueViews(
      ctx,
      rows.map((row) => ctx.issues.hydrate(row)),
      actor,
    ),
    meta: meta(q.page, q.pageSize, total),
  };
}
