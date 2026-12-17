import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { beforeAll, expect, it } from "vitest";
import request from "supertest";
import { testReplica } from "./replica.js";
import { createApp } from "../src/app.js";
import { context } from "../src/modules/context.js";
import { limitModel } from "../src/modules/auth/limit.js";
import { runGithub } from "../src/modules/github/worker.js";
import { seal } from "../src/modules/github/secrets.js";
import type {
  GitHubConfig,
  Provider,
  RemoteIssue,
} from "../src/modules/github/provider.js";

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
  "github_grants",
  "github_states",
  "github_installations",
  "github_connections",
  "github_issue_links",
  "github_sync_operations",
  "webhook_deliveries",
  "pull_requests",
]);

const webhookSecret = randomBytes(32).toString("hex");
const workerSecret = randomBytes(32).toString("hex");
const encryptionKey = randomBytes(32).toString("hex");
const remoteIssues = new Map<number, RemoteIssue>();
let nextRemoteNumber = 100;

const mockProvider: Provider = {
  discussion: async () => ({
    comments: [{id:123,body:"Thanks!",user:{login:"reviewer"},created_at:"2026-01-01T00:00:00Z"}],
    closedBy:"maintainer",closedAt:"2026-01-02T00:00:00Z",total:1,
  }),
  authorize: (state) =>
    `https://github.com/login/oauth/authorize?state=${state}`,
  exchange: async () => ({ access_token: "gho_test_token" }),
  refresh: async () => ({ access_token: "gho_refreshed_token" }),
  viewer: async () => ({ id: 5001, login: "owner-gh" }),
  installations: async () => [{id:7001,account:{login:"acme"},repository_selection:"selected"}],
  repositories: async () => [
    {
      id: 9001,
      full_name: "acme/sandbox",
      private: true,
      permissions: { push: true },
    },
  ],
  verify: async () => ({
    repository: {
      id: 9001,
      full_name: "acme/sandbox",
      private: true,
      permissions: { push: true },
    },
    accountId: "7001",
    permissions: { issues: "write", pull_requests: "read" },
  }),
  readIssue: async (_inst, _repo, num) => {
    const found = remoteIssues.get(num);
    if (!found) throw Error("Missing remote issue");
    return found;
  },
  writeIssue: async (_inst, _repo, num, input) => {
    const number = num ?? ++nextRemoteNumber;
    const now = new Date().toISOString();
    const record: RemoteIssue = {
      id: 80000 + number,
      number,
      title: String(input.title ?? ""),
      body: String(input.body ?? ""),
      state: input.state === "closed" ? "closed" : "open",
      state_reason: (input.state_reason as string | null | undefined) ?? null,
      html_url: `https://github.com/acme/sandbox/issues/${number}`,
      created_at: remoteIssues.get(number)?.created_at ?? now,
      updated_at: now,
      assignees: Array.isArray(input.assignees)
        ? (input.assignees as string[]).map((login) => ({ id: 5001, login }))
        : [],
      labels: Array.isArray(input.labels)
        ? (input.labels as string[]).map((name) => ({ name }))
        : [],
    };
    remoteIssues.set(number, record);
    return record;
  },
  findIssue: async (_inst, _repo, marker) =>
    [...remoteIssues.values()].find((r) => r.body?.includes(marker)),
  readPull: async (_inst, _repo, num) => ({
    number: num,
    title: "Fix checkout button",
    html_url: `https://github.com/acme/sandbox/pull/${num}`,
    user: { login: "dev-gh" },
    head: { ref: "fix/checkout" },
    state: "closed",
    merged_at: new Date().toISOString(),
    body: `Related to #${nextRemoteNumber}`,
  }),
};

const github: GitHubConfig = {
  provider: mockProvider,
  webhookSecret,
  workerSecret,
  encryptionKey,
};
const auth = {
  prefix,
  connection,
  secret: randomBytes(64).toString("hex"),
  secure: false,
  vercel: false,
  github,
};
const app = createApp(
  "http://localhost:5173",
  { state: () => "connected", ping: async () => connection.readyState === 1 },
  false,
  auth,
);
const ctx = context(auth);
let ownerCookie = "";
let ownerId = "";

function sign(body: string) {
  return (
    "sha256=" + createHmac("sha256", webhookSecret).update(body).digest("hex")
  );
}

