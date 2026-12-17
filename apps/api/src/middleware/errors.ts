import type { Response } from "express";
import type { ErrorCode } from "@issueflow/shared";

export function fail(
  res: Response,
  status: number,
  code: ErrorCode,
  message: string,
  fields?: Record<string, string[]>,
) {
  res.status(status).json({
    error: { code, message, fields, requestId: res.get("X-Request-ID") },
  });
}
