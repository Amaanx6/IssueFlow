import { it, expect } from "vitest";
import { featureTest } from "./features.js";
const { ctx, call, actors } = featureTest();
it("preserves authors, deduplicates delivery and hides notifications after access loss", async () => {
  const p = (
      await call(0, "post", "/projects")
        .send({ name: "Discussion", key: "DI" })
        .expect(201)
    ).body.data,
    url = "/projects/" + p.id;
  await call(0, "post", url + "/members")
    .send({ version: 1, email: "user1@example.org" })
    .expect(201);
  await call(0, "post", url + "/members")
    .send({ version: 2, email: "user2@example.org" })
    .expect(201);
  const issue = (
      await call(0, "post", url + "/issues")
        .send({ title: "Discussion issue", assigneeId: actors[1] })
        .expect(201)
    ).body.data,
    path = "/issues/" + issue.id;
  const comment = (
    await call(2, "post", path + "/comments")
      .set("Idempotency-Key", "comment-retry")
      .send({ body: "Hello team" })
      .expect(201)
  ).body.data;
  await call(2, "post", path + "/comments")
    .set("Idempotency-Key", "comment-retry")
    .send({ body: "Hello team" })
    .expect(201);
  expect(await ctx.comments.countDocuments({ issueId: issue.id })).toBe(1);
  const comments = await call(1, "get", path + "/comments").expect(200);
  expect(comments.body.data[0].author.id).toBe(actors[2]);
  await call(1, "patch", path + "/comments/" + comment.id)
    .send({ body: "Stolen", version: 1 })
    .expect(403);
  await call(3, "get", path + "/comments").expect(404);
  await call(2, "patch", path + "/comments/" + comment.id)
    .send({ body: "Edited", version: 1 })
    .expect(200);
  await call(2, "delete", path + "/comments/" + comment.id)
    .set("If-Match", '"2"')
    .expect(204);
  expect(
    (await call(0, "get", path + "/comments").expect(200)).body.data[0].body,
  ).toBeNull();
  const recipients = await ctx.notifications.find({
    issueId: issue.id,
    type: "comment.created",
  });
  expect(recipients.map((n) => String(n.recipientId)).sort()).toEqual(
    [actors[0], actors[1]].sort(),
  );
  const inbox = (await call(1, "get", "/notifications?unread=true").expect(200))
    .body;
  expect(inbox.unreadTotal).toBeGreaterThan(0);
  const note = inbox.data[0].id;
  await call(3, "patch", "/notifications/" + note)
    .send({})
    .expect(404);
  await call(1, "patch", "/notifications/" + note)
    .send({})
    .expect(200);
  await call(1, "patch", "/notifications/" + note)
    .send({})
    .expect(200);
  await call(1, "post", "/notifications/read-all").send({}).expect(204);
  expect(
    (await call(1, "get", "/notifications").expect(200)).body.unreadTotal,
  ).toBe(0);
  const history = (await call(0, "get", path + "/activity").expect(200)).body
    .data;
  expect(
    history.filter((r: { action: string }) => r.action === "comment.created"),
  ).toHaveLength(1);
  await call(0, "delete", url + "/members/" + actors[1])
    .set("If-Match", '"3"')
    .expect(200);
  expect(
    (await call(1, "get", "/notifications").expect(200)).body.meta.total,
  ).toBe(0);
  await call(1, "get", path + "/activity").expect(404);
  await call(0, "delete", path).set("If-Match", '"2"').expect(204);
  expect(
    (await call(0, "get", url + "/activity").expect(200)).body.data.every(
      (r: { issueId: string | null }) => r.issueId === null,
    ),
  ).toBe(true);
});
