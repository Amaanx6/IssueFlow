import { it, expect, vi } from "vitest";
import { featureTest } from "./features.js";
import { issueDetail } from "@issueflow/shared";
const { ctx, call, actors } = featureTest();
it("numbers concurrent issues, isolates reads and rejects stale edits", async () => {
  const p = (
    await call(0, "post", "/projects")
      .send({ name: "Issues", key: "IS" })
      .expect(201)
  ).body.data;
  await call(0, "post", "/projects/" + p.id + "/members")
    .send({ version: 1, email: "user1@example.org" })
    .expect(201);
  const url = "/projects/" + p.id + "/issues";
  const rows = await Promise.all(
    Array.from({ length: 5 }, () =>
      call(1, "post", url)
        .send({ title: "Literal [test]", assigneeId: actors[1] })
        .expect(201),
    ),
  );
  expect(new Set(rows.map((r) => r.body.data.key)).size).toBe(5);
  const issue = issueDetail.parse(rows[0]!.body.data),
    path = "/issues/" + issue.id;
  await call(3, "get", path).expect(404);
  expect((await call(3, "get", "/issues").expect(200)).body.meta.total).toBe(0);
  await call(1, "patch", path)
    .send({ version: 1, assigneeId: actors[3] })
    .expect(400);
  await call(1, "delete", path).set("If-Match", '"1"').expect(403);
  const results = await Promise.all(
    ["done", "in_progress"].map((status) =>
      call(1, "patch", path).send({ version: 1, status }),
    ),
  );
  expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  expect(await ctx.activities.countDocuments({ issueId: issue.id })).toBe(2);
  const current = (await call(1, "get", path).expect(200)).body.data;
  await call(1, "patch", path)
    .send({ version: 2, status: current.status })
    .expect(200);
  expect(await ctx.activities.countDocuments({ issueId: issue.id })).toBe(2);
  await call(0, "delete", path).set("If-Match", '"2"').expect(204);
  await call(1, "get", path).expect(404);
  await call(1, "get", url + "?deleted=true").expect(403);
  expect(
    (await call(0, "get", url + "?deleted=true").expect(200)).body.meta.total,
  ).toBe(1);
  await call(0, "delete", "/projects/" + p.id + "/members/" + actors[1])
    .set("If-Match", '"2"')
    .expect(200);
  const deleted = await ctx.issues.findById(issue.id);
  const restored = (
    await call(0, "post", path + "/restore")
      .send({ version: deleted!.version })
      .expect(200)
  ).body.data;
  expect(restored.key).toBe(issue.key);
  expect(restored.assignee).toBeNull();
  await call(1, "get", path).expect(404);
});
it("combines literal filters and deterministic tied pages with correct totals", async () => {
  const p = (
      await call(0, "post", "/projects")
        .send({ name: "Search", key: "SE" })
        .expect(201)
    ).body.data,
    url = "/projects/" + p.id + "/issues";
  const ids: string[] = [];
  for (let n = 0; n < 3; n++)
    ids.push(
      (
        await call(0, "post", url)
          .send({
            title: "Literal [test]",
            priority: "high",
            dueDate: "2024-02-29",
          })
          .expect(201)
      ).body.data.id,
    );
  await call(0, "post", url)
    .send({ title: "Literal test", priority: "low" })
    .expect(201);
  await ctx.issues.updateMany(
    { _id: { $in: ids } },
    { $set: { updatedAt: new Date("2026-01-01") } },
    { timestamps: false },
  );
  const query = "?q=%5Btest%5D&priority=high&due=overdue&pageSize=1";
  const a = await call(0, "get", url + query + "&page=1").expect(200),
    b = await call(0, "get", url + query + "&page=2").expect(200);
  expect(a.body.meta.total).toBe(3);
  expect(a.body.data[0].id).not.toBe(b.body.data[0].id);
  expect(
    (await call(0, "get", url + query + "&page=9").expect(200)).body.data,
  ).toEqual([]);
  expect(
    (await call(0, "get", url + "?q=SE-1").expect(200)).body.meta.total,
  ).toBe(1);
  await call(0, "get", url + "?page=0").expect(400);
  await call(0, "get", url + "?status=done&status=todo").expect(400);
  await call(0, "post", url)
    .send({ title: "Bad date", dueDate: "2025-02-29" })
    .expect(400);
});
it("rolls back numbering on activity failure and reconciles create retries", async () => {
  const p = (
      await call(0, "post", "/projects")
        .send({ name: "Rollback", key: "RB" })
        .expect(201)
    ).body.data,
    url = "/projects/" + p.id + "/issues";
  const spy = vi
    .spyOn(ctx.activities.collection, "insertOne")
    .mockRejectedValueOnce(Error("private database failure"));
  try {
    await call(0, "post", url).send({ title: "Rollback issue" }).expect(500);
  } finally {
    spy.mockRestore();
  }
  expect((await ctx.projects.findById(p.id))?.nextIssueNumber).toBe(0);
  expect(await ctx.issues.countDocuments({ projectId: p.id })).toBe(0);
  const row = await call(0, "post", url)
    .set("Idempotency-Key", "issue-retry")
    .send({ title: "Retry issue" })
    .expect(201);
  const retry = await call(0, "post", url)
    .set("Idempotency-Key", "issue-retry")
    .send({ title: "Retry issue" })
    .expect(201);
  expect(retry.body.data.id).toBe(row.body.data.id);
  expect(row.body.data.key).toBe("RB-1");
});
it("serializes assignment against departure and rejects foreign or retired labels", async () => {
  const p = (
      await call(0, "post", "/projects")
        .send({ name: "Race", key: "RA" })
        .expect(201)
    ).body.data,
    url = "/projects/" + p.id;
  await call(0, "post", url + "/members")
    .send({ version: 1, email: "user1@example.org" })
    .expect(201);
  const issue = (
    await call(0, "post", url + "/issues")
      .send({ title: "Race issue" })
      .expect(201)
  ).body.data;
  const results = await Promise.all([
    call(0, "patch", "/issues/" + issue.id).send({
      version: 1,
      assigneeId: actors[1],
    }),
    call(1, "delete", url + "/members/" + actors[1]).set("If-Match", '"2"'),
  ]);
  expect(results[1]!.status).toBe(200);
  expect([200, 400]).toContain(results[0]!.status);
  expect((await ctx.issues.findById(issue.id))?.assigneeId).toBeNull();
  const label = (
    await call(0, "post", url + "/labels")
      .send({ name: "Bug", color: "lime", version: 3 })
      .expect(201)
  ).body.data;
  let current = (await call(0, "get", "/issues/" + issue.id).expect(200)).body
    .data;
  await call(0, "patch", "/issues/" + issue.id)
    .send({ version: current.version, labelIds: [label.id] })
    .expect(200);
  await call(0, "delete", url + "/labels/" + label.id)
    .set("If-Match", '"4"')
    .expect(204);
  current = (await call(0, "get", "/issues/" + issue.id).expect(200)).body.data;
  await call(0, "patch", "/issues/" + issue.id)
    .send({ version: current.version, labelIds: [label.id] })
    .expect(400);
});
