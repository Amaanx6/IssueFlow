import { it, expect } from "vitest";
import { featureTest } from "./features.js";
import { projectDetail } from "@issueflow/shared";
const { ctx, call, actors } = featureTest();
it("isolates projects, validates owners and preserves idempotent creation", async () => {
  const input = { name: "Project", key: "PRO" };
  const created = await call(0, "post", "/projects")
    .set("Idempotency-Key", "project-key")
    .send(input)
    .expect(201);
  const p = projectDetail.parse(created.body.data),
    url = "/projects/" + p.id;
  expect(
    (
      await call(0, "post", "/projects")
        .set("Idempotency-Key", "project-key")
        .send(input)
        .expect(201)
    ).body.data.id,
  ).toBe(p.id);
  await call(0, "post", "/projects")
    .set("Idempotency-Key", "project-key")
    .send({ ...input, name: "Changed" })
    .expect(409);
  await call(0, "post", "/projects").send(input).expect(409);
  await call(1, "post", "/projects").send(input).expect(201);
  await call(3, "get", url).expect(404);
  expect((await call(3, "get", "/projects").expect(200)).body.meta.total).toBe(
    0,
  );
  await call(0, "post", url + "/members")
    .send({ email: "user2@example.org", version: 1 })
    .expect(201);
  await call(2, "patch", url).send({ name: "Denied", version: 2 }).expect(403);
  await call(2, "post", url + "/members")
    .send({ email: "user3@example.org", version: 2 })
    .expect(403);
  await call(0, "post", url + "/members")
    .send({ email: "user2@example.org", version: 2 })
    .expect(409);
  await call(0, "post", url + "/members")
    .send({ email: "missing@example.org", version: 2 })
    .expect(404);
  const roster = (await call(2, "get", url).expect(200)).body.data;
  expect(roster.members).toHaveLength(2);
  expect(JSON.stringify(roster)).not.toContain("email");
  await call(0, "patch", url).send({ version: 1, name: "Stale" }).expect(409);
  await call(0, "delete", url + "/members/" + actors[0])
    .set("If-Match", '"2"')
    .expect(403);
  await ctx.issues.create({
    projectId: p.id,
    issueNumber: 1,
    title: "Assigned",
    reporterId: actors[0],
    assigneeId: actors[2],
  });
  const removed = await call(2, "delete", url + "/members/" + actors[2])
    .set("If-Match", '"2"')
    .expect(200);
  expect(removed.body.data.affectedCount).toBe(1);
  expect(
    (await ctx.issues.findOne({ projectId: p.id }))?.assigneeId,
  ).toBeNull();
  await call(2, "get", url).expect(404);
  await call(0, "post", url + "/archive")
    .send({ version: 3 })
    .expect(200);
  await call(0, "patch", url)
    .send({ version: 4, name: "Readonly" })
    .expect(409);
  await call(0, "delete", url)
    .set("If-Match", '"4"')
    .send({ key: "PRO" })
    .expect(204);
  expect(
    (await call(0, "get", "/projects?state=trashed").expect(200)).body.meta
      .total,
  ).toBe(1);
  await call(0, "post", url + "/restore")
    .send({ version: 5 })
    .expect(200);
  await call(0, "post", url + "/restore")
    .send({ version: 6 })
    .expect(200);
});
it("serializes roster changes and transfers ownership without key collisions", async () => {
  const p = (
    await call(0, "post", "/projects")
      .send({ name: "Transfer", key: "TX" })
      .expect(201)
  ).body.data;
  const url = "/projects/" + p.id;
  const results = await Promise.all(
    [1, 2].map((i) =>
      call(0, "post", url + "/members").send({
        email: "user" + i + "@example.org",
        version: 1,
      }),
    ),
  );
  expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  const member = results[0]!.status === 201 ? 1 : 2;
  await call(member, "post", "/projects")
    .send({ name: "Collision", key: "TX" })
    .expect(201);
  await call(0, "post", url + "/transfer")
    .send({ userId: actors[member], version: 2, key: "TX" })
    .expect(409);
  expect((await ctx.projects.findById(p.id))?.ownerId.toString()).toBe(
    actors[0],
  );
  const other = (
    await call(0, "post", "/projects")
      .send({ name: "Second transfer", key: "TY" })
      .expect(201)
  ).body.data;
  await call(0, "post", "/projects/" + other.id + "/members")
    .send({ email: "user1@example.org", version: 1 })
    .expect(201);
  await call(0, "post", "/projects/" + other.id + "/transfer")
    .send({ userId: actors[1], version: 2, key: "TY" })
    .expect(200);
  await call(0, "patch", "/projects/" + other.id)
    .send({ name: "Denied", version: 3 })
    .expect(403);
});
it("rejects oversized departures atomically and handles the supported maximum", async () => {
  const p = (
      await call(0, "post", "/projects")
        .send({ name: "Batch", key: "BA" })
        .expect(201)
    ).body.data,
    url = "/projects/" + p.id;
  await call(0, "post", url + "/members")
    .send({ email: "user2@example.org", version: 1 })
    .expect(201);
  await ctx.issues.insertMany(
    Array.from({ length: 101 }, (_, n) => ({
      projectId: p.id,
      issueNumber: n + 1,
      title: "Batch issue",
      reporterId: actors[0],
      assigneeId: actors[2],
    })),
  );
  await call(2, "delete", url + "/members/" + actors[2])
    .set("If-Match", '"2"')
    .expect(409);
  expect(
    await ctx.issues.countDocuments({ projectId: p.id, assigneeId: actors[2] }),
  ).toBe(101);
  await ctx.issues.updateOne(
    { projectId: p.id, issueNumber: 101 },
    { $set: { assigneeId: null } },
  );
  expect(
    (
      await call(2, "delete", url + "/members/" + actors[2])
        .set("If-Match", '"2"')
        .expect(200)
    ).body.data.affectedCount,
  ).toBe(100);
  expect(
    await ctx.issues.countDocuments({ projectId: p.id, assigneeId: actors[2] }),
  ).toBe(0);
});

it("rejects normalized duplicate project names on create and rename", async () => {
  const first = await call(0, "post", "/projects").send({ name: "Unique Name", key: "UN1" }).expect(201);
  await call(0, "post", "/projects").send({ name: " unique name ", key: "UN2" }).expect(409);
  const second = await call(0, "post", "/projects").send({ name: "Other Name", key: "UN2" }).expect(201);
  await call(0, "patch", `/projects/${second.body.data.id}`).send({ name: "UNIQUE NAME", version: 1 }).expect(409);
  await call(1, "post", "/projects").send({ name: "Unique Name", key: "UN1" }).expect(201);
  await call(0, "patch", `/projects/${first.body.data.id}`).send({ name: "unique name", version: 1 }).expect(200);
  const concurrent = await Promise.all(["UN3", "UN4"].map(key => call(0, "post", "/projects").send({ name: "Concurrent Name", key })));
  expect(concurrent.map(r => r.status).sort()).toEqual([201, 409]);
});

it("moves an active project directly to trash only with its confirmed key", async () => {
  const created = await call(0, "post", "/projects").send({ name: "Direct trash", key: "DT" }).expect(201);
  const project = created.body.data;
  const url = "/projects/" + project.id;
  await call(0, "delete", url).set("If-Match", '"1"').send({ key: "WRONG" }).expect(400);
  expect((await call(0, "get", url).expect(200)).body.data.state).toBe("active");
  await call(0, "delete", url).set("If-Match", '"1"').send({ key: "DT" }).expect(204);
  expect((await call(0, "get", url).expect(200)).body.data.state).toBe("trashed");
});
