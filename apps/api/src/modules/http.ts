import { z } from "zod";
import type { Request } from "express";
import type { ErrorCode } from "@issueflow/shared";
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}
export function parse<T extends z.ZodType>(
  schema: T,
  value: unknown,
): z.output<T> {
  const parsed = schema.safeParse(value);
  if (!parsed.success)
    throw new HttpError(400, "VALIDATION_ERROR", "Invalid request fields.");
  return parsed.data;
}
export const expectedVersion = (req: Request) =>
  Number(
    parse(z.string().regex(/^"[1-9]\d*"$/), req.get("If-Match")).slice(1, -1),
  );
export const requestKey = (req: Request) =>
  parse(
    z
      .string()
      .min(8)
      .max(128)
      .regex(/^[\w-]+$/)
      .optional(),
    req.get("Idempotency-Key"),
  );
export function checkVersion(actual: number, expected: number) {
  if (actual !== expected)
    throw new HttpError(
      409,
      "VERSION_CONFLICT",
      "This record changed. Reload and try again.",
    );
}
export function meta(page: number, pageSize: number, total: number) {
  return { page, pageSize, total, totalPages: Math.ceil(total / pageSize) };
}
export const unavailable = () =>
  new HttpError(404, "NOT_FOUND", "Resource unavailable.");
