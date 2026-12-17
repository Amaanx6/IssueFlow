import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { FolderKanban, LayoutGrid, LogOut, Menu, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { projectSummary, type Account } from "@issueflow/shared";
import { Brand } from "@/components/Brand";
import { http } from "@/lib/http";

const projectListSchema = z.object({
  data: z.array(projectSummary),
});

interface WorkspaceShellProps {
  user: Account;
  title: string;
  signingOut: boolean;
  logoutFailed: boolean;
  onSignOut: () => void;
  headerActions?: ReactNode;
  children: ReactNode;
}

export function WorkspaceShell({
  user,
  title,
  signingOut,
  logoutFailed,
  onSignOut,
  headerActions,
  children,
}: WorkspaceShellProps) {
  const { pathname } = useLocation();
  const [navOpen, setNavOpen] = useState(false);

  const recentQuery = useQuery({
    queryKey: ["projects", user.id, "recent"],
    queryFn: async ({ signal }) => {
      const res = await http.get("/projects?state=active&page=1&pageSize=6", {
        signal,
      });
      return projectListSchema.parse(res.data).data;
    },
  });

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setNavOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const navClass = (active: boolean) =>
    active
      ? "inline-flex min-h-11 w-full items-center gap-2.5 rounded-lg bg-[var(--raised)] px-3 py-2 text-sm font-medium text-foreground"
      : "inline-flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-[var(--raised)] hover:text-foreground";

  const railBody = (
    <div className="flex h-full flex-col justify-between bg-[var(--sidebar)] text-foreground">
      <div className="min-h-0 overflow-y-auto">
        <div className="flex h-[60px] items-center justify-between border-b px-4">
          <Link
            to="/dashboard"
            onClick={() => setNavOpen(false)}
            className="inline-flex min-h-11 items-center"
          >
            <Brand />
          </Link>
          <button
            type="button"
            onClick={() => setNavOpen(false)}
            aria-label="Close navigation"
            className="grid size-11 place-items-center rounded-lg text-muted-foreground hover:bg-[var(--raised)] hover:text-foreground lg:hidden"
          >
            <X size={18} />
          </button>
        </div>
        <nav aria-label="Workspace" className="space-y-1 p-3">
          <Link
            to="/dashboard"
            onClick={() => setNavOpen(false)}
            className={navClass(pathname === "/dashboard")}
          >
            <LayoutGrid
              size={16}
              aria-hidden
              className={pathname === "/dashboard" ? "text-primary" : ""}
            />
            <span>Overview</span>
          </Link>
          <Link
            to="/projects"
            onClick={() => setNavOpen(false)}
            className={navClass(pathname.startsWith("/projects"))}
          >
            <FolderKanban
              size={16}
              aria-hidden
              className={pathname.startsWith("/projects") ? "text-primary" : ""}
            />
            <span>Projects</span>
          </Link>
        </nav>
        {recentQuery.data && recentQuery.data.length > 0 && (
          <div className="border-t px-3 py-3">
            <p className="mb-1.5 px-2 text-xs font-medium text-muted-foreground">
              Recent projects
            </p>
            <ul className="space-y-0.5">
              {recentQuery.data.map((p) => {
                const target = `/projects/${p.id}/members`;
                const active = pathname === target;
                return (
                  <li key={p.id}>
                    <Link
                      to={target}
                      onClick={() => setNavOpen(false)}
                      className={
                        active
                          ? "flex min-h-9 items-center justify-between gap-2 rounded-lg bg-[var(--raised)] px-2.5 text-xs font-medium text-foreground"
                          : "flex min-h-9 items-center justify-between gap-2 rounded-lg px-2.5 text-xs text-muted-foreground hover:bg-[var(--raised)] hover:text-foreground"
                      }
                    >
                      <span className="truncate">{p.name}</span>
                      <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                        {p.key}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
      <div className="border-t p-3">
        <div className="mb-2 px-2 py-1">
          <p className="truncate text-sm font-medium text-foreground">
            {user.name}
          </p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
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
          <span>{signingOut ? "Signing out..." : "Sign out of all devices"}</span>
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
              {title}
            </h1>
          </div>
          {headerActions && (
            <div className="flex items-center gap-2">{headerActions}</div>
          )}
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
