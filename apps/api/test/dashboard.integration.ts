import { it, expect } from "vitest";
import { featureTest } from "./features.js";
import { dashboard } from "@issueflow/shared";
const { ctx, call, actors } = featureTest();
it("reconciles totals, UTC dates, independent board pages and revoked access", async () => {
  expect(
    (await call(3, "get", "/dashboard").expect(200)).body.data.counts.open,
  ).toBe(0);
  const p = (
      await call(0, "post", "/projects")
        .send({ name: "Metrics", key: "ME" })
        .expect(201)
    ).body.data,
    url = "/projects/" + p.id;
  await call(0, "post", url + "/members")
    .send({ email: "user1@example.org", version: 1 })
    .expect(201);
  const now = new Date(),
    date = (offset: number) => {
      const d = new Date(now);
      d.setUTCDate(d.getUTCDate() + offset);
      return d.toISOString().slice(0, 10);
    };
  const fixtures = [
    { status: "todo", dueDate: date(-1), priority: "urgent" },
    { status: "in_progress", dueDate: date(0), priority: "high" },
    { status: "done", dueDate: date(-1), priority: "medium" },
    { status: "todo", dueDate: date(6), priority: "low" },
    { status: "todo", dueDate: date(7), priority: "low" },
    { status: "todo", dueDate: null, priority: "low" },
  ];
  for (const f of fixtures)
    await call(0, "post", url + "/issues")
      .send({ title: "Metrics issue", assigneeId: actors[1], ...f })
      .expect(201);
  const overview = dashboard.parse(
    (await call(1, "get", "/dashboard").expect(200)).body.data,
  );
  expect(overview.counts).toEqual({
    open: 5,
    inProgress: 1,
    done: 1,
    overdue: 1,
  });
  expect(overview.upcoming).toHaveLength(2);
  expect(overview.attention).toHaveLength(5);
  expect(overview.recentProjects[0]?.total).toBe(6);
  expect(overview.recentActivity.every((a) => a.issueId)).toBe(true);
  const stats = (await call(1, "get", url + "/stats").expect(200)).body.data;
  expect(stats.total).toBe(6);
  expect(stats.completionRatio).toBe(1 / 6);
  const lane = (
    await call(1, "get", url + "/issues?status=todo&pageSize=1").expect(200)
  ).body;
  expect(lane.meta.total).toBe(4);
  expect(lane.data).toHaveLength(1);
  expect(
    (await call(1, "get", "/search?q=Metrics").expect(200)).body.data.issues,
  ).toHaveLength(6);
  expect(
    (await call(3, "get", "/search?q=Metrics").expect(200)).body.data,
  ).toEqual({ projects: [], issues: [] });
  const explanation = await ctx.issues.collection
    .find({ projectId: (await ctx.projects.findById(p.id))!._id, status: "todo" })
    .explain("queryPlanner");
  expect(explanation.queryPlanner.winningPlan).toBeDefined();
  await call(0, "post", url + "/archive")
    .send({ version: 2 })
    .expect(200);
  expect(
    (await call(1, "get", "/dashboard").expect(200)).body.data.counts.open,
  ).toBe(0);
  await call(0, "post", url + "/restore")
    .send({ version: 3 })
    .expect(200);
  expect(
    (await call(1, "get", "/dashboard").expect(200)).body.data.counts.open,
  ).toBe(5);
  await call(0, "delete", url + "/members/" + actors[1])
    .set("If-Match", '"4"')
    .expect(200);
  expect(
    (await call(1, "get", "/search?q=Metrics").expect(200)).body.data.issues,
  ).toEqual([]);
  expect(
    (await call(1, "get", "/dashboard").expect(200)).body.data.counts.open,
  ).toBe(0);
});
