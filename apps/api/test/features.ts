import { randomBytes } from "node:crypto";
import { beforeAll } from "vitest";
import request from "supertest";
import { testReplica } from "./replica.js";
import { createApp } from "../src/app.js";
import { context } from "../src/modules/context.js";
import { limitModel } from "../src/modules/auth/limit.js";
export function featureTest() {
  const { prefix, connection } = testReplica([
    "users",
    "auth_windows",
    "projects",
    "issues",
    "activities",
    "comments",
    "labels",
    "notifications",
    "receipts",
  ]);
  const config = {
    prefix,
    connection,
    secret: randomBytes(64).toString("hex"),
    secure: false,
    vercel: false,
  };
  const app = createApp(
    "http://localhost:5173",
    { state: () => "connected", ping: async () => connection.readyState === 1 },
    false,
    config,
  );
  const ctx = context(config);
  const cookies: string[] = [];
  const actors: string[] = [];
  beforeAll(async () => {
    await Promise.all([
      ...Object.values(ctx)
        .filter((v) => v && typeof v === "function" && "createIndexes" in v)
        .map((v) => (v as typeof ctx.projects).createIndexes()),
      limitModel(connection, prefix).createIndexes(),
    ]);
    for (let i = 0; i < 4; i++) {
      const res = await request(app)
        .post("/api/auth/register")
        .set({ Origin: "http://localhost:5173", "X-IssueFlow-Request": "1" })
        .send({
          name: "User " + i,
          email: "user" + i + "@example.org",
          password: randomBytes(20).toString("hex"),
        });
      if (res.status !== 201) throw Error("Test account setup failed");
      cookies.push(res.headers["set-cookie"]![0]!.split(";")[0]!);
      actors.push(res.body.data.id);
    }
  });
  const call = (
    actor: number,
    method: "get" | "post" | "patch" | "delete",
    path: string,
  ) =>
    request(app)[method]("/api" + path)
      .set({
        Cookie: cookies[actor]!,
        Origin: "http://localhost:5173",
        "X-IssueFlow-Request": "1",
      });
  return { ctx, call, actors, app };
}
