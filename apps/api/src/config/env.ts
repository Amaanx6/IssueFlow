import mongoose from "mongoose";
import { z } from "zod";
import { existsSync } from "node:fs";
const file = new URL("../../.env", import.meta.url);
if (
  process.env.NODE_ENV !== "production" &&
  process.env.VERCEL !== "1" &&
  existsSync(file)
)
  process.loadEnvFile(file);
const result = z
  .object({
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),
    JWT_SECRET: z.string().min(64),
    VERCEL: z.string().optional(),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    WEB_ORIGIN: z
      .url({ protocol: /^https?$/ })
      .refine((v) => new URL(v).origin === v)
      .default("http://localhost:5173"),
    MONGODB_URI: z.string().default(""),
  })
  .safeParse({
    ...process.env,
    NODE_ENV: process.env.VERCEL === "1" ? "production" : process.env.NODE_ENV,
  });
if (!result.success) throw Error("Invalid API configuration");
export const env = result.data;
if (
  env.NODE_ENV === "production" &&
  (!env.WEB_ORIGIN.startsWith("https://") ||
    !/^mongodb(\+srv)?:\/\/[^/\s]+/.test(env.MONGODB_URI) ||
    !/\/issueflow(?:\?|$)/.test(env.MONGODB_URI.split("?")[0] ?? ""))
)
  throw Error("Production requires HTTPS origin and MongoDB URI");

export const authConfig = {
  secret: env.JWT_SECRET,
  secure: env.NODE_ENV === "production",
  vercel: env.VERCEL === "1",
  connection: mongoose.connection,
};
