import { Types, type ClientSession } from "mongoose";
import type { Context, Project } from "../context.js";
import { objectId } from "@issueflow/shared";
import { parse, unavailable, HttpError } from "../http.js";
import { access, participant } from "../projects/access.js";
export async function issueAccess(
  ctx: Context,
  id: unknown,
  actor: string,
  options: {
    owner?: boolean;
    write?: boolean;
    deleted?: boolean;
    session?: ClientSession;
  } = {},
) {
  const issue = await ctx.issues
    .findById(parse(objectId, id))
    .session(options.session ?? null);
  if (!issue || Boolean(issue.deletedAt) !== Boolean(options.deleted))
    throw unavailable();
  const project = await access(ctx, String(issue.projectId), actor, options);
  if (project.state === "trashed") throw unavailable();
  return { issue, project };
}
export async function guardProject(
  ctx: Context,
  project: Project,
  session: ClientSession,
) {
  await ctx.projects.updateOne(
    { _id: project._id },
    { $inc: { writeGuard: 1 } },
    { session },
  );
}
export async function validateRelations(
  ctx: Context,
  project: Project,
  input: { assigneeId?: string | null; labelIds?: string[] },
  session: ClientSession,
) {
  if (input.assigneeId && !participant(project, input.assigneeId))
    throw new HttpError(
      400,
      "INVALID_ASSIGNEE",
      "Choose a current participant.",
    );
  if (input.labelIds) {
    const ids = [...new Set(input.labelIds)];
    if (
      ids.length !== input.labelIds.length ||
      (await ctx.labels
        .countDocuments({
          _id: { $in: ids },
          projectId: project._id,
          retiredAt: null,
        })
        .session(session)) !== ids.length
    )
      throw new HttpError(
        400,
        "VALIDATION_ERROR",
        "Choose active project labels.",
      );
  }
}
export const toId = (value: string | null) =>
  value ? new Types.ObjectId(value) : null;
