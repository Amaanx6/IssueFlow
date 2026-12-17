import { objectId } from "@issueflow/shared";
import type { ClientSession } from "mongoose";
import type { Context, Project } from "../context.js";
import { parse, HttpError, unavailable } from "../http.js";
export const membership = (actor: string) => ({
  $or: [{ ownerId: actor }, { memberIds: actor }],
});
export function participant(project: Project, actor: string) {
  return (
    String(project.ownerId) === actor ||
    project.memberIds.some((id) => String(id) === actor)
  );
}
export async function access(
  ctx: Context,
  id: unknown,
  actor: string,
  options: { owner?: boolean; write?: boolean; session?: ClientSession } = {},
) {
  const project = await ctx.projects
    .findById(parse(objectId, id))
    .session(options.session ?? null);
  if (
    !project ||
    !participant(project, actor) ||
    (project.state === "trashed" && String(project.ownerId) !== actor)
  )
    throw unavailable();
  if (options.owner && String(project.ownerId) !== actor)
    throw new HttpError(403, "FORBIDDEN", "Owner permission required.");
  if (options.write && project.state !== "active")
    throw new HttpError(
      409,
      "VERSION_CONFLICT",
      "Restore the project before changing it.",
    );
  return project;
}
