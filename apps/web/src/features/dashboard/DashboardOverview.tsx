import { useState } from "react";
import { DashboardCharts } from "./DashboardCharts";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FolderPlus, RefreshCw } from "lucide-react";
import { isAxiosError } from "axios";
import { dashboard, type Account } from "@issueflow/shared";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { http } from "@/lib/http";

interface DashboardOverviewProps {
  user: Account;
  signingOut: boolean;
  logoutFailed: boolean;
  onSignOut: () => void;
}

export function DashboardOverview({
  user,
  signingOut,
  logoutFailed,
  onSignOut,
}: DashboardOverviewProps) {
  const client = useQueryClient();
  const [days, setDays] = useState(30);

  const overview = useQuery({
    queryKey: ["dashboard", user.id],
    queryFn: async ({ signal }) => {
      const res = await http.get("/dashboard", { signal });
      return dashboard.parse(res.data.data);
    },
  });

  function refreshAll() {
    void client.invalidateQueries({ queryKey: ["dashboard", user.id] });
    void overview.refetch();
    void client.invalidateQueries({ queryKey: ["dashboard-analytics", user.id] });
  }

  const dbUnavailable =
    isAxiosError(overview.error) &&
    overview.error.response?.data?.error?.code === "DB_UNAVAILABLE";

  const data = overview.data;

  return (
    <WorkspaceShell
      user={user}
      title="Overview"
      signingOut={signingOut}
      logoutFailed={logoutFailed}
      onSignOut={onSignOut}
      headerActions={
        <>
          {overview.isFetching && !overview.isPending && (
            <span role="status" className="text-xs text-muted-foreground">
              Updating...
            </span>
          )}
          <button
            type="button"
            onClick={refreshAll}
            disabled={overview.isFetching}
            className="secondary min-h-11 px-3.5 text-sm"
          >
            <RefreshCw
              size={15}
              aria-hidden
              className={overview.isFetching ? "motion-safe:animate-spin" : ""}
            />
            <span>Refresh</span>
          </button>
          <Link to="/projects?new=1" className="primary min-h-11 px-3.5 text-sm">
            <FolderPlus size={15} aria-hidden />
            <span>New project</span>
          </Link>
        </>
      }
    >
      {overview.isPending ? (
        <div aria-busy="true" className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-24 rounded-xl border bg-[var(--muted)] p-4"
              />
            ))}
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="h-48 rounded-xl border bg-[var(--muted)] p-4" />
            <div className="h-48 rounded-xl border bg-[var(--muted)] p-4" />
          </div>
        </div>
      ) : overview.isError && !data ? (
        <section
          aria-label="Overview error"
          className="rounded-xl border bg-[var(--muted)] p-6"
        >
          <h2 className="text-base font-semibold">
            {dbUnavailable
              ? "Database unavailable"
              : "Couldn&apos;t load overview"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {dbUnavailable
              ? "The API is reachable, but MongoDB is unavailable."
              : "Check your connection and try again."}
          </p>
          <button
            type="button"
            onClick={refreshAll}
            disabled={overview.isFetching}
            className="primary mt-4"
          >
            Retry
          </button>
        </section>
      ) : data ? (
        <div className="space-y-6">
          {overview.isError && (
            <p role="alert" className="feedback">
              Showing cached data. Latest refresh failed.
            </p>
          )}

          <section aria-label="Issue counts">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="text-sm font-semibold text-foreground">Issue activity</span>
              <span>Updated {new Date(data.asOf).toLocaleString()}</span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Link
                to="/my-issues?status=open"
                className="rounded-xl border bg-[var(--muted)] p-4 hover:border-[var(--strong)]"
              >
                <p className="text-xs text-muted-foreground">Open</p>
                <p className="mt-1 text-3xl font-semibold text-foreground">
                  {data.counts.open}
                </p>
              </Link>
              <Link
                to="/my-issues?status=in_progress"
                className="rounded-xl border bg-[var(--muted)] p-4 hover:border-[var(--strong)]"
              >
                <p className="text-xs text-muted-foreground">In progress</p>
                <p className="mt-1 text-3xl font-semibold text-foreground">
                  {data.counts.inProgress}
                </p>
              </Link>
              <Link
                to="/my-issues?status=done"
                className="rounded-xl border bg-[var(--muted)] p-4 hover:border-[var(--strong)]"
              >
                <p className="text-xs text-muted-foreground">Done</p>
                <p className="mt-1 text-3xl font-semibold text-foreground">
                  {data.counts.done}
                </p>
              </Link>
              <Link
                to="/my-issues?due=overdue"
                className="rounded-xl border bg-[var(--muted)] p-4 hover:border-[var(--strong)]"
              >
                <p className="text-xs text-muted-foreground">Overdue</p>
                <p className="mt-1 text-3xl font-semibold text-[var(--destructive)]">
                  {data.counts.overdue}
                </p>
              </Link>
            </div>
          </section>

          <DashboardCharts userId={user.id} days={days} setDays={setDays} counts={data.counts} priorities={data.priorityCounts} />

          {data.recentProjects.length > 0 && (
            <section className="workspace-list">
              <div className="workspace-list-heading">Recent projects</div>
              {data.recentProjects.map((project) => (
                <Link key={project.id} to={`/projects/${project.id}/issues`} className="flex flex-wrap items-center gap-4 border-b px-4 py-3 hover:bg-[var(--raised)]">
                  <span className="min-w-0 flex-1 font-medium">{project.name}</span>
                  <span className="text-xs text-muted-foreground">{project.done} / {project.total} completed</span>
                  <progress className="workspace-progress" aria-label={`${project.name} completion`} value={project.done} max={project.total || 1} />
                </Link>
              ))}
            </section>
          )}

          {data.recentProjects.length === 0 && (
            <section
              aria-label="Get started"
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-[var(--muted)] p-4"
            >
              <div>
                <h2 className="text-sm font-semibold">No projects yet</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Create your first project to organize work and add teammates.
                </p>
              </div>
              <Link to="/projects?new=1" className="primary min-h-11 px-4 text-sm">
                Create project
              </Link>
            </section>
          )}

          <div className="grid gap-6 md:grid-cols-2">
            <section
              aria-label="My attention list"
              className="rounded-xl border bg-[var(--muted)] p-4"
            >
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold">
                  Assigned to you (open)
                </h2>
                <span className="font-mono text-xs text-muted-foreground">
                  {data.attention.length}
                </span>
              </div>
              {data.attention.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No open issues assigned to you.
                </p>
              ) : (
                <ul className="divide-y">
                  {data.attention.slice(0, 5).map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 py-2.5 text-sm"
                    >
                      <Link
                        to={`/issues/${item.id}`}
                        className="min-w-0 flex-1 hover:underline"
                      >
                        <span className="mr-2 font-mono text-xs text-muted-foreground">
                          {item.key}
                        </span>
                        <span className="font-medium text-foreground">
                          {item.title}
                        </span>
                      </Link>
                      <span className="shrink-0 font-mono text-xs text-muted-foreground">
                        {item.dueDate ? new Date(item.dueDate).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" }) : "No due date"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section
              aria-label="Recent activity"
              className="rounded-xl border bg-[var(--muted)] p-4"
            >
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold">Recent activity</h2>
                <span className="font-mono text-xs text-muted-foreground">
                  {data.recentActivity.length}
                </span>
              </div>
              {data.recentActivity.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No recent activity yet.
                </p>
              ) : (
                <ul className="divide-y">
                  {data.recentActivity.slice(0, 8).map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-center justify-between gap-3 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-foreground">
                          {entry.actor.name}
                        </span>{" "}
                        <span className="text-muted-foreground">
                          {entry.action}
                        </span>
                        {entry.issueId && entry.issueKey ? (
                          <Link
                            to={`/issues/${entry.issueId}`}
                            className="ml-2 font-mono text-xs text-primary hover:underline"
                          >
                            {entry.issueKey}
                          </Link>
                        ) : null}
                      </div>
                      <span className="shrink-0 font-mono text-xs text-muted-foreground">
                        {entry.createdAt.slice(0, 10)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      ) : null}
    </WorkspaceShell>
  );
}
