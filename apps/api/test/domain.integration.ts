import { beforeAll, it, expect } from "vitest";
import { Types } from "mongoose";
import { testReplica } from "./replica.js";
import { domainModels } from "../src/modules/models.js";
import { transaction } from "../src/config/transaction.js";

const { prefix, connection } = testReplica([
  "projects",
  "issues",
  "activities",
  "notifications",
  "labels",
  "comments",
]);
const models = domainModels(connection, prefix);
const { projects, issues, activities, labels, notifications, comments } =
  models;
const id = () => new Types.ObjectId();
const ownerId = id(),
  projectId = id(),
  issueId = id();
const project = { ownerId, name: "Example", key: "ex" };
const issue = {
  projectId,
  issueNumber: 1,
  title: "Example",
  reporterId: ownerId,
};
const event = {
  projectId,
  issueId,
  actorId: ownerId,
  actorSource: "user" as const,
  action: "created",
  issueVersion: 1,
  eventKey: "creation",
};
beforeAll(async () => {
  await Promise.all(
    Object.values(models).map(async (model) => {
      await model.createIndexes();
      const indexes = await model.collection.indexes();
      for (const [key] of model.schema.indexes())
        expect(
          indexes.map((index) => Object.entries(index.key)),
        ).toContainEqual(Object.entries(key));
    }),
  );
});
it("enforces owner, project, event and inbox uniqueness", async () => {
  expect((await projects.create({ ...project, _id: projectId })).key).toBe(
    "EX",
  );
  const duplicate = { code: 11000 };
  await expect(
    projects.create({ ...project, key: "EX" }),
  ).rejects.toMatchObject(duplicate);
  await projects.create({ ...project, ownerId: id() });
  await issues.create({ ...issue, _id: issueId });
  await expect(issues.create(issue)).rejects.toMatchObject(duplicate);
  await issues.create({ ...issue, projectId: id() });
  const sourceEventId = (await activities.create(event))._id;
  await expect(
    activities.create({ ...event, eventKey: "other" }),
  ).rejects.toMatchObject(duplicate);
  const extra = {
    projectId,
    issueId,
    actorId: ownerId,
    actorSource: "user" as const,
    action: "comment.created",
    eventKey: "comment1",
  };
  await activities.create(extra);
  await activities.create({ ...extra, eventKey: "comment2" });
  await expect(activities.create(extra)).rejects.toMatchObject(duplicate);
  const label = { projectId, normalizedName: "Bug", color: "lime" as const };
  await labels.create(label);
  await expect(
    labels.create({ ...label, normalizedName: " bug " }),
  ).rejects.toMatchObject(duplicate);
  const note = {
    projectId,
    sourceEventId,
    recipientId: id(),
    type: "assigned",
  };
  await notifications.create(note);
  await expect(notifications.create(note)).rejects.toMatchObject(duplicate);
  await notifications.create({ ...note, recipientId: id() });
  await comments.create({
    projectId,
    issueId,
    authorId: ownerId,
    body: "Example",
  });
});
it("rolls back edits and events together on duplicate activity and allows recovery", async () => {
  const target = await issues.create({ ...issue, issueNumber: 2 });
  const mutation = {
    ...event,
    issueId: target._id,
    issueVersion: 2,
    action: "updated",
    eventKey: "edit",
  };
  const edit = (fail: boolean) =>
    transaction(connection, async (session) => {
      await issues.updateOne(
        { _id: target._id },
        { $inc: { version: 1 } },
        { session },
      );
      await new activities(mutation).save({ session });
      if (fail)
        await new activities({ ...mutation, eventKey: "duplicate" }).save({
          session,
        });
    });
  await expect(edit(true)).rejects.toMatchObject({ code: 11000 });
  expect((await issues.findById(target._id))?.version).toBe(1);
  expect(await activities.countDocuments({ issueId: target._id })).toBe(0);
  await edit(false);
  expect((await issues.findById(target._id))?.version).toBe(2);
  expect(await activities.countDocuments({ issueId: target._id })).toBe(1);
});
