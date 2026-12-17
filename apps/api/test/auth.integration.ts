import { randomBytes, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { beforeAll, afterAll, expect, it } from "vitest";
import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../src/app.js";
import { assertTestUri } from "./isolation.js";
import jwt from "jsonwebtoken";

const origin = "https://issueflow.example";
const prefix = "run_" + randomUUID().replaceAll("-", "") + "_";
const connection = mongoose.createConnection();
const options = {
  prefix,
  connection,
  secret: randomBytes(64).toString("hex"),
  secure: true,
  vercel: true,
};
const db = {
  state: () => "connected" as const,
  ping: async () => connection.readyState === 1,
};
const app = createApp(origin, db, false, options);
const users = connection.collection(prefix + "users");
const password = randomBytes(24).toString("hex");
const email = "account@example.org";
const post = (path: string, server = app) =>
  request(server)
    .post("/api/auth/" + path)
    .set({
      Origin: origin,
      "X-IssueFlow-Request": "1",
      "X-Forwarded-For": "192.0.2.1",
    });

beforeAll(async () => {
  const file = new URL("../.env", import.meta.url);
  if (existsSync(file)) process.loadEnvFile(file);
  const uri = process.env.MONGODB_TEST_URI;
  assertTestUri(uri, process.env.MONGODB_URI);
  try {
    await connection.openUri(uri, {
      dbName: "issueflow_test",
      serverSelectionTimeoutMS: 5000,
    });
    if (connection.name !== "issueflow_test") throw Error();
    const hello = await connection.db!.command({ hello: 1 });
    if (!hello.setName || !hello.isWritablePrimary) throw Error();
  } catch {
    throw Error("Unable to verify writable test replica set");
  }
});

afterAll(async () => {
  try {
    if (connection.readyState === 1 && connection.name === "issueflow_test") {
      for (const suffix of ["users", "auth_windows"]) {
        const name = prefix + suffix;
        if (await connection.db!.listCollections({ name }).hasNext())
          await connection.db!.dropCollection(name);
      }
    }
  } finally {
    await connection.close();
  }
});

it("persists one normalized user and issues a secure cookie", async () => {
  const res = await post("register").send({
    name: "Test Account",
    email: email.toUpperCase(),
    password,
  });
  expect(res.status).toBe(201);
  expect(Object.keys(res.body.data).sort()).toEqual(["email", "id", "name"]);
  const cookie = res.headers["set-cookie"]?.[0] ?? "";
  expect(
    ["HttpOnly", "Secure", "Path=/", "SameSite=Lax", "Max-Age=3600"].every(
      (part) => cookie.includes(part),
    ) && !cookie.includes("Domain="),
  ).toBe(true);
  const duplicate = await post("register").send({
    name: "Test Account",
    email,
    password,
  });
  expect(duplicate.status).toBe(409);
  expect(await users.countDocuments()).toBe(1);
  const saved = await users.findOne({ emailNormalized: email });
  expect(saved?.passwordHash?.startsWith("$2b$12$")).toBe(true);
  expect(saved?.sessionVersion).toBe(0);
});

it("accepts correct credentials and rejects unknown or incorrect credentials equally", async () => {
  const signed = await post("login").send({ email, password });
  expect(signed.status).toBe(200);
  expect(Boolean(signed.headers["set-cookie"])).toBe(true);
  for (const data of [
    { email, password: password + "x" },
    { email: "unknown@example.org", password },
  ]) {
    const rejected = await post("login").send(data);
    expect(rejected.status).toBe(401);
    expect(rejected.body.error.code).toBe("UNAUTHENTICATED");
  }
});

it("shares rate limits across app instances", async () => {
  const second = createApp(origin, db, false, options);
  for (let i = 0; i < 20; i++) {
    const response = await post("login", i % 2 ? app : second)
      .set("X-Forwarded-For", "192.0.2.2")
      .send({});
    expect(response.status).toBe(400);
  }
  const rejected = await post("login", second)
    .set("X-Forwarded-For", "192.0.2.2")
    .send({});
  expect(rejected.status).toBe(429);
  expect(Number(rejected.headers["retry-after"])).toBeGreaterThan(0);
});

const me = () => request(app).get("/api/auth/me");

async function registerSession(email: string) {
  const result = await post("register")
    .send({ name: "Test Account", email, password })
    .expect(201);
  const cookie = result.get("Set-Cookie")?.[0]?.split(";")[0];
  if (!cookie) throw Error("Missing session cookie");
  return { cookie, id: result.body.data.id as string };
}

it("returns only the current account for a valid session", async () => {
  const email = "current@example.org";
  const { cookie, id } = await registerSession(email);
  const res = await me()
    .set("Cookie", "other=1; " + cookie)
    .expect(200);
  expect(res.body).toEqual({ data: { id, email, name: "Test Account" } });
});

it("rejects a missing cookie", async () => {
  const res = await me().expect(401);
  expect(res.body.error.code).toBe("UNAUTHENTICATED");
});

it("rejects expired tokens and tokens without expiration", async () => {
  const { id } = await registerSession("expiry@example.org");
  for (const timing of [{ expiresIn: -1 }, {}]) {
    const token = jwt.sign({ sessionVersion: 0 }, options.secret, {
      algorithm: "HS256",
      issuer: "issueflow-api",
      audience: "issueflow-web",
      subject: id,
      ...timing,
    });
    const res = await me()
      .set("Cookie", "issueflow_session=" + token)
      .expect(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  }
});

it("revokes old sessions without revoking a later login on retry", async () => {
  const email = "logout@example.org";
  const { cookie } = await registerSession(email);
  await me().set("Cookie", cookie).expect(200);
  const logout = await post("logout").set("Cookie", cookie).expect(204);
  const cleared = logout.get("Set-Cookie")?.[0] ?? "";
  expect(cleared).toContain("issueflow_session=;");
  expect(cleared).toContain("Expires=Thu, 01 Jan 1970");
  const replay = await me().set("Cookie", cookie).expect(401);
  expect(replay.body.error.code).toBe("UNAUTHENTICATED");

  const login = await post("login").send({ email, password }).expect(200);
  const fresh = login.get("Set-Cookie")?.[0]?.split(";")[0];
  if (!fresh) throw Error("Missing login cookie");
  await post("logout").set("Cookie", cookie).expect(204);
  await post("logout").expect(204);
  await me().set("Cookie", fresh).expect(200);
});

it("rejects invalid claims, signatures and missing accounts", async () => {
  const { id } = await registerSession("claims@example.org");
  const valid = {
    issuer: "issueflow-api",
    audience: "issueflow-web",
    subject: id,
    expiresIn: 3600,
  };
  for (const overrides of [
    { issuer: "other" },
    { audience: "other" },
    { subject: "invalid" },
    { subject: new mongoose.Types.ObjectId().toString() },
    { algorithm: "HS384" as const },
    {},
  ]) {
    const key = Object.keys(overrides).length
      ? options.secret
      : randomBytes(64);
    const token = jwt.sign({ sessionVersion: 0 }, key, {
      ...valid,
      ...overrides,
    });
    const res = await me().set("Cookie", "issueflow_session=" + token);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  }
});
