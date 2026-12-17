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
export const errorCode = z.enum([
  "INTEGRATION_UNAVAILABLE",
  "EMAIL_EXISTS",
  "RATE_LIMITED",
  "UNAUTHENTICATED",
  "DB_UNAVAILABLE",
  "FORBIDDEN",
  "NOT_FOUND",
  "VALIDATION_ERROR",
  "INTERNAL_ERROR",
  "PAYLOAD_TOO_LARGE",
  "UNSUPPORTED_MEDIA_TYPE",
  "VERSION_CONFLICT",
  "INVALID_ASSIGNEE",
  "ACCOUNT_NOT_FOUND",
  "PROJECT_KEY_EXISTS",
  "PROJECT_NAME_EXISTS",
  "MEMBER_EXISTS",
  "IDEMPOTENCY_CONFLICT",
]);
export type ErrorCode = z.infer<typeof errorCode>;
export const apiError = z.strictObject({
  error: z.strictObject({
    code: errorCode,
    message: z.string(),
    requestId: z.string().min(1),
    fields: z.record(z.string(), z.array(z.string())).optional(),
  }),
});
export * from "./schemas/auth.js";
export * from "./schemas/domain.js";
