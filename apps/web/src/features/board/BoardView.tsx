import { WorkspaceSelect } from "@/components/WorkspaceSelect";
import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import {
  issueDetail,
  issueSummary,
  pageMeta,
  priority,
  projectDetail,
  type Account,
  type IssueSummary,
} from "@issueflow/shared";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { http } from "@/lib/http";

type PagedIssues = {
  data: IssueSummary[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
};

function parsePagedIssues(raw: unknown): PagedIssues {
  const obj = (raw ?? {}) as { data?: unknown; meta?: unknown };
  const rows = Array.isArray(obj.data) ? obj.data : [];
  return {
    data: rows.map((item) => issueSummary.parse(item)),
    meta: pageMeta.parse(obj.meta),
  };
}

type StatusKey = "todo" | "in_progress" | "done";

const LANES: { key: StatusKey; label: string }[] = [
  { key: "todo", label: "To do" },
  { key: "in_progress", label: "In progress" },
  { key: "done", label: "Done" },
];

const PRIORITY_LABEL: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

interface BoardViewProps {
  user: Account;
  signingOut: boolean;
  logoutFailed: boolean;
  onSignOut: () => void;
}

export function BoardView({
  user,
  signingOut,
  logoutFailed,
  onSignOut,
}: BoardViewProps) {
  const { projectId } = useParams();
  const client = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const qParam = searchParams.get("q") ?? "";
  const priorityParam = searchParams.get("priority") ?? "";
  const dueParam = searchParams.get("due") ?? "";
  const filterScope = `${projectId ?? ""}|${qParam}|${priorityParam}|${dueParam}`;

  const [mobileLane, setMobileLane] = useState<StatusKey>("todo");
  const [movingId, setMovingId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [moveError, setMoveError] = useState<string | null>(null);

  const [extraSizes, setExtraSizes] = useState<
    Record<string, Record<StatusKey, number>>
  >({});

  const sizesForScope: Record<StatusKey, number> = extraSizes[filterScope] ?? {
    todo: 20,
    in_progress: 20,
    done: 20,
  };

  function bumpLaneSize(lane: StatusKey) {
    setExtraSizes((prev) => {
      const cur = prev[filterScope] ?? {
        todo: 20,
        in_progress: 20,
        done: 20,
      };
      return {
        ...prev,
        [filterScope]: {
          ...cur,
          [lane]: Math.min(50, cur[lane] + 20),
        },
      };
    });
  }

  function updateParam(patch: Record<string, string | undefined>) {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(patch)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    setSearchParams(next, { replace: true });
  }

  const projectQuery = useQuery({
    queryKey: ["project", user.id, projectId],
    queryFn: async ({ signal }) => {
      const res = await http.get(`/projects/${projectId}`, { signal });
      return projectDetail.parse(res.data.data);
    },
    enabled: Boolean(projectId),
  });

  function buildLaneUrl(status: StatusKey, pageSize: number) {
    const params = new URLSearchParams();
    params.set("status", status);
    params.set("page", "1");
    params.set("pageSize", String(Math.min(50, pageSize)));
    if (qParam.trim()) params.set("q", qParam.trim());
    if (priorityParam) params.set("priority", priorityParam);
    if (dueParam) params.set("due", dueParam);
    return `/projects/${projectId}/issues?${params.toString()}`;
  }

  const todoQuery = useQuery<PagedIssues>({
    queryKey: [
      "board-lane",
      user.id,
      projectId,
      "todo",
      qParam,
      priorityParam,
      dueParam,
      sizesForScope.todo,
    ],
    queryFn: async ({ signal }) =>
      parsePagedIssues(
        (await http.get(buildLaneUrl("todo", sizesForScope.todo), { signal }))
          .data,
      ),
    enabled: Boolean(projectId),
  });

  const inProgressQuery = useQuery<PagedIssues>({
    queryKey: [
      "board-lane",
      user.id,
      projectId,
      "in_progress",
      qParam,
      priorityParam,
      dueParam,
      sizesForScope.in_progress,
    ],
    queryFn: async ({ signal }) =>
      parsePagedIssues(
        (
          await http.get(
            buildLaneUrl("in_progress", sizesForScope.in_progress),
            { signal },
          )
        ).data,
      ),
    enabled: Boolean(projectId),
  });

  const doneQuery = useQuery<PagedIssues>({
    queryKey: [
      "board-lane",
      user.id,
      projectId,
      "done",
      qParam,
      priorityParam,
      dueParam,
      sizesForScope.done,
    ],
    queryFn: async ({ signal }) =>
      parsePagedIssues(
        (await http.get(buildLaneUrl("done", sizesForScope.done), { signal }))
          .data,
      ),
    enabled: Boolean(projectId),
  });

  const laneQueries: Record<StatusKey, typeof todoQuery> = {
    todo: todoQuery,
    in_progress: inProgressQuery,
    done: doneQuery,
  };

  const moveMutation = useMutation({
    mutationFn: async (payload: {
      issue: IssueSummary;
      targetStatus: StatusKey;
    }) => {
      const res = await http.patch(`/issues/${payload.issue.id}`, {
        version: payload.issue.version,
        status: payload.targetStatus,
      });
      return issueDetail.parse(res.data.data);
    },
    onMutate: async ({ issue, targetStatus }) => {
      setMoveError(null);
      setMovingId(issue.id);
      const fromKey = [
        "board-lane",
        user.id,
        projectId,
        issue.status,
        qParam,
        priorityParam,
        dueParam,
        sizesForScope[issue.status],
      ];
      const toKey = [
        "board-lane",
        user.id,
        projectId,
        targetStatus,
        qParam,
        priorityParam,
        dueParam,
        sizesForScope[targetStatus],
      ];

      await client.cancelQueries({
        queryKey: ["board-lane", user.id, projectId],
      });

      const prevFrom = client.getQueryData<PagedIssues>(fromKey);
      const prevTo = client.getQueryData<PagedIssues>(toKey);

      if (prevFrom) {
        client.setQueryData<PagedIssues>(fromKey, {
          ...prevFrom,
          data: prevFrom.data.filter((item: IssueSummary) => item.id !== issue.id),
          meta: {
            ...prevFrom.meta,
            total: Math.max(0, prevFrom.meta.total - 1),
          },
        });
      }
      if (prevTo) {
        client.setQueryData<PagedIssues>(toKey, {
          ...prevTo,
          data: [{ ...issue, status: targetStatus }, ...prevTo.data],
          meta: { ...prevTo.meta, total: prevTo.meta.total + 1 },
        });
      }

      return { fromKey, toKey, prevFrom, prevTo };
    },
    onError: (err, { issue }, ctx) => {
      if (ctx?.prevFrom) client.setQueryData(ctx.fromKey, ctx.prevFrom);
      if (ctx?.prevTo) client.setQueryData(ctx.toKey, ctx.prevTo);
      if (isAxiosError(err) && err.response?.status === 409) {
        setMoveError(`${issue.key} changed elsewhere. Board refreshed.`);
      } else {
        setMoveError(`Could not move ${issue.key}. Original column restored.`);
      }
    },
    onSuccess: (updated) => {
      const label =
        LANES.find((l) => l.key === updated.status)?.label ?? updated.status;
      setAnnouncement(`${updated.key} moved to ${label}.`);
    },
    onSettled: async () => {
      setMovingId(null);
      setDraggingId(null);
      await client.invalidateQueries({
        queryKey: ["board-lane", user.id, projectId],
      });
      await client.invalidateQueries({ queryKey: ["issues", user.id] });
      await client.invalidateQueries({ queryKey: ["dashboard", user.id] });
    },
  });

  function moveIssue(issue: IssueSummary, targetStatus: StatusKey) {
    if (issue.status === targetStatus || movingId === issue.id) return;
    moveMutation.mutate({ issue, targetStatus });
  }

  function findIssueById(id: string): IssueSummary | undefined {
    for (const lane of LANES) {
      const rows = laneQueries[lane.key].data?.data ?? [];
      const found = rows.find((i: IssueSummary) => i.id === id);
      if (found) return found;
    }
    return undefined;
  }

  const pageTitle = projectQuery.data
    ? `${projectQuery.data.name} · Board`
    : "Project board";

  return (
    <WorkspaceShell
      user={user}
      title={pageTitle}
      signingOut={signingOut}
      logoutFailed={logoutFailed}
      onSignOut={onSignOut}
      headerActions={
        <div className="flex items-center gap-2">
          {projectId && (
            <>
              <Link
                to={`/projects/${projectId}/issues`}
                className="secondary min-h-11 px-3 text-xs"
              >
                List
              </Link>
              <Link
                to={`/projects/${projectId}/activity`}
                className="secondary min-h-11 px-3 text-xs"
              >
                Activity
              </Link>
              <Link
                to={`/projects/${projectId}/members`}
                className="secondary min-h-11 px-3 text-xs"
              >
                Members
              </Link>
            </>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        <div aria-live="polite" className="sr-only">
          {announcement}
        </div>

        <section
          aria-label="Board filters"
          className="workspace-toolbar grid grid-cols-1 gap-2.5 sm:grid-cols-3"
        >
          <div>
            <label htmlFor="board-q" className="sr-only">
              Search board issues
            </label>
            <input
              id="board-q"
              type="search"
              value={qParam}
              onChange={(e) => updateParam({ q: e.target.value || undefined })}
              placeholder="Search title or key..."
              className="entry pr-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="board-priority" className="sr-only">
              Priority filter
            </label>
            <WorkspaceSelect
              id="board-priority"
              value={priorityParam}
              onChange={(e) =>
                updateParam({ priority: e.target.value || undefined })
              }
              className="entry pr-3 text-sm"
            >
              <option value="">All priorities</option>
              {priority.options.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABEL[p] ?? p}
                </option>
              ))}
            </WorkspaceSelect>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                updateParam({
                  due: dueParam === "overdue" ? undefined : "overdue",
                })
              }
              className={
                dueParam === "overdue"
                  ? "primary min-h-11 flex-1 px-3 text-xs"
                  : "secondary min-h-11 flex-1 px-3 text-xs"
              }
            >
              Overdue
            </button>
            {(qParam || priorityParam || dueParam) && (
              <button
                type="button"
                onClick={() =>
                  setSearchParams(new URLSearchParams(), { replace: true })
                }
                className="secondary min-h-11 px-3 text-xs"
              >
                Clear
              </button>
            )}
          </div>
        </section>

        <p className="text-xs text-muted-foreground">
          All statuses are shown. Use drag-and-drop or the status menu on any
          card to move it.
        </p>

        {moveError && (
          <p role="alert" className="feedback">
            {moveError}
          </p>
        )}

        <div
          role="tablist"
          aria-label="Board lanes"
          className="flex gap-2 md:hidden"
        >
          {LANES.map((lane) => {
            const total = laneQueries[lane.key].data?.meta.total ?? 0;
            const active = mobileLane === lane.key;
            return (
              <button
                key={lane.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMobileLane(lane.key)}
                className={
                  active
                    ? "primary min-h-10 flex-1 px-2 text-xs"
                    : "secondary min-h-10 flex-1 px-2 text-xs"
                }
              >
                {lane.label} ({total})
              </button>
            );
          })}
        </div>

        <div className="workspace-board grid grid-cols-1 gap-3 md:grid-cols-3">
          {LANES.map((lane) => {
            const q = laneQueries[lane.key];
            const items = q.data?.data ?? [];
            const total = q.data?.meta.total ?? 0;
            const hasMore = total > items.length;
            const hiddenOnMobile =
              mobileLane !== lane.key ? "hidden md:flex" : "flex";

            return (
              <section
                key={lane.key}
                aria-label={`${lane.label} lane`}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData("text/plain") || draggingId;
                  if (!id) return;
                  const found = findIssueById(id);
                  if (found) moveIssue(found, lane.key);
                }}
                className={`${hiddenOnMobile} min-h-[420px] flex-col rounded-lg bg-[var(--muted)] p-2`}
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <h2 className="text-sm font-semibold">{lane.label}</h2>
                  <span className="font-mono text-xs text-muted-foreground">
                    {q.isPending ? "..." : total}
                  </span>
                </div>

                {q.isPending ? (
                  <div className="space-y-2">
                    <div className="h-24 rounded-lg border bg-[var(--raised)]" />
                    <div className="h-24 rounded-lg border bg-[var(--raised)]" />
                  </div>
                ) : q.isError ? (
                  <div className="rounded-lg border bg-[var(--raised)] p-3 text-xs">
                    <p className="text-[var(--destructive)]">
                      Could not load {lane.label}.
                    </p>
                    <button
                      type="button"
                      onClick={() => void q.refetch()}
                      className="secondary mt-2 min-h-9 px-3 text-xs"
                    >
                      Retry
                    </button>
                  </div>
                ) : items.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                    No issues in {lane.label}.
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {items.map((item: IssueSummary) => {
                      const isMoving = movingId === item.id;
                      return (
                        <li
                          key={item.id}
                          draggable={!isMoving}
                          onDragStart={(e) => {
                            setDraggingId(item.id);
                            e.dataTransfer.setData("text/plain", item.id);
                          }}
                          onDragEnd={() => setDraggingId(null)}
                          className="rounded-lg border bg-[var(--raised)] p-3 text-sm"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                            <span className="font-mono">{item.key}</span>
                            <span>
                              {PRIORITY_LABEL[item.priority] ?? item.priority}
                            </span>
                          </div>
                          <Link
                            to={`/issues/${item.id}`}
                            className="mt-1.5 block font-medium text-foreground hover:underline"
                          >
                            {item.title}
                          </Link>
                          <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                            <span className="truncate">
                              {item.assignee
                                ? item.assignee.name
                                : "Unassigned"}
                            </span>
                            <span className="shrink-0 font-mono">
                              {item.dueDate ?? "No due date"}
                            </span>
                          </div>
                          <div className="mt-2.5 border-t pt-2">
                            <label
                              htmlFor={`move-${item.id}`}
                              className="sr-only"
                            >
                              Move {item.key} to status
                            </label>
                            <WorkspaceSelect
                              id={`move-${item.id}`}
                              value={item.status}
                              disabled={isMoving}
                              onChange={(e) =>
                                moveIssue(item, e.target.value as StatusKey)
                              }
                              className="h-9 w-full rounded-lg border bg-[var(--muted)] px-2 text-xs text-foreground"
                            >
                              {LANES.map((opt) => (
                                <option key={opt.key} value={opt.key}>
                                  {opt.label}
                                </option>
                              ))}
                            </WorkspaceSelect>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {hasMore && (
                  <button
                    type="button"
                    disabled={q.isFetching}
                    onClick={() => bumpLaneSize(lane.key)}
                    className="secondary mt-3 min-h-10 w-full text-xs"
                  >
                    Load more
                  </button>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </WorkspaceShell>
  );
}
