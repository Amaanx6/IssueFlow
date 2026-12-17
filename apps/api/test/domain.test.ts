import { expect, it, vi } from "vitest";
import mongoose from "mongoose";
import {
  projectDetail,
  issueDetail,
  dashboard,
  objectId,
  calendarDate,
  issueQuery,
  projectIssueQuery,
  issuePatch,
  issueInput,
  projectInput,
  paged,
  person,
  apiError,
} from "@issueflow/shared";
import { domainModels } from "../src/modules/models.js";
import { ensureConnection } from "../src/config/database.js";
import { transaction } from "../src/config/transaction.js";
import { createApp } from "../src/app.js";
import request from "supertest";

const id = "a".repeat(24);
it("parses bounded scalar URL fields and date-only values", () => {
  expect(issueQuery.parse({})).toEqual({
    page: 1,
    pageSize: 20,
    sort: "updated",
  });
  expect(
    projectIssueQuery.parse({ pageSize: "50", page: "2", labelId: id }).page,
  ).toBe(2);
  for (const value of [
    false,
    null,
    1,
    ["1"],
    { $gt: 0 },
    "0",
    "1.2",
    "1e2",
    "51",
    " 2",
  ])
    expect(issueQuery.safeParse({ pageSize: value }).success).toBe(false);
  for (const query of [
    { status: "closed" },
    { assignee: "123" },
    { q: ["a"] },
    { sort: "$where" },
    { deleted: "true" },
    { q: "x".repeat(81) },
  ])
    expect(issueQuery.safeParse(query).success).toBe(false);
  for (const value of ["abc", "g".repeat(24), id + "a", { $ne: null }])
    expect(objectId.safeParse(value).success).toBe(false);
  for (const value of [
    "2025-02-29",
    "2024-04-31",
    "2024-1-01",
    "2024-01-01T00:00:00Z",
  ])
    expect(calendarDate.safeParse(value).success).toBe(false);
  expect(calendarDate.parse("2024-02-29")).toBe("2024-02-29");
});
it("excludes private fields and requires meaningful versioned input", () => {
  expect(projectInput.parse({ name: " Name ", key: " ab " }).key).toBe("AB");
  expect(issueInput.safeParse({ title: "Issue", reporterId: id }).success).toBe(
    false,
  );
  expect(issuePatch.safeParse({ version: 1 }).success).toBe(false);
  expect(issuePatch.safeParse({ status: "done" }).success).toBe(false);
  expect(issuePatch.parse({ version: 1, dueDate: null }).dueDate).toBeNull();
  const meta = { page: 1, pageSize: 20, total: 1, totalPages: 1 };
  expect(
    paged(person).safeParse({
      data: [{ id, name: "Example", email: "private" }],
      meta,
    }).success,
  ).toBe(false);
});
it("validates all models before persistence", async () => {
  const connection = mongoose.createConnection();
  const models = domainModels(connection);
  for (const model of Object.values(models))
    await expect(new model().validate()).rejects.toThrow();
  const { projects, issues, activities, comments } = models;
  for (const memberIds of [
    [id],
    [id.replaceAll("a", "b"), id.replaceAll("a", "b")],
  ])
    await expect(
      new projects({
        name: "Test",
        key: "AB",
        ownerId: id,
        memberIds,
      }).validate(),
    ).rejects.toThrow();
  await expect(
    new issues({
      projectId: id,
      issueNumber: 1,
      title: "Test",
      reporterId: id,
      dueDate: "2023-02-29",
    }).validate(),
  ).rejects.toThrow();
  await expect(
    new activities({
      projectId: id,
      actorId: id,
      actorSource: "user",
      eventKey: "key",
      action: "created",
    }).validate(),
  ).rejects.toThrow();
  await expect(
    new comments({
      projectId: id,
      issueId: id,
      authorId: id,
      body: "  ",
    }).validate(),
  ).rejects.toThrow();
  const work = vi.fn();
  await expect(transaction(connection, work)).rejects.toThrow(/replica set/);
  expect(work).not.toHaveBeenCalled();
  await connection.close();
});
it("shares pending initialization and retries after failure", async () => {
  const connect = vi
    .spyOn(mongoose, "connect")
    .mockRejectedValueOnce(Error("private"))
    .mockResolvedValue(mongoose);
  try {
    const pending = ensureConnection("mock");
    expect(ensureConnection("mock")).toBe(pending);
    await expect(pending).rejects.toThrow();
    await ensureConnection("mock");
    expect(connect).toHaveBeenCalledTimes(2);
  } finally {
    connect.mockRestore();
  }
});
it("logs only the request reference for unexpected failures", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const app = createApp("https://example.org", {
      state: () => {
        throw Error("private");
      },
      ping: async () => false,
    });
    const response = await request(app).get("/api/health").expect(500);
    const { error } = apiError.parse(response.body);
    expect(error.code).toBe("INTERNAL_ERROR");
    expect(response.text).not.toContain("private");
    expect(log.mock.calls).toEqual([
      ["Request failed", response.headers["x-request-id"]],
    ]);
  } finally {
    log.mockRestore();
  }
});

it("parses public views and rejects embedded private user fields", () => {
  const owner = { id, name: "Example" };
  const updatedAt = "2026-12-17T00:00:00.000Z";
  const project = { id, key: "EX", name: "Example" };
  const detail = {
    ...project,
    owner,
    viewerRole: "owner",
    memberCount: 1,
    state: "active",
    updatedAt,
    version: 1,
    description: "",
    members: [{ ...owner, role: "owner" }],
  };
  projectDetail.parse(detail);
  const issue = {
    id,
    key: "EX-1",
    project,
    title: "Example",
    status: "todo",
    priority: "medium",
    assignee: null,
    labels: [],
    dueDate: null,
    version: 1,
    updatedAt,
    createdAt: updatedAt,
    reporter: owner,
    description: "",
    permissions: { canEdit: true, canDelete: true },
  };
  issueDetail.parse(issue);
  expect(
    issueDetail.safeParse({
      ...issue,
      reporter: { ...owner, email: "private" },
    }).success,
  ).toBe(false);
  dashboard.parse({
    counts: { open: 0, inProgress: 0, done: 0, overdue: 0 },
    attention: [],
    recentActivity: [],
    upcoming: [],
    recentProjects: [],
    priorityCounts: { low: 0, medium: 0, high: 0, urgent: 0 },
    asOf: updatedAt,
  });
});
