import { projectDetail, projectSummary } from "@issueflow/shared";
import type { ClientSession } from "mongoose";
import type { Context, Project } from "../context.js";
export async function projectViews(
  ctx: Context,
  projects: Project[],
  actor: string,
  detail = false,
  session?: ClientSession,
) {
  const ids = projects.flatMap((p) => [p.ownerId, ...p.memberIds]);
  const users = await ctx.users
    .find({ _id: { $in: ids } })
    .select("name")
    .session(session ?? null);
  const people = new Map(
    users.map((u) => [String(u._id), { id: String(u._id), name: u.name }]),
  );
  return projects.map((p) => {
    const owner = people.get(String(p.ownerId))!;
    const base = {
      id: String(p._id),
      key: p.key,
      name: p.name,
      owner,
      viewerRole: String(p.ownerId) === actor ? "owner" : "member",
      memberCount: p.memberIds.length + 1,
      version: p.version,
      state: p.state,
      updatedAt: p.updatedAt.toISOString(),
    };
    return detail
      ? projectDetail.parse({
          ...base,
          description: p.description,
          members: [
            { ...owner, role: "owner" },
            ...p.memberIds.map((id) => ({
              ...people.get(String(id)),
              role: "member",
            })),
          ],
        })
      : projectSummary.parse(base);
  });
}
