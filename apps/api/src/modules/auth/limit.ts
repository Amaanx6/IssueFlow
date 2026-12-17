import { Schema, type Connection } from "mongoose";
import { createHmac } from "node:crypto";

const schema = new Schema(
  {
    _id: { type: String, required: true },
    attempts: { type: Number, required: true },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  {
    bufferCommands: false,
    autoCreate: false,
    autoIndex: false,
    versionKey: false,
  },
);
export function limitModel(connection: Connection, prefix = "") {
  return connection.model(
    prefix + "AuthWindow",
    schema,
    prefix + "auth_windows",
  );
}

// Fixed UTC windows shared across function instances. TTL cleanup may lag.
export async function retryAfter(
  windows: ReturnType<typeof limitModel>,
  secret: string,
  ip: string,
  operation: string,
) {
  const duration = 15 * 60 * 1000;
  const now = Date.now();
  const end = (Math.floor(now / duration) + 1) * duration;
  const key = createHmac("sha256", secret)
    .update(JSON.stringify([operation, ip, end]))
    .digest("hex");
  const row = await windows
    .findOneAndUpdate(
      { _id: key },
      { $inc: { attempts: 1 }, $setOnInsert: { expiresAt: new Date(end) } },
      { upsert: true, returnDocument: "after" },
    )
    .orFail();
  return row.attempts > 20 ? Math.ceil((end - now) / 1000) : 0;
}