beforeAll(async () => {
  await Promise.all([
    ...Object.values(ctx)
      .filter((v) => v && typeof v === "function" && "createIndexes" in v)
      .map((v) => (v as typeof ctx.projects).createIndexes()),
    limitModel(connection, prefix).createIndexes(),
  ]);
  const res = await request(app)
    .post("/api/auth/register")
    .set({ Origin: "http://localhost:5173", "X-IssueFlow-Request": "1" })
    .send({
      name: "GitHub Owner",
      email: "gh-owner@example.org",
      password: randomBytes(20).toString("hex"),
    })
    .expect(201);
  ownerCookie = res.headers["set-cookie"]![0]!.split(";")[0]!;
  ownerId = res.body.data.id;
  await new ctx.githubGrants({
    actorId: ownerId,
    githubId: "5001",
    login: "owner-gh",
    token: seal("gho_test_token", encryptionKey),
  }).save();
});

it("accepts a GitHub OAuth callback without a session cookie and rejects replay", async () => {
  const project = (await request(app).post("/api/projects")
    .set({ Cookie: ownerCookie, Origin: "http://localhost:5173", "X-IssueFlow-Request": "1" })
    .send({ name: "OAuth Callback", key: "OAUTH" }).expect(201)).body.data;
  await ctx.githubGrants.deleteOne({ actorId: ownerId });
  const start = await request(app).post("/api/github/connect")
    .set({ Cookie: ownerCookie, Origin: "http://localhost:5173", "X-IssueFlow-Request": "1" })
    .send({ projectId: project.id }).expect(200);
  const state = new URL(start.body.data.authorizationUrl).searchParams.get("state")!;
  const callback = () => request(app).get("/api/github/callback")
    .query({ code: "test-code", state, iss: "https://github.com/login/oauth" });
  const result = await callback().expect(303);
  expect(result.headers.location).toBe(`http://localhost:5173/projects/${project.id}/integrations?github=authorized`);
  const status = await request(app).get("/api/github/status").set("Cookie", ownerCookie).query({ projectId: project.id }).expect(200);
  expect(status.body.data.authorized).toBe(true);
  const connectionStatus = await request(app).get(`/api/projects/${project.id}/github`).set("Cookie", ownerCookie).expect(200);
  expect(connectionStatus.body.data.state).toBe("disconnected");
  await callback().expect(400);
  await request(app).get("/api/github/status").query({ projectId: project.id }).expect(401);
  await request(app).get("/api/github/callback").query({ state: "0".repeat(64), iss: "https://example.org" }).expect(400);
});

it("rejects invalid webhook signatures, rejects bad worker auth, and deduplicates deliveries", async () => {
  const payload = JSON.stringify({
    action: "opened",
    installation: { id: 42 },
    repository: { id: 9001 },
    issue: { id: 80101, number: 101 },
  });
  await request(app)
    .post("/api/github/webhook")
    .set({
      "Content-Type": "application/json",
      "X-Hub-Signature-256": "sha256=" + "0".repeat(64),
      "X-GitHub-Delivery": randomUUID(),
      "X-GitHub-Event": "issues",
    })
    .send(payload)
    .expect(403);

  await request(app)
    .post("/api/github/worker")
    .set("Authorization", "Bearer wrong-secret")
    .expect(403);

  const deliveryId = randomUUID();
  const headers = {
    "Content-Type": "application/json",
    "X-Hub-Signature-256": sign(payload),
    "X-GitHub-Delivery": deliveryId,
    "X-GitHub-Event": "issues",
  };
  await request(app)
    .post("/api/github/webhook")
    .set(headers)
    .send(payload)
    .expect(202);
  await request(app)
    .post("/api/github/webhook")
    .set(headers)
    .send(payload)
    .expect(202);
  expect(await ctx.githubDeliveries.countDocuments({ deliveryId })).toBe(1);
});

