import { GitHubIcon } from "@/components/GitHubIcon";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Bell,
  ChevronDown,
  ChevronsUpDown,
  CheckSquare,
  FolderKanban,
  LayoutGrid,
  LogOut,
  Settings,
  Menu,
  Search,
  X,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import {
  issueSummary,
  projectSummary,
  type Account,
  type IssueSummary,
  type ProjectSummary,
} from "@issueflow/shared";
import { Brand } from "@/components/Brand";
import { http } from "@/lib/http";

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
  const [accountOpen, setAccountOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");


  const recentQuery = useQuery<ProjectSummary[]>({
    queryKey: ["projects", user.id, "recent"],
    queryFn: async ({ signal }) => {
      const res = await http.get("/projects?state=active&page=1&pageSize=6", {
        signal,
      });
      const raw = Array.isArray(res.data?.data) ? res.data.data : [];
      return raw.map((item: unknown) => projectSummary.parse(item));
    },
  });

  const inboxQuery = useQuery<number>({
    queryKey: ["notifications", user.id, "badge"],
    queryFn: async ({ signal }) => {
      const res = await http.get("/notifications?page=1&pageSize=1", {
        signal,
      });
      return typeof res.data?.unreadTotal === "number" ? res.data.unreadTotal : 0;
    },
  });

  const searchQueryResult = useQuery<{
    projects: ProjectSummary[];
    issues: IssueSummary[];
  }>({
    queryKey: ["search", user.id, searchQuery.trim()],
    queryFn: async ({ signal }) => {
      const q = encodeURIComponent(searchQuery.trim());
      const res = await http.get(`/search?q=${q}`, { signal });
      const rawProjects = Array.isArray(res.data?.data?.projects)
        ? res.data.data.projects
        : [];
      const rawIssues = Array.isArray(res.data?.data?.issues)
        ? res.data.data.issues
        : [];
      return {
        projects: rawProjects.map((item: unknown) => projectSummary.parse(item)),
        issues: rawIssues.map((item: unknown) => issueSummary.parse(item)),
      };
    },
    enabled: searchOpen && searchQuery.trim().length > 0,
  });

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchQuery("");
        setSearchOpen((prev) => !prev);
        return;
      }
      if (e.key === "Escape") {
        setNavOpen(false);
        setSearchOpen(false); setSearchQuery("");
        setAccountOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const unreadCount = inboxQuery.data ?? 0;
  const currentProjectId = /^\/projects\/([^/]+)\//.exec(pathname)?.[1];
  const githubProject = recentQuery.data?.find(p => p.id === currentProjectId && p.viewerRole === "owner");
  const githubTarget = githubProject ? `/projects/${githubProject.id}/integrations` : "/projects";

  const navClass = (active: boolean) =>
    active
      ? "inline-flex min-h-11 w-full items-center gap-2.5 rounded-lg bg-[var(--raised)] px-3 py-2 text-sm font-medium text-foreground"
      : "inline-flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-[var(--raised)] hover:text-foreground";

  const railBody = (
    <div className="flex h-full flex-col justify-between bg-[var(--sidebar)] text-foreground">
      <div className="min-h-0 overflow-y-auto">
        <div className="workspace-brandbar">
          <Link
            to="/"
            onClick={() => setNavOpen(false)}
            className="inline-flex min-h-11 items-center"
          >
            <Brand />
            <ChevronsUpDown size={13} aria-hidden className="ml-2 text-muted-foreground" />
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
        <div className="px-4 pt-4 pb-1 text-xs font-medium text-muted-foreground">Workspace</div>
        <nav aria-label="Workspace" className="space-y-1 p-2">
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
            to="/my-issues"
            onClick={() => setNavOpen(false)}
            className={navClass(pathname === "/my-issues")}
          >
            <CheckSquare
              size={16}
              aria-hidden
              className={pathname === "/my-issues" ? "text-primary" : ""}
            />
            <span>My issues</span>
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
          <Link
            to="/notifications"
            onClick={() => setNavOpen(false)}
            className={navClass(pathname === "/notifications")}
          >
            <Bell
              size={16}
              aria-hidden
              className={pathname === "/notifications" ? "text-primary" : ""}
            />
            <span className="flex-1 text-left">Inbox</span>
            {unreadCount > 0 && (
              <span className="rounded bg-[var(--interactive)] px-1.5 py-0.5 font-mono text-xs text-primary">
                {unreadCount}
              </span>
            )}
          </Link>
          <Link to={githubTarget} onClick={() => setNavOpen(false)} className={`${navClass(pathname.endsWith("/integrations"))} text-primary`} aria-current={pathname.endsWith("/integrations") ? "page" : undefined}>
            <GitHubIcon size={16} aria-hidden className="text-primary" /> <span>GitHub integrations</span>
          </Link>
        </nav>
        {recentQuery.data && recentQuery.data.length > 0 && (
          <div className="border-t px-3 py-3">
            <button type="button" className="workspace-section-toggle" aria-expanded={projectsOpen} onClick={() => setProjectsOpen(v => !v)}>Your projects <ChevronDown size={14} className={projectsOpen ? "" : "-rotate-90"} /></button>
            <ul hidden={!projectsOpen} className="space-y-0.5">
              {recentQuery.data.map((p: ProjectSummary) => {
                const target = `/projects/${p.id}/issues`;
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
                      <span className="flex min-w-0 items-center gap-2"><FolderKanban size={14} aria-hidden className="shrink-0" /><span className="truncate">{p.name}</span></span>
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
        <button type="button" aria-expanded={accountOpen} onClick={() => setAccountOpen(v => !v)} className="workspace-account-trigger"><span aria-hidden className="workspace-avatar">{user.name.slice(0, 1).toUpperCase()}</span><div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground">
            {user.name}
          </p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </div><ChevronsUpDown size={14} className="ml-auto shrink-0" /></button>
        {logoutFailed && (
          <p role="alert" className="feedback mb-2 px-2">
            Couldn&apos;t confirm sign-out. Please try again.
          </p>
        )}
        {accountOpen && <Link to="/settings" className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm hover:bg-[var(--raised)]"><Settings size={16} /> Settings</Link>}
        {(accountOpen || logoutFailed) && <button
          type="button"
          onClick={onSignOut}
          disabled={signingOut}
          className="flex min-h-11 w-full items-center gap-2 rounded-lg border bg-[var(--raised)] px-3 text-sm font-medium text-foreground hover:border-[var(--strong)]"
        >
          <LogOut size={16} aria-hidden />
          <span>{signingOut ? "Signing out..." : "Sign out of all devices"}</span>
        </button>}
      </div>
    </div>
  );

  const searchDialog = searchOpen && (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
      onKeyDown={e => {
        const links = Array.from(e.currentTarget.querySelectorAll<HTMLAnchorElement>("a[href]"));
        if (e.key === "Tab") {
          const focusable = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("input, button:not([disabled]), a[href]"));
          const first = focusable[0], last = focusable[focusable.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
        }
        if (!links.length) return;
        const index = links.indexOf(document.activeElement as HTMLAnchorElement);
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          links[index < 0 ? (e.key === "ArrowDown" ? 0 : links.length - 1) : (index + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length]?.focus();
        } else if (e.key === "Enter" && e.target instanceof HTMLInputElement) { e.preventDefault(); links[0]?.click(); }
      }}
      className="workspace-search-overlay fixed inset-0 z-50 flex items-start justify-center bg-black/70 p-4 pt-16" onClick={e => { if (e.target === e.currentTarget) setSearchOpen(false); setSearchQuery(""); }}
    >
      <div className="w-full max-w-xl rounded-xl border bg-[var(--raised)] p-4 text-foreground shadow-xl">
        <div className="flex items-center gap-2 border-b pb-3">
          <Search size={16} aria-hidden className="text-muted-foreground" />
          <input
            type="search"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search projects, keys, or issues..."
            className="h-10 flex-1 bg-transparent text-sm text-foreground outline-none"
          />
          <button
            type="button"
            onClick={() => { setSearchOpen(false); setSearchQuery(""); }}
            aria-label="Close search"
            className="grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-[var(--interactive)] hover:text-foreground"
          >
            <X size={16} />
          </button>
        </div>
        <div className="mt-3 max-h-80 overflow-y-auto text-sm">
          {!searchQuery.trim() ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              Type a project name, key, or issue title to search.
            </p>
          ) : searchQueryResult.isError ? (
            <p role="alert" className="py-4 text-center text-xs text-muted-foreground">Search failed. <button type="button" onClick={() => void searchQueryResult.refetch()}>Retry</button></p>
          ) : searchQueryResult.isFetching ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              Searching...
            </p>
          ) : (
            <div className="space-y-4">
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">
                  Projects
                </p>
                {(searchQueryResult.data?.projects.length ?? 0) === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No matching projects.
                  </p>
                ) : (
                  <ul className="divide-y">
                    {searchQueryResult.data!.projects.map((p: ProjectSummary) => (
                      <li key={p.id}>
                        <Link
                          to={`/projects/${p.id}/issues`}
                          onClick={() => { setSearchOpen(false); setSearchQuery(""); }}
                          className="flex min-h-10 items-center justify-between px-1 py-1.5 hover:underline"
                        >
                          <span className="font-medium">{p.name}</span>
                          <span className="font-mono text-xs text-muted-foreground">
                            {p.key}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">
                  Issues
                </p>
                {(searchQueryResult.data?.issues.length ?? 0) === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No matching issues.
                  </p>
                ) : (
                  <ul className="divide-y">
                    {searchQueryResult.data!.issues.map((item: IssueSummary) => (
                      <li key={item.id}>
                        <Link
                          to={`/issues/${item.id}`}
                          onClick={() => { setSearchOpen(false); setSearchQuery(""); }}
                          className="flex min-h-10 items-center justify-between gap-2 px-1 py-1.5 hover:underline"
                        >
                          <span className="truncate">
                            <span className="mr-2 font-mono text-xs text-muted-foreground">
                              {item.key}
                            </span>
                            <span className="font-medium">{item.title}</span>
                          </span>
                          <span className="shrink-0 text-xs text-muted-foreground">
                            {item.project.name}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="workspace-shell fixed inset-0 flex overflow-hidden bg-[var(--background)] text-foreground">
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

      {searchDialog}

      <div className="workspace-main flex min-w-0 flex-1 flex-col overflow-y-auto">
        <header className="workspace-header">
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
            <h1 className="workspace-page-title">
              {title}
            </h1>
          </div>
          <div className="workspace-header-actions">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
              className="secondary min-h-11 px-3 text-sm"
            >
              <Search size={15} aria-hidden />
              <span className="hidden sm:inline">Search</span><kbd className="hidden xl:inline">Ctrl K</kbd>
            </button>
            {headerActions}
          </div>
        </header>

        <main className="workspace-content w-full flex-1 p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
