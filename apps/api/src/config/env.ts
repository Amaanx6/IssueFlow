import mongoose from "mongoose";
import { z } from "zod";
import { existsSync } from "node:fs";
import {
  githubProvider,
  type GitHubConfig,
} from "../modules/github/provider.js";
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
    GITHUB_APP_ID: z.string().optional(),
    GITHUB_CLIENT_ID: z.string().optional(),
    GITHUB_CLIENT_SECRET: z.string().optional(),
    GITHUB_PRIVATE_KEY: z.string().optional(),
    GITHUB_CALLBACK_URL: z.string().optional(),
    GITHUB_WEBHOOK_SECRET: z.string().optional(),
    GITHUB_WORKER_SECRET: z.string().optional(),
    GITHUB_ENCRYPTION_KEY: z.string().optional(),
  })
  .safeParse({
    ...process.env,
    NODE_ENV: process.env.VERCEL === "1" ? "production" : process.env.NODE_ENV,
  });
if (!result.success)
  throw Error(`Invalid API configuration: ${result.error.issues.map((issue) => issue.path.join(".")).join(", ")}`);
export const env = result.data;
if (
  env.NODE_ENV === "production" &&
  (!env.WEB_ORIGIN.startsWith("https://") ||
    !/^mongodb(\+srv)?:\/\/[^/\s]+/.test(env.MONGODB_URI) ||
    !/\/issueflow(?:\?|$)/.test(env.MONGODB_URI.split("?")[0] ?? ""))
)
  throw Error("Production requires HTTPS origin and MongoDB URI");

export const githubConfig: GitHubConfig | undefined =
  env.GITHUB_APP_ID &&
  env.GITHUB_CLIENT_ID &&
  env.GITHUB_CLIENT_SECRET &&
  env.GITHUB_PRIVATE_KEY &&
  env.GITHUB_CALLBACK_URL &&
  env.GITHUB_WEBHOOK_SECRET &&
  env.GITHUB_WORKER_SECRET &&
  env.GITHUB_ENCRYPTION_KEY
    ? {
        provider: githubProvider({
          appId: env.GITHUB_APP_ID,
          clientId: env.GITHUB_CLIENT_ID,
          clientSecret: env.GITHUB_CLIENT_SECRET,
          privateKey: env.GITHUB_PRIVATE_KEY.replace(/\\n/g, "\n"),
          callbackUrl: env.GITHUB_CALLBACK_URL,
        }),
        webhookSecret: env.GITHUB_WEBHOOK_SECRET,
        workerSecret: env.GITHUB_WORKER_SECRET,
        encryptionKey: env.GITHUB_ENCRYPTION_KEY,
      }
    : undefined;

export const authConfig = {
  secret: env.JWT_SECRET,
  secure: env.NODE_ENV === "production",
  vercel: env.VERCEL === "1",
  connection: mongoose.connection,
  github: githubConfig,
};
