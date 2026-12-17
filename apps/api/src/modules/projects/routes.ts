import { Router } from "express";
import { z } from "zod";
import {
  pagination,
  projectState,
  projectInput,
  version,
  objectId,
} from "@issueflow/shared";
import { Types } from "mongoose";
import type { Context } from "../context.js";
import { idempotent } from "../context.js";
import {
  parse,
  expectedVersion,
  requestKey,
  checkVersion,
  meta,
  HttpError,
  unavailable,
} from "../http.js";
import { access, membership } from "./access.js";
import { projectViews } from "./view.js";
import { transaction } from "../../config/transaction.js";
import { event } from "../events.js";
import {disconnectProject, disconnectRequired} from "../github/routes.js";
import { limitModel, retryAfter } from "../auth/limit.js";
// Serialize name-changing operations per owner, including concurrent creates.
async function ensureUniqueName(ctx: Context, ownerId: string, name: string, session: import("mongoose").ClientSession, exclude?: Types.ObjectId) {
  await ctx.users.updateOne({ _id: ownerId }, { $inc: { projectNameGuard: 1 } }, { session });
  const normalized = name.trim().normalize("NFKC").toLowerCase();
  const rows = await ctx.projects.find({ ownerId, ...(exclude ? { _id: { $ne: exclude } } : {}) }).select("name").session(session);
  if (rows.some(row => row.name.trim().normalize("NFKC").toLowerCase() === normalized))
    throw new HttpError(409, "PROJECT_NAME_EXISTS", "A project with this name already exists.");
}
export const departureLimit = 100;
export function projectRoutes(
  ctx: Context,
  secret: string,
  prefix = "",
): Router {
  const router = Router();
  const windows = limitModel(ctx.connection, prefix);
  router.get("/", async (req, res) => {
    const q = parse(
        pagination.extend({ state: projectState.default("active") }),
        req.query,
      ),
      actor = req.user!.id;
    const filter = {
      state: q.state,
      ...(q.state === "trashed" ? { ownerId: actor } : membership(actor)),
    };
    const [rows, total] = await Promise.all([
      ctx.projects
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize),
      ctx.projects.countDocuments(filter),
    ]);
    res.json({
      data: await projectViews(ctx, rows, actor),
      meta: meta(q.page, q.pageSize, total),
    });
  });
  router.post("/", async (req, res) => {
    const input = parse(projectInput, req.body),
      actor = req.user!.id,
      key = requestKey(req);
    const result = await transaction(ctx.connection, (session) =>
      idempotent(ctx, actor, key, "project", input, session, async () => {
        await ensureUniqueName(ctx, actor, input.name, session);
        const project = await new ctx.projects({
          ...input,
          ownerId: actor,
        }).save({ session });
        await event(ctx, session, {
          projectId: project._id,
          actorId: actor,
          action: "project.created",
        });
        return (await projectViews(ctx, [project], actor, true, session))[0];
      }),
    );
    res.status(201).json({ data: result });
  });
  router.get("/:projectId", async (req, res) => {
    const project = await access(ctx, req.params.projectId, req.user!.id);
    res.json({
      data: (await projectViews(ctx, [project], req.user!.id, true))[0],
    });
  });
  router.patch("/:projectId", async (req, res) => {
    const input = parse(
        projectInput
          .omit({ key: true })
          .partial()
          .extend({ version })
          .refine((v) => Object.keys(v).length > 1),
        req.body,
      ),
      actor = req.user!.id;
    const result = await transaction(ctx.connection, async (session) => {
      const project = await access(ctx, req.params.projectId, actor, {
        owner: true,
        write: true,
        session,
      });
      checkVersion(project.version, input.version);
      const changed =
        (input.name !== undefined && input.name !== project.name) ||
        (input.description !== undefined &&
          input.description !== project.description);
      if (changed) {
        if (input.name !== undefined && input.name !== project.name) await ensureUniqueName(ctx, actor, input.name, session, project._id);
        Object.assign(project, { ...input, version: project.version + 1 });
        await project.save({ session });
        await event(ctx, session, {
          projectId: project._id,
          actorId: actor,
          action: "project.updated",
        });
      }
      return (await projectViews(ctx, [project], actor, true, session))[0];
    });
    res.json({ data: result });
  });
  router.post("/:projectId/members", async (req, res) => {
    const input = parse(
        z.strictObject({
          email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
          version,
        }),
        req.body,
      ),
      actor = req.user!.id;
    await access(ctx, req.params.projectId, actor, {
      owner: true,
      write: true,
    });
    const wait = await retryAfter(windows, secret, actor, "member-lookup");
    if (wait) {
      res.set("Retry-After", String(wait));
      throw new HttpError(429, "RATE_LIMITED", "Try again later.");
    }
    const result = await transaction(ctx.connection, async (session) => {
      const project = await access(ctx, req.params.projectId, actor, {
        owner: true,
        write: true,
        session,
      });
      checkVersion(project.version, input.version);
      const user = await ctx.users
        .findOne({ emailNormalized: input.email })
        .session(session);
      if (!user)
        throw new HttpError(
          404,
          "ACCOUNT_NOT_FOUND",
          "Account must register first.",
        );
      if (
        String(project.ownerId) === String(user._id) ||
        project.memberIds.some((id) => id.equals(user._id))
      )
        throw new HttpError(
          409,
          "MEMBER_EXISTS",
          "Account already belongs to this project.",
        );
      await ctx.projects.updateOne(
        { _id: project._id, version: input.version },
        { $addToSet: { memberIds: user._id }, $inc: { version: 1 } },
        { session },
      );
      await event(
        ctx,
        session,
        { projectId: project._id, actorId: actor, action: "member.added" },
        [String(user._id)],
      );
      return { id: String(user._id), name: user.name, role: "member" };
    });
    res.status(201).json({ data: result });
  });
  router.delete("/:projectId/members/:userId", async (req, res) => {
    const actor = req.user!.id,
      target = parse(objectId, req.params.userId),
      expected = expectedVersion(req);
    const result = await transaction(ctx.connection, async (session) => {
      const p = await access(ctx, req.params.projectId, actor, {
        owner: target !== actor,
        write: true,
        session,
      });
      checkVersion(p.version, expected);
      if (String(p.ownerId) === target)
        throw new HttpError(
          403,
          "FORBIDDEN",
          "Transfer ownership before leaving.",
        );
      if (!p.memberIds.some((id) => String(id) === target)) throw unavailable();
      const affected = await ctx.issues
        .find({ projectId: p._id, assigneeId: target })
        .limit(departureLimit + 1)
        .session(session);
      if (affected.length > departureLimit)
        throw new HttpError(
          409,
          "VERSION_CONFLICT",
          "Unassign issues first. Departure supports up to 100 assignments.",
        );
      p.memberIds = p.memberIds.filter((id) => String(id) !== target);
      p.version++;
      await p.save({ session });
      for (const issue of affected) {
        issue.assigneeId = null;
        issue.version++;
        await issue.save({ session });
        await event(ctx, session, {
          projectId: p._id,
          issueId: issue._id,
          issueVersion: issue.version,
          actorId: actor,
          action: "updated",
          changes: [{ field: "assigneeId", old: target, new: null }],
        });
      }
      await event(ctx, session, {
        projectId: p._id,
        actorId: actor,
        action: "member.removed",
      });
      return { affectedCount: affected.length, version: p.version };
    });
    res.json({ data: result });
  });
  router.post("/:projectId/transfer", async (req, res) => {
    const input = parse(
        z.strictObject({ userId: objectId, version, key: z.string() }),
        req.body,
      ),
      actor = req.user!.id;
    const result = await transaction(ctx.connection, async (session) => {
      const p = await access(ctx, req.params.projectId, actor, {
        owner: true,
        write: true,
        session,
      });
      checkVersion(p.version, input.version);
      if (
        p.key !== input.key ||
        !p.memberIds.some((id) => String(id) === input.userId)
      )
        throw new HttpError(
          400,
          "VALIDATION_ERROR",
          "Confirm the key and select a current member.",
        );
      p.memberIds = p.memberIds.filter((id) => String(id) !== input.userId);
      p.memberIds.push(p.ownerId);
      await disconnectRequired(ctx,p._id,session);
      await ensureUniqueName(ctx, input.userId, p.name, session, p._id);
      p.ownerId = new Types.ObjectId(input.userId);
      p.version++;
      await p.save({ session });
      await event(ctx, session, {
        projectId: p._id,
        actorId: actor,
        action: "project.transferred",
      });
      return (await projectViews(ctx, [p], actor, true, session))[0];
    });
    res.json({ data: result });
  });
  for (const action of ["archive", "restore", "trash"] as const) {
    router[action === "trash" ? "delete" : "post"](
      action === "trash" ? "/:projectId" : "/:projectId/" + action,
      async (req, res) => {
        const actor = req.user!.id,
          input =
            action === "trash"
              ? {
                  version: expectedVersion(req),
                  ...parse(z.strictObject({ key: z.string() }), req.body),
                }
              : parse(z.strictObject({ version }), req.body);
        const result = await transaction(ctx.connection, async (session) => {
          const p = await access(ctx, req.params.projectId, actor, {
            owner: true,
            session,
          });
          checkVersion(p.version, input.version);
          const next =
            action === "archive" && p.state === "active"
              ? "archived"
              : action === "restore" && p.state === "archived"
                ? "active"
                : action === "restore" && p.state === "trashed"
                  ? "archived"
                  : action === "trash" && (p.state === "archived" || p.state === "active")
                    ? "trashed"
                    : null;
          if (!next)
            throw new HttpError(
              409,
              "VERSION_CONFLICT",
              "Invalid project state transition.",
            );
          if (action === "trash" && (!("key" in input) || input.key !== p.key))
            throw new HttpError(
              400,
              "VALIDATION_ERROR",
              "Confirm the project key.",
            );
          if (action === "archive") await disconnectRequired(ctx, p._id, session);
          if (action === "trash") await disconnectProject(ctx, p._id, actor, session);
          p.state = next;
          p.version++;
          await p.save({ session });
          await event(ctx, session, {
            projectId: p._id,
            actorId: actor,
            action: "project." + action,
          });
          return (await projectViews(ctx, [p], actor, true, session))[0];
        });
        if (action === "trash") res.status(204).end();
        else res.json({ data: result });
      },
    );
  }
  return router;
}
