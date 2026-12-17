import { activity } from "@issueflow/shared";
import type { Context } from "../context.js";
import { membership } from "../projects/access.js";
import { Types, type PipelineStage } from "mongoose";
export async function visibleEvents(
  ctx: Context,
  actor: string,
  projectId?: Types.ObjectId,
  issueId?: Types.ObjectId,
) {
  const projects = await ctx.projects.find({
    ...membership(actor),
    state: "active",
    ...(projectId ? { _id: projectId } : {}),
  });
  return {
    $match: {
      projectId: { $in: projects.map((p) => p._id) },
      ...(issueId ? { issueId } : {}),
    },
  };
}
export function visibleParents(ctx: Context): PipelineStage[] {
  return [
    {
      $lookup: {
        from: ctx.issues.collection.name,
        localField: "issueId",
        foreignField: "_id",
        as: "parent",
      },
    },
    {
      $match: {
        $or: [
          { issueId: null },
          { "parent.deletedAt": null, "parent.0": { $exists: true } },
        ],
      },
    },
  ];
}
export async function eventViews(
  ctx: Context,
  records: InstanceType<Context["activities"]>[],
) {
  const users = await ctx.users
    .find({ _id: { $in: records.map((r) => r.actorId) } })
    .select("name");
  const issues = await ctx.issues.find({
    _id: { $in: records.map((r) => r.issueId).filter(Boolean) },
  });
  const projects = await ctx.projects.find({
    _id: { $in: records.map((r) => r.projectId) },
  });
  return records.map((r) => {
    const actor = users.find((u) => u._id.equals(r.actorId)),
      issue = issues.find((i) => i._id.equals(r.issueId!)),
      project = projects.find((p) => p._id.equals(r.projectId));
    return activity.parse({
      id: String(r._id),
      issueId: r.issueId ? String(r.issueId) : null,
      issueKey: issue && project ? project.key + "-" + issue.issueNumber : null,
      actor: {
        id: String(r.actorId),
        name: actor?.name ?? "Former participant",
      },
      action: r.action,
      changes: r.changes.map((c) => ({
        field: c.field,
        ...(c.old !== undefined ? { old: c.old } : {}),
        ...(c.new !== undefined ? { new: c.new } : {}),
      })),
      createdAt: r.createdAt.toISOString(),
    });
  });
}
export const commentView = (
  c: InstanceType<Context["comments"]>,
  name: string,
) => ({
  id: String(c._id),
  issueId: String(c.issueId),
  author: { id: String(c.authorId), name },
  body: c.body ?? null,
  version: c.version,
  editedAt: c.editedAt?.toISOString() ?? null,
  deletedAt: c.deletedAt?.toISOString() ?? null,
  createdAt: c.createdAt.toISOString(),
});
