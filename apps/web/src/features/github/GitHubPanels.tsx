import { GitHubIcon } from "@/components/GitHubIcon";
import { Link } from "react-router-dom";
import { WorkspaceSelect } from "@/components/WorkspaceSelect";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { ExternalLink, GitBranch, RefreshCw, Unplug } from "lucide-react";
import { http } from "@/lib/http";

type PullRequestInfo = {
  number: number;
  title: string;
  url: string;
  author: string;
  branch: string;
  state: string;
  mergedAt?: string | null;
};

type IssueGitHubInfo = {
  state: string;
  number?: number | null;
  url?: string | null;
  lastSyncedAt?: string | null;
  failure?: string | null;
  externalState?: string | null;
  pullRequests?: PullRequestInfo[];
};

type ProjectGitHubInfo = {
  state: string;
  repositoryName?: string;
  visibility?: "public" | "private";
  lastError?: string | null;
};

export function GitHubProjectAction({ projectId, userId }: { projectId: string; userId: string }) {
  const connection = useQuery({ queryKey: ["project-github", userId, projectId],
    queryFn: async ({ signal }) => (await http.get<{ data: ProjectGitHubInfo }>(`/projects/${projectId}/github`, { signal })).data.data });
  const state = connection.isError ? undefined : connection.data?.state;
  const disconnected = state === "disconnected";
  return <Link to={`/projects/${projectId}/integrations`} className={`${disconnected ? "primary" : "secondary"} px-3 text-sm`}>
    <GitHubIcon size={16} aria-hidden />
    <span>Manage GitHub</span>
  </Link>;
}

type Discussion = {
  comments: { id: number; user: { login: string } | null; body?: string | null; created_at: string }[];
  total: number;
  closedBy: string | null;
  closedAt: string | null;
};

function GitHubDiscussion({ issueId, userId }: { issueId: string; userId: string }) {
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["github-discussion", userId, issueId, page],
    queryFn: async ({ signal }) => (await http.get<{data: Discussion}>(
      `/issues/${issueId}/github/discussion`, { params: { page }, signal, timeout: 35000 },
    )).data.data,
    refetchInterval: 60000,
    retry: false,
    gcTime: 0,
  });
  if (query.isPending) return <p>Loading GitHub comments…</p>;
  if (!query.data) return <button type="button" onClick={() => void query.refetch()}>Retry loading GitHub comments</button>;
  const { comments, closedBy, closedAt, total } = query.data;
  if (!total && !closedBy && page === 1) return null;
  return (
    <section aria-label="GitHub discussion" className="space-y-2">
      <h4 className="font-medium">GitHub comments ({total})</h4>
      {comments.map(comment => (
        <article key={comment.id} className="rounded border p-2">
          <strong>@{comment.user?.login ?? "ghost"}</strong>{" "}
          <time dateTime={comment.created_at}>{new Date(comment.created_at).toLocaleString()}</time>
          <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{comment.body}</p>
        </article>
      ))}
      {page > 1 && <button type="button" className="secondary px-2" onClick={() => setPage(page - 1)}>Previous comments</button>}
      {page * 30 < total && <button type="button" className="secondary px-2" onClick={() => setPage(page + 1)}>More comments</button>}
      {closedBy && <p><strong>@{closedBy}</strong> closed this issue on GitHub{closedAt && " · " + new Date(closedAt).toLocaleString()}</p>}
    </section>
  );
}

