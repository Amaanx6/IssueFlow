import { z } from "zod";
export const health = z.strictObject({
  data: z.strictObject({
    status: z.literal("ok"),
    database: z.enum([
      "connected",
      "disconnected",
      "connecting",
      "disconnecting",
    ]),
  }),
});
export const ready = z.strictObject({
  data: z.strictObject({ status: z.literal("ready") }),
});
export type DatabaseState = z.infer<typeof health>["data"]["database"];
export type ErrorCode =
  | "DB_UNAVAILABLE"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "INTERNAL_ERROR"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE";
