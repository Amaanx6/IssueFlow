import { randomUUID } from "node:crypto";
import type { ClientSession, Types } from "mongoose";
import type { Context } from "./context.js";
export async function event(
  ctx: Context,
  session: ClientSession,
  input: {
    projectId: Types.ObjectId;
    actorId: string;
    action: string;
    issueId?: Types.ObjectId;
    issueVersion?: number;
    changes?: { field: string; old?: string | null; new?: string | null }[];
  },
  recipients: string[] = [],
) {
  const record = await new ctx.activities({
    ...input,
    actorSource: "user",
    eventKey: randomUUID(),
  }).save({ session });
  for (const recipientId of new Set(
    recipients.filter((id) => id !== input.actorId),
  )) {
    await new ctx.notifications({
      recipientId,
      projectId: input.projectId,
      issueId: input.issueId ?? null,
      sourceEventId: record._id,
      type: input.action,
    }).save({ session });
  }
  return record;
}
