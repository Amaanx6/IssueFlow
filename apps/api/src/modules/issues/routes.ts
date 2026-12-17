import { Router } from "express";
import { z } from "zod";
import {
  issueInput,
  issuePatch,
  version,
  objectId,
  labelColor,
} from "@issueflow/shared";
import type { Context } from "../context.js";
import { idempotent } from "../context.js";
import {
  parse,
  expectedVersion,
  requestKey,
  checkVersion,
  unavailable,
} from "../http.js";
import { transaction } from "../../config/transaction.js";
import { access, participant } from "../projects/access.js";
import { event } from "../events.js";
import type { GitHubConfig } from "../github/provider.js";
import { kickGithub } from "../github/worker.js";
import { enqueueIssue } from "../github/queue.js";
import { issueViews } from "./view.js";
import { listIssues } from "./query.js";
import {
  issueAccess,
  guardProject,
  validateRelations,
  toId,
} from "./service.js";
export function issueRoutes(ctx: Context, github?: GitHubConfig): Router {
  const router = Router();
  router.get("/issues", async (req, res) => {
    res.json(await listIssues(ctx, req.user!.id, req.query));
  });
  router.get("/projects/:projectId/issues", async (req, res) => {
    res.json(
      await listIssues(
        ctx,
        req.user!.id,
        req.query,
        parse(objectId, req.params.projectId),
      ),
    );
  });
  router.post("/projects/:projectId/issues", async (req, res) => {
    const input = parse(issueInput, req.body),
      actor = req.user!.id,
      key = requestKey(req);
    const data = await transaction(ctx.connection, async (session) => {
      const p = await access(ctx, req.params.projectId, actor, {
        write: true,
        session,
      });
      return idempotent(
        ctx,
        actor,
        key,
        "issue:" + p._id,
        input,
        session,
        async () => {
          await validateRelations(ctx, p, input, session);
          const counter = await ctx.projects
            .findOneAndUpdate(
              { _id: p._id },
              { $inc: { nextIssueNumber: 1, writeGuard: 1 } },
              { session, returnDocument: "after" },
            )
            .orFail();
          const issue = await new ctx.issues({
            ...input,
            projectId: p._id,
            issueNumber: counter.nextIssueNumber,
            reporterId: actor,
          }).save({ session });
          await event(
            ctx,
            session,
            {
              projectId: p._id,
              issueId: issue._id,
              issueVersion: 1,
              actorId: actor,
              action: "created",
            },
            input.assigneeId ? [input.assigneeId] : [],
          );
          await enqueueIssue(ctx, session, p._id, issue._id, issue.version);
          return (await issueViews(ctx, [issue], actor, true, session))[0];
        },
      );
    });
    if (data) await kickGithub(ctx, github, data.project.id);
    res.status(201).json({ data });
  });
  router.get("/issues/:issueId", async (req, res) => {
    const { issue } = await issueAccess(ctx, req.params.issueId, req.user!.id);
    res.json({ data: (await issueViews(ctx, [issue], req.user!.id, true))[0] });
  });
  router.patch("/issues/:issueId", async (req, res) => {
    const input = parse(issuePatch, req.body),
      actor = req.user!.id;
    const data = await transaction(ctx.connection, async (session) => {
      const { issue, project } = await issueAccess(
        ctx,
        req.params.issueId,
        actor,
        { write: true, session },
      );
      checkVersion(issue.version, input.version);
      await validateRelations(ctx, project, input, session);
      const changes: {
        field: string;
        old?: string | null;
        new?: string | null;
      }[] = [];
      for (const [field, value] of Object.entries(input)) {
        if (field === "version") continue;
        const before = issue.get(field) as unknown;
        const serialized = (v: unknown) =>
          v == null
            ? null
            : Array.isArray(v)
              ? v.map(String).sort().join(",")
              : String(v);
        if (serialized(before) !== serialized(value)) {
          changes.push(
            field === "description"
              ? { field }
              : { field, old: serialized(before), new: serialized(value) },
          );
          issue.set(field, value);
        }
      }
      if (changes.length) {
        await guardProject(ctx, project, session);
        issue.version++;
        await issue.save({ session });
        const recipients: string[] = [];
        if (changes.some((c) => c.field === "assigneeId") && issue.assigneeId)
          recipients.push(String(issue.assigneeId));
        if (changes.some((c) => c.field === "status" && c.new === "done"))
          recipients.push(
            String(issue.reporterId),
            ...(issue.assigneeId ? [String(issue.assigneeId)] : []),
          );
        await event(
          ctx,
          session,
          {
            projectId: project._id,
            issueId: issue._id,
            issueVersion: issue.version,
            actorId: actor,
            action: "updated",
            changes,
          },
          recipients,
        );
        await enqueueIssue(ctx, session, project._id, issue._id, issue.version);
      }
      return (await issueViews(ctx, [issue], actor, true, session))[0];
    });
    if (data) await kickGithub(ctx, github, data.project.id);
    res.json({ data });
  });
  for (const restore of [false, true]) {
    router[restore ? "post" : "delete"](
      "/issues/:issueId" + (restore ? "/restore" : ""),
      async (req, res) => {
        const actor = req.user!.id,
          expected = restore
            ? parse(z.strictObject({ version }), req.body).version
            : expectedVersion(req);
        const data = await transaction(ctx.connection, async (session) => {
          const { issue, project } = await issueAccess(
            ctx,
            req.params.issueId,
            actor,
            { owner: true, write: true, deleted: restore, session },
          );
          checkVersion(issue.version, expected);
          await guardProject(ctx, project, session);
          issue.deletedAt = restore ? null : new Date();
          if (
            restore &&
            issue.assigneeId &&
            !participant(project, String(issue.assigneeId))
          )
            issue.assigneeId = null;
          issue.version++;
          await issue.save({ session });
          await event(ctx, session, {
            projectId: project._id,
            issueId: issue._id,
            issueVersion: issue.version,
            actorId: actor,
            action: restore ? "restored" : "deleted",
          });
          await enqueueIssue(ctx, session, project._id, issue._id, issue.version);
          return (await issueViews(ctx, [issue], actor, true, session))[0];
        });
        if (data) await kickGithub(ctx, github, data.project.id);
        if (restore) res.json({ data });
        else res.status(204).end();
      },
    );
  }
  router.get("/projects/:projectId/labels", async (req, res) => {
    const p = await access(ctx, req.params.projectId, req.user!.id);
    const labels = await ctx.labels
      .find({ projectId: p._id, retiredAt: null })
      .sort({ normalizedName: 1, _id: 1 });
    res.json({
      data: labels.map((l) => ({
        id: String(l._id),
        name: l.normalizedName,
        color: l.color,
      })),
    });
  });
  router.post("/projects/:projectId/labels", async (req, res) => {
    const input = parse(
        z.strictObject({
          name: z.string().trim().min(1).max(60),
          color: labelColor,
          version,
        }),
        req.body,
      ),
      actor = req.user!.id;
    const data = await transaction(ctx.connection, async (session) => {
      const p = await access(ctx, req.params.projectId, actor, {
        owner: true,
        write: true,
        session,
      });
      checkVersion(p.version, input.version);
      p.version++;
      await p.save({ session });
      const label = await new ctx.labels({
        projectId: p._id,
        normalizedName: input.name,
        color: input.color,
      }).save({ session });
      await event(ctx, session, {
        projectId: p._id,
        actorId: actor,
        action: "label.created",
      });
      return {
        id: String(label._id),
        name: label.normalizedName,
        color: label.color,
      };
    });
    res.status(201).json({ data });
  });
  router.delete("/projects/:projectId/labels/:labelId", async (req, res) => {
    const actor = req.user!.id,
      id = toId(parse(objectId, req.params.labelId)),
      expected = expectedVersion(req);
    await transaction(ctx.connection, async (session) => {
      const p = await access(ctx, req.params.projectId, actor, {
        owner: true,
        write: true,
        session,
      });
      checkVersion(p.version, expected);
      const label = await ctx.labels
        .findOne({ _id: id, projectId: p._id, retiredAt: null })
        .session(session);
      if (!label) throw unavailable();
      p.version++;
      await p.save({ session });
      label.retiredAt = new Date();
      await label.save({ session });
      await event(ctx, session, {
        projectId: p._id,
        actorId: actor,
        action: "label.retired",
      });
    });
    res.status(204).end();
  });
  return router;
}