export function IssueGitHubPanel({ issueId, userId }: { issueId: string; userId: string }) {
  const client = useQueryClient();
  const [resolution, setResolution] = useState<"local" | "remote">("local");
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const statusQuery = useQuery<IssueGitHubInfo>({
    queryKey: ["issue-github", issueId],
    queryFn: async ({ signal }) => {
      const res = await http.get(`/issues/${issueId}/github`, { signal });
      return (res.data?.data ?? { state: "unlinked" }) as IssueGitHubInfo;
    },
    enabled: Boolean(issueId),
    refetchInterval: (query) => ["pending", "working", "unlinked"].includes(query.state.data?.state ?? "") ? 3000 : 15000,
  });

  const retryMutation = useMutation({
    mutationFn: async () => {
      const res = await http.post(`/issues/${issueId}/github/retry`, {
        resolution,
      });
      return res.data;
    },
    onSuccess: async () => {
      setErrorMsg(null);
      setNotice("Retry queued.");
      await client.invalidateQueries({ queryKey: ["issue-github", issueId] });
    },
    onError: (err) => {
      setNotice(null);
      if (isAxiosError(err) && err.response?.status === 409) {
        setErrorMsg("Review or resolve conflict before retrying.");
        return;
      }
      setErrorMsg("Could not queue GitHub sync retry.");
    },
  });

  if (statusQuery.isPending) return null;
  const info = statusQuery.data;
  if (!info || info.state === "disconnected") {
    return null;
  }

  const canRetry = info.state === "error" || info.state === "conflict";

  return (
    <section
      aria-label="GitHub synchronization"
      className="space-y-2.5 border-t pt-4 text-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-sm font-semibold">
          <GitBranch size={15} aria-hidden className="text-muted-foreground" />
          <span>GitHub sync</span>
        </div>
        <span className="rounded bg-[var(--raised)] px-2 py-0.5 font-mono capitalize text-muted-foreground">
          {info.state}
        </span>
      </div>

      {info.number && info.state !== "paused" && (
        <GitHubDiscussion key={[userId, issueId, info.url, info.externalState].join(":")} issueId={issueId} userId={userId} />
      )}
      {info.number && info.url && (
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-muted-foreground">#{info.number}</span>
          <a
            href={info.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-primary hover:underline"
          >
            <span>Open on GitHub</span>
            <ExternalLink size={12} aria-hidden />
          </a>
        </div>
      )}

      {info.lastSyncedAt && (
        <p className="text-muted-foreground">
          Last synced:{" "}
          <span className="font-mono">
            {info.lastSyncedAt.slice(0, 19).replace("T", " ")} UTC
          </span>
        </p>
      )}

      {info.failure && (
        <p role="alert" className="feedback">
          {info.failure}
        </p>
      )}

      {canRetry && (
        <div className="space-y-2 pt-1">
          {info.state === "conflict" && (
            <div className="flex items-center gap-2">
              <label htmlFor="gh-resolution" className="text-muted-foreground">
                Keep version:
              </label>
              <WorkspaceSelect
                id="gh-resolution"
                value={resolution}
                onChange={(e) =>
                  setResolution(e.target.value as "local" | "remote")
                }
                className="h-9 rounded-lg border bg-muted px-2 text-xs text-foreground"
              >
                <option value="local">IssueFlow local</option>
                <option value="remote">GitHub remote</option>
              </WorkspaceSelect>
            </div>
          )}
          <button
            type="button"
            disabled={retryMutation.isPending}
            onClick={() => retryMutation.mutate()}
            className="secondary min-h-9 px-3 text-xs"
          >
            <RefreshCw size={12} aria-hidden />
            <span>{retryMutation.isPending ? "Queueing..." : "Retry sync"}</span>
          </button>
        </div>
      )}

      {errorMsg && (
        <p role="alert" className="feedback">
          {errorMsg}
        </p>
      )}
      {notice && (
        <p role="status" className="text-primary">
          {notice}
        </p>
      )}

      {(info.pullRequests?.length ?? 0) > 0 && (
        <div className="space-y-1 border-t pt-2">
          <p className="font-medium text-muted-foreground">Pull requests</p>
          <ul className="divide-y">
            {info.pullRequests!.map((pr: PullRequestInfo) => (
              <li
                key={pr.number}
                className="flex items-center justify-between gap-2 py-1.5"
              >
                <a
                  href={pr.url}
                  target="_blank"
                  rel="noreferrer"
                  className="truncate text-foreground hover:underline"
                >
                  #{pr.number} {pr.title}
                </a>
                <span className="shrink-0 font-mono text-muted-foreground">
                  {pr.state}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

type Installation = { id: string; login: string; repositorySelection: string };
type Repository = { id: string; name: string; visibility: string };
type Page<T> = { data: T[]; meta: { hasMore: boolean } };

async function discover<T>(path: string, params: Record<string, string>, signal: AbortSignal): Promise<T[]> {
  const rows: T[] = [];
  const deadline = Date.now() + 45000;
  for (let page = 1; page <= 100; page++) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error("GitHub discovery timed out.");
    const { data } = await http.get<Page<T>>(path, { params: { ...params, page }, signal, timeout: Math.min(remaining, 30000) });
    rows.push(...data.data);
    if (!data.meta.hasMore) return rows;
  }
  throw new Error("Repository discovery exceeded its page limit.");
}

function githubError(error: unknown) {
  if (isAxiosError(error)) {
    if (error.code === "ECONNABORTED") return "GitHub took too long to respond. Refresh before retrying.";
    if (error.response?.status === 503) return "GitHub integration is unavailable. Check server configuration or try again.";
    if (error.response?.status === 409) return "The project or repository changed. Refresh and try again.";
    if (error.response?.status === 403) return "GitHub access denied. Check your authorization and repository permissions.";
  }
  return error instanceof Error && error.message.startsWith("GitHub discovery timed out") ? "GitHub discovery timed out. Refresh repositories to retry." : "GitHub request failed. Please try again.";
}

export function ProjectGitHubSection({ projectId, projectVersion, isOwner, userId }: {
  projectId: string; projectVersion: number; isOwner: boolean; userId: string;
}) {
  const client = useQueryClient();
  const [installationId, setInstallationId] = useState("");
  const [repositoryId, setRepositoryId] = useState("");
  const [consent, setConsent] = useState(false);
  const [notice, setNotice] = useState<string | null>(() => new URLSearchParams(window.location.search).get("github") === "authorized" ? "GitHub authorized. Select a repository." : null);
  const [error, setError] = useState<string | null>(() => new URLSearchParams(window.location.search).get("github") === "denied" ? "GitHub authorization was cancelled." : null);
  const scope = [userId, projectId];
  const connectionKey = ["project-github", ...scope];
  const conn = useQuery({ queryKey: connectionKey, enabled: isOwner,
    queryFn: async ({ signal }) => (await http.get<{ data: ProjectGitHubInfo }>(`/projects/${projectId}/github`, { signal })).data.data });
  const disconnected = conn.data?.state === "disconnected";
  const auth = useQuery({ queryKey: ["github-auth", ...scope], enabled: isOwner && disconnected, staleTime: 0, refetchOnMount: "always",
    queryFn: async ({ signal }) => (await http.get<{ data: { authorized: boolean; login: string | null; installationUrl: string | null } }>("/github/status", { params: { projectId }, signal })).data.data });
  const installs = useQuery({ queryKey: ["github-installations", ...scope], enabled: isOwner && disconnected && auth.data?.authorized === true, retry: false, refetchOnWindowFocus: false,
    queryFn: ({ signal }) => discover<Installation>("/github/installations", { projectId }, signal) });
  const repos = useQuery({ queryKey: ["github-repositories", ...scope, installationId], enabled: isOwner && disconnected && auth.data?.authorized === true && !!installationId, retry: false, refetchOnWindowFocus: false,
    queryFn: ({ signal }) => discover<Repository>("/github/repositories", { projectId, installationId }, signal) });
  async function refresh() {
    await Promise.all([client.invalidateQueries({ queryKey: connectionKey }), client.invalidateQueries({ queryKey: ["project", userId, projectId] })]);
  }
  const authorize = useMutation({ mutationFn: async () => {
    const { data } = await http.post<{ data: { authorizationUrl: string } }>("/github/connect", { projectId });
    const url = new URL(data.data.authorizationUrl);
    if (url.origin !== "https://github.com" || url.pathname !== "/login/oauth/authorize") throw new Error("Invalid authorization URL");
    window.location.assign(url.href);
  }, onError: e => setError(githubError(e)) });
  const connect = useMutation({ mutationFn: async () => {
    const { data } = await http.post<{ data: ProjectGitHubInfo }>(`/projects/${projectId}/github`, { version: projectVersion, installationId, repositoryId, consent: true,
      priorityLabels: { low: "priority:low", medium: "priority:medium", high: "priority:high", urgent: "priority:urgent" }, mappings: [] }, { timeout: 60000 });
    return data.data;
  }, onSuccess: async data => { client.setQueryData(connectionKey, data); setError(null); setNotice("Repository connected."); setConsent(false); await refresh(); },
  onError: e => { setError(githubError(e)); void refresh(); } });
  const disconnect = useMutation({ mutationFn: async () => {
    await http.delete(`/projects/${projectId}/github`, { headers: { "If-Match": `"${projectVersion}"` } });
  }, onSuccess: async () => { setError(null); client.setQueryData(connectionKey, { state: "disconnected" }); setNotice("Repository disconnected."); setRepositoryId(""); setConsent(false); await refresh(); },
  onError: e => { setError(githubError(e)); void refresh(); } });
  if (!isOwner) return <p className="text-sm text-muted-foreground">Only project owners can manage GitHub integrations.</p>;
  const busy = authorize.isPending || connect.isPending || disconnect.isPending;
  const queryError = conn.error || (disconnected && (auth.error || installs.error || repos.error));
  return <section className="rounded-xl border bg-[var(--muted)] p-5 space-y-4 text-sm">
    <div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold flex items-center gap-2"><GitBranch size={18} /> GitHub</h2><p className="mt-1 text-muted-foreground">Connect a repository to synchronize issues and track pull requests.</p></div><span className="capitalize text-xs text-muted-foreground">{disconnected && auth.data?.authorized ? "Authorized · repository required" : conn.data?.state ?? "Unknown"}</span></div>
    {conn.isPending && <p role="status">Checking integration…</p>}
    {queryError && <div role="alert" className="feedback">{githubError(queryError)} <button className="secondary px-3 py-1" onClick={() => { void conn.refetch(); if (disconnected) { void auth.refetch(); if (auth.data?.authorized) void installs.refetch(); if (installationId) void repos.refetch(); } }}>Retry</button></div>}
    {disconnected && !conn.isError && <>
      {auth.isPending && <p role="status">Checking authorization…</p>}
      {auth.data && <div className="flex flex-wrap items-center gap-3"><button className="primary px-4 min-h-10" disabled={busy} onClick={() => { setError(null); authorize.mutate(); }}>{authorize.isPending ? "Redirecting…" : auth.data.authorized ? "Reauthorize GitHub" : "Authorize GitHub"}</button>{auth.data.authorized && <span>Authorized as {auth.data.login}</span>}</div>}
      {auth.data?.authorized && <form className="space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); if (consent && installationId && repositoryId && !busy && !repos.isError) { setError(null); setNotice(null); connect.mutate(); } }}>
        <p className="text-muted-foreground">Install the app on your GitHub account if you have not already done so.</p>
        <a href={auth.data.installationUrl ?? "https://github.com/apps/issueflow-integration/installations/new"} target="_blank" rel="noreferrer" className="text-primary hover:underline">Install or manage GitHub App <ExternalLink size={12} className="inline" /></a>
        <button type="button" className="secondary ml-3 px-3 py-1" onClick={() => { void installs.refetch(); if (installationId) void repos.refetch(); }}>Refresh repositories</button>
        <label className="block" htmlFor="github-installation">GitHub account<WorkspaceSelect id="github-installation" className="entry mt-1" value={installationId} disabled={busy || (installs.isFetching && !installs.data)} onChange={e => { setInstallationId(e.target.value); setRepositoryId(""); setConsent(false); }}><option value="">{installs.isFetching ? "Loading accounts…" : "Select account"}</option>{installs.data?.map(i => <option key={i.id} value={i.id}>{i.login}</option>)}</WorkspaceSelect></label>
        {installs.data?.length === 0 && <p>No installations found. Install the app and refresh.</p>}
        <label className="block" htmlFor="github-repository">Repository<WorkspaceSelect id="github-repository" className="entry mt-1" value={repositoryId} disabled={busy || !installationId || (repos.isFetching && !repos.data)} onChange={e => { setRepositoryId(e.target.value); setConsent(false); }}><option value="">{repos.isFetching && !repos.data ? "Loading repositories…" : "Select repository"}</option>{repos.data?.map(r => <option key={r.id} value={r.id}>{r.name} ({r.visibility})</option>)}</WorkspaceSelect></label>
        {installationId && repos.isFetching && <p role="status">Fetching repositories from GitHub…</p>}
        {repos.data?.length === 0 && <p>No accessible repositories. Check installation permissions.</p>}
        <label className="flex gap-2 items-start"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> I authorize sharing issue titles, descriptions, status and priority with this repository.</label>
        <button className="primary px-4 min-h-10" disabled={busy || !consent || !repositoryId || !repos.data?.some(r => r.id === repositoryId) || !!queryError}>{connect.isPending ? "Connecting…" : "Connect repository"}</button>
      </form>}
    </>}
    {conn.data && !disconnected && !conn.isError && <div className="space-y-3"><p>Repository: <strong>{conn.data.repositoryName}</strong> ({conn.data.visibility})</p>{conn.data.lastError && <p role="alert" className="feedback">{conn.data.lastError}</p>}<button className="secondary px-4 min-h-10" disabled={busy} onClick={() => { if (window.confirm("Disconnect this repository? Existing GitHub issues will not be deleted.")) { setError(null); disconnect.mutate(); } }}><Unplug size={14} /> {disconnect.isPending ? "Disconnecting…" : "Disconnect"}</button></div>}
    {error && <p role="alert" className="feedback">{error}</p>}{notice && <p role="status" className="text-primary">{notice}</p>}
  </section>;
}