it("syncs issues bidirectionally, ignores merges without closing keywords, handles completed closure, and pauses on revocation", async () => {
  const project = (
    await request(app)
      .post("/api/projects")
      .set({
        Cookie: ownerCookie,
        Origin: "http://localhost:5173",
        "X-IssueFlow-Request": "1",
      })
      .send({ name: "GitHub Sync", key: "GHS" })
      .expect(201)
  ).body.data;

  const issue = (
    await request(app)
      .post(`/api/projects/${project.id}/issues`)
      .set({
        Cookie: ownerCookie,
        Origin: "http://localhost:5173",
        "X-IssueFlow-Request": "1",
      })
      .send({ title: "Sync me", priority: "high", assigneeId: ownerId })
      .expect(201)
  ).body.data;

  const conn = await new ctx.githubConnections({
    projectId: project.id,
    actorId: ownerId,
    installationId: "42",
    repositoryId: "9001",
    repositoryName: "acme/sandbox",
    visibility: "private",
    priorityLabels: {
      low: "p:low",
      medium: "p:med",
      high: "p:high",
      urgent: "p:urgent",
    },
    mappings: [{ userId: ownerId, githubId: "5001", login: "owner-gh" }],
    connectedAt: new Date(Date.now() - 1000),
  }).save();

  await new ctx.githubOperations({
    dedupeKey: `test-outbound:${issue.id}`,
    connectionId: conn._id,
    generation: conn.generation,
    issueId: issue.id,
    sourceVersion: issue.version,
    kind: "outbound",
  }).save();

  await runGithub(ctx, github);
  const link = await ctx.githubLinks.findOne({
    connectionId: conn._id,
    issueId: issue.id,
  });
  expect(link?.state).toBe("synced");
  expect(link?.number).toBe(nextRemoteNumber);

  const discussion = "/api/issues/" + issue.id + "/github/discussion?page=1";
  await request(app).get(discussion).expect(401);
  const response = await request(app).get(discussion).set("Cookie", ownerCookie).expect(200);
  expect(response.body.data).toMatchObject({
    closedBy:"maintainer",comments:[{body:"Thanks!",user:{login:"reviewer"}}],
  });

  // PR merge alone must not close the local issue
  const prPayload = JSON.stringify({
    action: "closed",
    installation: { id: 42 },
    repository: { id: 9001 },
    pull_request: { id: 777, number: 12 },
  });
  await request(app)
    .post("/api/github/webhook")
    .set({
      "Content-Type": "application/json",
      "X-Hub-Signature-256": sign(prPayload),
      "X-GitHub-Delivery": randomUUID(),
      "X-GitHub-Event": "pull_request",
    })
    .send(prPayload)
    .expect(202);
  await request(app)
    .post("/api/github/worker")
    .set("Authorization", `Bearer ${workerSecret}`)
    .expect(200);
  expect((await ctx.issues.findById(issue.id))?.status).toBe("todo");

  // Authoritative completed closure marks local issue Done
  const remote = remoteIssues.get(nextRemoteNumber)!;
  remoteIssues.set(nextRemoteNumber, {
    ...remote,
    state: "closed",
    state_reason: "completed",
    updated_at: new Date().toISOString(),
  });
  const closePayload = JSON.stringify({
    action: "closed",
    installation: { id: 42 },
    repository: { id: 9001 },
    issue: { id: remote.id, number: remote.number },
  });
  await request(app)
    .post("/api/github/webhook")
    .set({
      "Content-Type": "application/json",
      "X-Hub-Signature-256": sign(closePayload),
      "X-GitHub-Delivery": randomUUID(),
      "X-GitHub-Event": "issues",
    })
    .send(closePayload)
    .expect(202);
  await request(app)
    .post("/api/github/worker")
    .set("Authorization", `Bearer ${workerSecret}`)
    .expect(200);
  expect((await ctx.issues.findById(issue.id))?.status).toBe("done");

  // Installation revocation pauses the connection
  const revokePayload = JSON.stringify({
    action: "deleted",
    installation: { id: 42 },
  });
  await request(app)
    .post("/api/github/webhook")
    .set({
      "Content-Type": "application/json",
      "X-Hub-Signature-256": sign(revokePayload),
      "X-GitHub-Delivery": randomUUID(),
      "X-GitHub-Event": "installation",
    })
    .send(revokePayload)
    .expect(202);
  expect((await ctx.githubConnections.findById(conn._id))?.state).toBe(
    "paused",
  );
});

it("replays connected issue creation once and trashes the linked project atomically", async () => {
  const headers = {
    Cookie: ownerCookie, Origin: "http://localhost:5173", "X-IssueFlow-Request": "1",
  };
  const project = (await request(app).post("/api/projects").set(headers)
    .send({name:"Retry and trash",key:"RAT"}).expect(201)).body.data;
  const connection = await new ctx.githubConnections({
    projectId:project.id,actorId:ownerId,installationId:"43",repositoryId:"9002",
    repositoryName:"acme/retry",visibility:"private",connectedAt:new Date(),
  }).save();
  const create = () => request(app).post("/api/projects/" + project.id + "/issues")
    .set(headers).set("Idempotency-Key","retry-after-lost-response")
    .send({title:"Retry once"}).expect(201);
  const first = await create();
  expect((await create()).body.data.id).toBe(first.body.data.id);
  expect(await ctx.issues.countDocuments({projectId:project.id})).toBe(1);
  expect(await ctx.githubOperations.countDocuments({connectionId:connection._id})).toBe(1);
  const trash = (key:string) => request(app).delete("/api/projects/" + project.id)
    .set(headers).set("If-Match", JSON.stringify(String(project.version))).send({key});
  await trash("BAD").expect(400);
  expect((await ctx.githubConnections.findById(connection._id))?.active).toBe(true);
  await trash(project.key).expect(204);
  expect((await ctx.projects.findById(project.id))?.state).toBe("trashed");
  expect((await ctx.githubConnections.findById(connection._id))?.active).toBe(false);
});
