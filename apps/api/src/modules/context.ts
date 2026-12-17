import { Schema, type ClientSession } from "mongoose";
import { domainModels } from "./models.js";
import { userModel } from "./auth/user.js";
import type { AuthConfig } from "./auth/routes.js";
import { createHash } from "node:crypto";
import { HttpError } from "./http.js";
import { githubModels } from "./github/models.js";
const schema = new Schema(
  { actor: String, key: String, digest: String, response: Schema.Types.Mixed },
  { autoIndex: false, autoCreate: false, bufferCommands: false },
);
schema.index({ actor: 1, key: 1 }, { unique: true });
export function context(config: AuthConfig) {
  const models = domainModels(config.connection, config.prefix);
  const receipts = config.connection.model(
    (config.prefix ?? "") + "Receipt",
    schema,
    (config.prefix ?? "") + "receipts",
  );
  return {
    ...githubModels(config.connection,config.prefix),
    ...models,
    users: userModel(config.connection, config.prefix),
    receipts,
    connection: config.connection,
  };
}
export type Context = ReturnType<typeof context>;
export type Project = InstanceType<Context["projects"]>;
export type Issue = InstanceType<Context["issues"]>;
export async function idempotent<T>(
  ctx: Context,
  actor: string,
  key: string | undefined,
  scope: string,
  input: unknown,
  session: ClientSession,
  work: () => Promise<T>,
): Promise<T> {
  if (!key) return work();
  const digest = createHash("sha256")
    .update(JSON.stringify({ scope, input }))
    .digest("hex");
  const old = await ctx.receipts.findOne({ actor, key }).session(session);
  if (old) {
    if (old.digest !== digest)
      throw new HttpError(
        409,
        "IDEMPOTENCY_CONFLICT",
        "This key was used for another request.",
      );
    return old.response as T;
  }
  const response = await work();
  await new ctx.receipts({ actor, key, digest, response }).save({ session });
  return response;
}
