import { Router } from "express";
import { z } from "zod";
import { pagination, objectId, commentInput, version } from "@issueflow/shared";
import { Types, type PipelineStage } from "mongoose";
import type { Context } from "../context.js";
import { idempotent } from "../context.js";
import {
  parse,
  meta,
  expectedVersion,
  requestKey,
  checkVersion,
  unavailable,
  HttpError,
} from "../http.js";
import { transaction } from "../../config/transaction.js";
import { access, membership } from "../projects/access.js";
import { issueAccess, guardProject } from "../issues/service.js";
import { event } from "../events.js";
import {
  visibleEvents,
  visibleParents,
  eventViews,
  commentView,
} from "./views.js";
export async function activityPage(
  ctx: Context,
  actor: string,
  q: { page: number; pageSize: number },
  projectId?: Types.ObjectId,
  issueId?: Types.ObjectId,
  onlyIssues = false,
) {
  const stages: PipelineStage[] = [
    await visibleEvents(ctx, actor, projectId, issueId),
    ...visibleParents(ctx),
    ...(onlyIssues ? [{ $match: { issueId: { $ne: null } } }] : []),
  ];
  const [result] = await ctx.activities.aggregate([
    ...stages,
    {
      $facet: {
        rows: [
          { $sort: { createdAt: -1, _id: -1 } },
          { $skip: (q.page - 1) * q.pageSize },
          { $limit: q.pageSize },
        ],
        total: [{ $count: "count" }],
      },
    },
  ]);
  return {
    data: await eventViews(
      ctx,
      result.rows.map((r: unknown) => ctx.activities.hydrate(r as object)),
    ),
    meta: meta(q.page, q.pageSize, result.total[0]?.count ?? 0),
  };
}
export async function inboxStages(
  ctx: Context,
  actor: string,
): Promise<PipelineStage[]> {
  const projects = await ctx.projects.find({
    ...membership(actor),
    state: "active",
  });
  return [
    {
      $match: {
        recipientId: new Types.ObjectId(actor),
        projectId: { $in: projects.map((p) => p._id) },
      },
    },
    ...visibleParents(ctx),
  ];
}
export function collaborationRoutes(ctx: Context): Router {
  const router = Router();
  router.get("/issues/:issueId/activity", async (req, res) => {
    const { issue } = await issueAccess(ctx, req.params.issueId, req.user!.id);
    res.json(
      await activityPage(
        ctx,
        req.user!.id,
        parse(pagination, req.query),
        issue.projectId,
        issue._id,
      ),
    );
  });
  router.get("/projects/:projectId/activity", async (req, res) => {
    const p = await access(ctx, req.params.projectId, req.user!.id);
    res.json(
      await activityPage(
        ctx,
        req.user!.id,
        parse(pagination, req.query),
        p._id,
      ),
    );
  });
  router.get("/issues/:issueId/comments", async (req, res) => {
    const { issue } = await issueAccess(ctx, req.params.issueId, req.user!.id),
      q = parse(pagination, req.query);
    const filter = { issueId: issue._id, projectId: issue.projectId };
    const [comments, total] = await Promise.all([
      ctx.comments
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize),
      ctx.comments.countDocuments(filter),
    ]);
    const users = await ctx.users
      .find({ _id: { $in: comments.map((c) => c.authorId) } })
      .select("name");
    res.json({
      data: comments.map((c) =>
        commentView(
          c,
          users.find((u) => u._id.equals(c.authorId))?.name ??
            "Former participant",
        ),
      ),
      meta: meta(q.page, q.pageSize, total),
    });
  });
  router.post("/issues/:issueId/comments", async (req, res) => {
    const actor = req.user!.id,
      input = parse(commentInput, req.body),
      key = requestKey(req);
    const data = await transaction(ctx.connection, async (session) => {
      const { issue, project } = await issueAccess(
        ctx,
        req.params.issueId,
        actor,
        { write: true, session },
      );
      return idempotent(
        ctx,
        actor,
        key,
        "comment:" + issue._id,
        input,
        session,
        async () => {
          await guardProject(ctx, project, session);
          const c = await new ctx.comments({
            ...input,
            projectId: project._id,
            issueId: issue._id,
            authorId: actor,
          }).save({ session });
          await event(
            ctx,
            session,
            {
              projectId: project._id,
              issueId: issue._id,
              actorId: actor,
              action: "comment.created",
            },
            [
              String(issue.reporterId),
              ...(issue.assigneeId ? [String(issue.assigneeId)] : []),
            ],
          );
          return commentView(c, req.user!.name);
        },
      );
    });
    res.status(201).json({ data });
  });
  for (const remove of [false, true]) {
    router[remove ? "delete" : "patch"](
      "/issues/:issueId/comments/:commentId",
      async (req, res) => {
        const actor = req.user!.id,
          id = parse(objectId, req.params.commentId),
          input = remove
            ? { version: expectedVersion(req) }
            : parse(commentInput.extend({ version }), req.body);
        const data = await transaction(ctx.connection, async (session) => {
          const { issue, project } = await issueAccess(
            ctx,
            req.params.issueId,
            actor,
            { write: true, session },
          );
          const comment = await ctx.comments
            .findOne({
              _id: id,
              projectId: project._id,
              issueId: issue._id,
              deletedAt: null,
            })
            .session(session);
          if (!comment) throw unavailable();
          if (String(comment.authorId) !== actor)
            throw new HttpError(
              403,
              "FORBIDDEN",
              "Only the author can change this comment.",
            );
          checkVersion(comment.version, input.version);
          if (remove || ("body" in input && input.body !== comment.body)) {
            await guardProject(ctx, project, session);
            if (remove) {
              comment.body = undefined;
              comment.deletedAt = new Date();
            } else if ("body" in input) {
              comment.body = input.body;
              comment.editedAt = new Date();
            }
            comment.version++;
            await comment.save({ session });
            await event(ctx, session, {
              projectId: project._id,
              issueId: issue._id,
              actorId: actor,
              action: remove ? "comment.deleted" : "comment.updated",
            });
          }
          return commentView(comment, req.user!.name);
        });
        if (remove) res.status(204).end();
        else res.json({ data });
      },
    );
  }
  router.get("/notifications", async (req, res) => {
    const q = parse(
        pagination.extend({ unread: z.literal("true").optional() }),
        req.query,
      ),
      stages = await inboxStages(ctx, req.user!.id);
    const [result] = await ctx.notifications.aggregate([
      ...stages,
      {
        $facet: {
          rows: [
            ...(q.unread ? [{ $match: { readAt: null } }] : []),
            { $sort: { createdAt: -1, _id: -1 } },
            { $skip: (q.page - 1) * q.pageSize },
            { $limit: q.pageSize },
          ],
          total: [
            ...(q.unread ? [{ $match: { readAt: null } }] : []),
            { $count: "count" },
          ],
          unread: [{ $match: { readAt: null } }, { $count: "count" }],
        },
      },
    ]);
    res.json({
      data: result.rows.map(
        (r: {
          _id: Types.ObjectId;
          projectId: Types.ObjectId;
          issueId: Types.ObjectId | null;
          sourceEventId: Types.ObjectId;
          type: string;
          readAt: Date | null;
          createdAt: Date;
        }) => ({
          id: String(r._id),
          projectId: String(r.projectId),
          issueId: r.issueId ? String(r.issueId) : null,
          sourceEventId: String(r.sourceEventId),
          type: r.type,
          readAt: r.readAt?.toISOString() ?? null,
          createdAt: r.createdAt.toISOString(),
        }),
      ),
      meta: meta(q.page, q.pageSize, result.total[0]?.count ?? 0),
      unreadTotal: result.unread[0]?.count ?? 0,
    });
  });
  router.patch("/notifications/:notificationId", async (req, res) => {
    parse(z.strictObject({}), req.body);
    const id = parse(objectId, req.params.notificationId),
      stages = await inboxStages(ctx, req.user!.id);
    const [visible] = await ctx.notifications.aggregate([
      ...stages,
      { $match: { _id: new Types.ObjectId(id) } },
    ]);
    if (!visible) throw unavailable();
    await ctx.notifications.updateOne(
      { _id: id, recipientId: req.user!.id, readAt: null },
      { $set: { readAt: new Date() } },
    );
    res.json({ data: { id, read: true } });
  });
  router.post("/notifications/read-all", async (req, res) => {
    parse(z.strictObject({}), req.body);
    const visible = await ctx.notifications.aggregate([
      ...(await inboxStages(ctx, req.user!.id)),
      { $match: { readAt: null } },
      { $project: { _id: 1 } },
    ]);
    await ctx.notifications.updateMany(
      {
        _id: { $in: visible.map((r) => r._id) },
        recipientId: req.user!.id,
        readAt: null,
      },
      { $set: { readAt: new Date() } },
    );
    res.status(204).end();
  });
  return router;
}
