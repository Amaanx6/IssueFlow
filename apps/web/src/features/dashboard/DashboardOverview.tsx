import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  LayoutGrid,
  LogOut,
  Menu,
  RefreshCw,
  X,
} from "lucide-react";
import { isAxiosError } from "axios";
import { dashboard, type Account } from "@issueflow/shared";
import { Brand } from "@/components/Brand";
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
  const [navOpen, setNavOpen] = useState(false);

  const overview = useQuery({
    queryKey: ["dashboard", user.id],
    queryFn: async ({ signal }) => {
      const res = await http.get("/dashboard", { signal });
      return dashboard.parse(res.data.data);
    },
  });

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setNavOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function refreshAll() {
    void client.invalidateQueries({ queryKey: ["dashboard", user.id] });
    void overview.refetch();
  }

  const dbUnavailable =
    isAxiosError(overview.error) &&
    overview.error.response?.data?.error?.code === "DB_UNAVAILABLE";

  const data = overview.data;

  const railBody = (
    <div className="flex h-full flex-col justify-between bg-[var(--sidebar)] text-foreground">
      <div>
        <div className="flex h-[60px] items-center justify-between border-b px-4">
          <a
            href="#/dashboard"
            onClick={(e) => {
              e.preventDefault();
              setNavOpen(false);
            }}
            className="inline-flex min-h-11 items-center"
          >
            <Brand />
          </a>
          <button
            type="button"
            onClick={() => setNavOpen(false)}
            aria-label="Close navigation"
            className="grid size-11 place-items-center rounded-lg text-muted-foreground hover:bg-[var(--raised)] hover:text-foreground lg:hidden"
          >
            <X size={18} />
          </button>
        </div>
        <nav aria-label="Workspace" className="p-3">
          <div className="inline-flex min-h-11 w-full items-center gap-2.5 rounded-lg bg-[var(--raised)] px-3 py-2 text-sm font-medium text-foreground">
            <LayoutGrid size={16} aria-hidden className="text-primary" />
            <span>Overview</span>
          </div>
        </nav>
      </div>
      <div className="border-t p-3">
        <div className="mb-2 px-2 py-1">
          <p className="truncate text-sm font-medium text-foreground">
            {user.name}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {user.email}
          </p>
        </div>
        {logoutFailed && (
          <p role="alert" className="feedback mb-2 px-2">
            Couldn&apos;t confirm sign-out. Please try again.
          </p>
        )}
        <button
          type="button"
          onClick={onSignOut}
          disabled={signingOut}
          className="flex min-h-11 w-full items-center gap-2 rounded-lg border bg-[var(--raised)] px-3 text-sm font-medium text-foreground hover:border-[var(--strong)]"
        >
          <LogOut size={16} aria-hidden />
          <span>{signingOut ? "Signing out…" : "Sign out of all devices"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 flex overflow-hidden bg-[var(--background)] text-foreground">
      <aside
        aria-label="Primary sidebar"
        className="hidden w-[224px] shrink-0 border-r lg:block"
      >
        {railBody}
      </aside>

      {navOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setNavOpen(false)}
          />
          <aside
            aria-label="Mobile navigation"
            className="relative z-50 w-[224px] max-w-[80vw] border-r"
          >
            {railBody}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
        <header className="flex h-[60px] shrink-0 items-center justify-between border-b bg-[var(--background)] px-4 md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setNavOpen(true)}
              aria-label="Open navigation"
              aria-expanded={navOpen}
              className="grid size-11 place-items-center rounded-lg border bg-[var(--raised)] text-foreground lg:hidden"
            >
              <Menu size={18} />
            </button>
            <h1 className="truncate text-[22px] leading-7 font-semibold tracking-tight">
              Overview
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {overview.isFetching && !overview.isPending && (
              <span
                role="status"
                className="text-xs text-muted-foreground"
              >
                Updating…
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
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-6">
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
                  <span>UTC due-date baseline</span>
                  <span>As of {data.asOf} (UTC)</span>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border bg-[var(--muted)] p-4">
                    <p className="text-xs text-muted-foreground">Open</p>
                    <p className="mt-1 font-mono text-2xl font-semibold text-foreground">
                      {data.counts.open}
                    </p>
                  </div>
                  <div className="rounded-xl border bg-[var(--muted)] p-4">
                    <p className="text-xs text-muted-foreground">In progress</p>
                    <p className="mt-1 font-mono text-2xl font-semibold text-foreground">
                      {data.counts.inProgress}
                    </p>
                  </div>
                  <div className="rounded-xl border bg-[var(--muted)] p-4">
                    <p className="text-xs text-muted-foreground">Done</p>
                    <p className="mt-1 font-mono text-2xl font-semibold text-foreground">
                      {data.counts.done}
                    </p>
                  </div>
                  <div className="rounded-xl border bg-[var(--muted)] p-4">
                    <p className="text-xs text-muted-foreground">
                      Overdue (UTC)
                    </p>
                    <p className="mt-1 font-mono text-2xl font-semibold text-[var(--destructive)]">
                      {data.counts.overdue}
                    </p>
                  </div>
                </div>
              </section>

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
                          <div className="min-w-0">
                            <span className="mr-2 font-mono text-xs text-muted-foreground">
                              {item.key}
                            </span>
                            <span className="font-medium text-foreground">
                              {item.title}
                            </span>
                          </div>
                          <span className="shrink-0 font-mono text-xs text-muted-foreground">
                            {item.dueDate ? `${item.dueDate} UTC` : "No due date"}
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
                            {entry.issueKey && (
                              <span className="ml-2 font-mono text-xs text-muted-foreground">
                                {entry.issueKey}
                              </span>
                            )}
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
        </main>
      </div>
    </div>
  );
}
