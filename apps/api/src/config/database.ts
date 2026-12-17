import mongoose from "mongoose";
import type { Database } from "../app.js";

const connection = mongoose.connection;
const states = [
  "disconnected",
  "connected",
  "connecting",
  "disconnecting",
] as const;
export const database: Database = {
  state: () => states.at(connection.readyState) ?? "disconnected",
  async ping() {
    if (connection.readyState !== 1 || !connection.db) return false;
    return (
      (await connection.db.command({ ping: 1 }, { timeoutMS: 2500 })).ok === 1
    );
  },
};
let pending: Promise<typeof mongoose> | undefined;
export function ensureConnection(uri: string) {
  if (connection.readyState === 1) return Promise.resolve(mongoose);
  pending ??= mongoose
    .connect(uri, {
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 2500,
      heartbeatFrequencyMS: 2000,
    })
    .finally(() => {
      pending = undefined;
    });
  return pending;
}
let closing = false;
let retry: NodeJS.Timeout | undefined;
export async function connect(uri: string, delay = 1000) {
  if (!uri) {
    console.warn("MongoDB URI missing. Readiness disabled.");
    return;
  }
  try {
    await ensureConnection(uri);
  } catch {
    if (closing) return;
    console.warn("MongoDB unavailable. Retrying connection.");
    retry = setTimeout(
      () => void connect(uri, Math.min(delay * 2, 30000)),
      delay,
    );
  }
}
// After initial connection the driver monitors topology and reconnects.
connection.on("connected", () => console.info("MongoDB connected"));
connection.on("disconnected", () => console.warn("MongoDB disconnected"));
connection.on("error", () => console.warn("MongoDB connection error"));
export async function disconnect() {
  closing = true;
  clearTimeout(retry);
  await mongoose.disconnect();
}
