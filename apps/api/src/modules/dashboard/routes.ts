import { Router } from "express";
import { z } from "zod";
import { dashboard } from "@issueflow/shared";
import { Types } from "mongoose";
import type { Context } from "../context.js";
import { parse } from "../http.js";
import { access, membership } from "../projects/access.js";
import { projectViews } from "../projects/view.js";
import { issueViews } from "../issues/view.js";
import { literal, listIssues } from "../issues/query.js";
import { activityPage, inboxStages } from "../collaboration/routes.js";
export async function statistics(
  ctx: Context,
  ids: Types.ObjectId[],
  today: string,
) {
  const [result] = await ctx.issues.aggregate([
    { $match: { projectId: { $in: ids }, deletedAt: null } },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        done: { $sum: { $cond: [{ $eq: ["$status", "done"] }, 1, 0] } },
        inProgress: {
          $sum: { $cond: [{ $eq: ["$status", "in_progress"] }, 1, 0] },
        },
        overdue: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $ne: ["$status", "done"] },
                  { $ne: ["$dueDate", null] },
                  { $lt: ["$dueDate", today] },
                ],
              },
              1,
              0,
            ],
          },
        },
        low: { $sum: { $cond: [{ $eq: ["$priority", "low"] }, 1, 0] } },
        medium: { $sum: { $cond: [{ $eq: ["$priority", "medium"] }, 1, 0] } },
        high: { $sum: { $cond: [{ $eq: ["$priority", "high"] }, 1, 0] } },
        urgent: { $sum: { $cond: [{ $eq: ["$priority", "urgent"] }, 1, 0] } },
      },
    },
  ]);
  const r = result ?? {
    total: 0,
    done: 0,
    inProgress: 0,
    overdue: 0,
    low: 0,
    medium: 0,
    high: 0,
    urgent: 0,
  };
  return {
    total: r.total,
    done: r.done,
    open: r.total - r.done,
    inProgress: r.inProgress,
    overdue: r.overdue,
    priorityCounts: {
      low: r.low,
      medium: r.medium,
      high: r.high,
      urgent: r.urgent,
    },
    completionRatio: r.total ? r.done / r.total : null,
  };
}
export function dashboardRoutes(ctx: Context): Router {
  const router = Router();
  router.get("/projects/:projectId/stats", async (req, res) => {
    parse(z.strictObject({}), req.query);
    const p = await access(ctx, req.params.projectId, req.user!.id);
    res.json({
      data: await statistics(
        ctx,
        p.state === "active" ? [p._id] : [],
        new Date().toISOString().slice(0, 10),
      ),
    });
  });
  router.get("/dashboard", async (req, res) => {
    parse(z.strictObject({}), req.query);
    const actor = req.user!.id,
      now = new Date(),
      today = now.toISOString().slice(0, 10),
      end = new Date(now);
    end.setUTCDate(end.getUTCDate() + 6);
    const projects = await ctx.projects
      .find({ ...membership(actor), state: "active" })
      .sort({ updatedAt: -1, _id: -1 });
    const ids = projects.map((p) => p._id),
      counts = await statistics(ctx, ids, today);
    const attention = await listIssues(ctx, actor, {
      assignee: "me",
      status: "open",
      sort: "due",
      pageSize: "5",
    });
    const upcoming = await ctx.issues
      .find({
        projectId: { $in: ids },
        assigneeId: actor,
        status: { $in: ["todo", "in_progress"] },
        deletedAt: null,
        dueDate: { $gte: today, $lte: end.toISOString().slice(0, 10) },
      })
      .sort({ dueDate: 1, _id: -1 })
      .limit(5);
    const recent = projects.slice(0, 5);
    const grouped = await ctx.issues.aggregate([
      {
        $match: {
          projectId: { $in: recent.map((p) => p._id) },
          deletedAt: null,
        },
      },
      {
        $group: {
          _id: "$projectId",
          total: { $sum: 1 },
          done: { $sum: { $cond: [{ $eq: ["$status", "done"] }, 1, 0] } },
        },
      },
    ]);
    const summaries = await projectViews(ctx, recent, actor);
    const recentActivity = await activityPage(
      ctx,
      actor,
      { page: 1, pageSize: 8 },
      undefined,
      undefined,
      true,
    );
    const unread = await ctx.notifications.aggregate([
      ...(await inboxStages(ctx, actor)),
      { $match: { readAt: null } },
      { $count: "total" },
    ]);
    const data = dashboard.parse({
      counts: {
        open: counts.open,
        inProgress: counts.inProgress,
        done: counts.done,
        overdue: counts.overdue,
      },
      attention: attention.data,
      recentActivity: recentActivity.data,
      upcoming: await issueViews(ctx, upcoming, actor),
      recentProjects: summaries.map((p) => {
        const stats = grouped.find((g) => String(g._id) === p.id);
        return { ...p, total: stats?.total ?? 0, done: stats?.done ?? 0 };
      }),
      priorityCounts: counts.priorityCounts,
      asOf: now.toISOString(),
    });
    res.json({ data: { ...data, unreadCount: unread[0]?.total ?? 0 } });
  });
  router.get("/dashboard/analytics", async (req, res) => {
    const { days } = parse(z.strictObject({ days: z.coerce.number().int().min(7).max(90).default(30) }), req.query);
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - days + 1));
    const projects = await ctx.projects.find({ ...membership(req.user!.id), state: "active" }).select("_id name");
    const ids = projects.map((p) => p._id);
    const [events, workload, progress] = await Promise.all([
      ctx.activities.aggregate([
        { $match: { projectId: { $in: ids }, issueId: { $ne: null }, createdAt: { $gte: start, $lte: now }, $or: [{ action: "created" }, { action: "updated", changes: { $elemMatch: { field: "status", new: "done" } } }] } },
        { $group: { _id: { date: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "UTC" } }, action: "$action" }, count: { $sum: 1 } } },
      ]),
      ctx.issues.aggregate([
        { $match: { projectId: { $in: ids }, deletedAt: null, status: { $ne: "done" } } },
        { $group: { _id: "$assigneeId", count: { $sum: 1 } } },
      ]),
      ctx.issues.aggregate([
        { $match: { projectId: { $in: ids }, deletedAt: null } },
        { $group: { _id: "$projectId", total: { $sum: 1 }, done: { $sum: { $cond: [{ $eq: ["$status", "done"] }, 1, 0] } } } },
      ]),
    ]);
    const trend = Array.from({ length: days }, (_, i) => {
      const date = new Date(start.getTime() + i * 86400000).toISOString().slice(0, 10);
      return { date, created: events.find((e) => e._id.date === date && e._id.action === "created")?.count ?? 0, completed: events.find((e) => e._id.date === date && e._id.action === "updated")?.count ?? 0 };
    });
    const people = await ctx.users.find({ _id: { $in: workload.filter((w) => w._id).map((w) => w._id) } }).select("name");
    res.json({ data: { trend, workload: workload.map((w) => ({ assigneeId: w._id ? String(w._id) : null, name: w._id ? people.find((p) => String(p._id) === String(w._id))?.name ?? "Unknown member" : "Unassigned", count: w.count })), projects: projects.map((p) => { const row = progress.find((r) => String(r._id) === String(p._id)); return { id: String(p._id), name: p.name, total: row?.total ?? 0, done: row?.done ?? 0 }; }) } });
  });
  router.get("/search", async (req, res) => {
    const { q } = parse(
        z.strictObject({ q: z.string().trim().max(80).default("") }),
        req.query,
      ),
      actor = req.user!.id;
    if (!q) {
      res.json({ data: { projects: [], issues: [] } });
      return;
    }
    const projects = await ctx.projects.find({
      ...membership(actor),
      state: "active",
    });
    // The explicit match below keeps the access predicate separate from the text alternatives.
    const matches = await ctx.projects
      .find({
        $and: [
          membership(actor),
          { state: "active" },
          {
            $or: [
              { name: { $regex: literal(q), $options: "i" } },
              { key: { $regex: literal(q), $options: "i" } },
            ],
          },
        ],
      })
      .sort({ updatedAt: -1, _id: -1 })
      .limit(10);
    const issues = await ctx.issues
      .find({
        projectId: { $in: projects.map((p) => p._id) },
        deletedAt: null,
        title: { $regex: literal(q), $options: "i" },
      })
      .sort({ updatedAt: -1, _id: -1 })
      .limit(10);
    res.json({
      data: {
        projects: await projectViews(ctx, matches, actor),
        issues: await issueViews(ctx, issues, actor),
      },
    });
  });
  return router;
}
