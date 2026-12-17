import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { ExternalLink, GitBranch, RefreshCw, Unplug } from "lucide-react";
import { z } from "zod";
import { http } from "@/lib/http";

const pullRequestSchema = z.object({
  number: z.number(),
  title: z.string(),
  url: z.string(),
  author: z.string(),
  branch: z.string(),
  state: z.string(),
  mergedAt: z.string().nullable().optional(),
});

const issueGithubSchema = z.object({
  state: z.string(),
  number: z.number().nullable().optional(),
  url: z.string().nullable().optional(),
  lastSyncedAt: z.string().nullable().optional(),
  failure: z.string().nullable().optional(),
  externalState: z.string().nullable().optional(),
  pullRequests: z.array(pullRequestSchema).optional(),
});

const projectGithubSchema = z.object({
  state: z.string(),
  repositoryName: z.string().optional(),
  visibility: z.enum(["public", "private"]).optional(),
  lastError: z.string().nullable().optional(),
});

export function IssueGitHubPanel({ issueId }: { issueId: string }) {
  const client = useQueryClient();
  const [resolution, setResolution] = useState<"local" | "remote">("local");
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const statusQuery = useQuery({
    queryKey: ["issue-github", issueId],
    queryFn: async ({ signal }) => {
      const res = await http.get(`/issues/${issueId}/github`, { signal });
      return issueGithubSchema.parse(res.data.data);
    },
    enabled: Boolean(issueId),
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
  if (!info || info.state === "disconnected" || info.state === "unlinked") {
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
              <select
                id="gh-resolution"
                value={resolution}
                onChange={(e) =>
                  setResolution(e.target.value as "local" | "remote")
                }
                className="h-9 rounded-lg border bg-muted px-2 text-xs text-foreground"
              >
                <option value="local">IssueFlow local</option>
                <option value="remote">GitHub remote</option>
              </select>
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
            {info.pullRequests!.map((pr) => (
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

export function ProjectGitHubSection({
  projectId,
  projectVersion,
  isOwner,
}: {
  projectId: string;
  projectVersion: number;
  isOwner: boolean;
}) {
  const client = useQueryClient();
  const [installationId, setInstallationId] = useState("");
  const [repositoryId, setRepositoryId] = useState("");
  const [consent, setConsent] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const connQuery = useQuery({
    queryKey: ["project-github", projectId],
    queryFn: async ({ signal }) => {
      const res = await http.get(`/projects/${projectId}/github`, { signal });
      return projectGithubSchema.parse(res.data.data);
    },
    enabled: Boolean(projectId) && isOwner,
  });

  const connectMutation = useMutation({
    mutationFn: async (payload: {
      version: number;
      installationId: string;
      repositoryId: string;
      consent: true;
      priorityLabels: {
        low: string;
        medium: string;
        high: string;
        urgent: string;
      };
      mappings: [];
    }) => {
      const res = await http.post(`/projects/${projectId}/github`, payload);
      return projectGithubSchema.parse(res.data.data);
    },
    onSuccess: async () => {
      setErrMsg(null);
      setStatusMsg("GitHub repository connected.");
      setConsent(false);
      await client.invalidateQueries({ queryKey: ["project-github", projectId] });
    },
    onError: (err) => {
      setStatusMsg(null);
      if (isAxiosError(err) && err.response?.status === 503) {
        setErrMsg("GitHub integration is not configured on this server.");
        return;
      }
      setErrMsg(
        "Could not connect repository. Verify installation and repository IDs.",
      );
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: async () => {
      await http.delete(`/projects/${projectId}/github`, {
        headers: { "If-Match": `"${projectVersion}"` },
      });
    },
    onSuccess: async () => {
      setErrMsg(null);
      setStatusMsg("GitHub repository disconnected.");
      await client.invalidateQueries({ queryKey: ["project-github", projectId] });
    },
    onError: () => {
      setErrMsg("Could not disconnect GitHub integration.");
    },
  });

  if (!isOwner || connQuery.isPending) return null;
  const conn = connQuery.data;
  if (!conn) return null;

  function handleConnect(e: FormEvent) {
    e.preventDefault();
    setErrMsg(null);
    setStatusMsg(null);
    if (!consent) {
      setErrMsg("Confirm data sharing consent before connecting.");
      return;
    }
    connectMutation.mutate({
      version: projectVersion,
      installationId: installationId.trim(),
      repositoryId: repositoryId.trim(),
      consent: true,
      priorityLabels: {
        low: "priority:low",
        medium: "priority:medium",
        high: "priority:high",
        urgent: "priority:urgent",
      },
      mappings: [],
    });
  }

  return (
    <section className="rounded-xl border bg-[var(--muted)] p-4 text-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">GitHub integration</h2>
        <span className="rounded bg-[var(--raised)] px-2 py-0.5 font-mono text-xs capitalize text-muted-foreground">
          {conn.state}
        </span>
      </div>

      {conn.lastError && (
        <p role="alert" className="feedback mt-2">
          {conn.lastError}
        </p>
      )}

      {conn.state === "disconnected" ? (
        <form onSubmit={handleConnect} className="mt-3 space-y-3">
          <p className="text-xs text-muted-foreground">
            Connecting shares issue titles, descriptions, status, and priority
            labels with the selected repository. Private repository data requires
            owner authorization.
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="gh-install-id"
                className="mb-1 block text-xs text-muted-foreground"
              >
                Installation ID
              </label>
              <input
                id="gh-install-id"
                type="text"
                required
                value={installationId}
                onChange={(e) => setInstallationId(e.target.value)}
                className="entry pr-3 text-xs"
              />
            </div>
            <div>
              <label
                htmlFor="gh-repo-id"
                className="mb-1 block text-xs text-muted-foreground"
              >
                Repository ID
              </label>
              <input
                id="gh-repo-id"
                type="text"
                required
                value={repositoryId}
                onChange={(e) => setRepositoryId(e.target.value)}
                className="entry pr-3 text-xs"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span>I authorize syncing issue data with this repository.</span>
          </label>
          <button
            type="submit"
            disabled={connectMutation.isPending}
            className="secondary min-h-10 px-3.5 text-xs"
          >
            {connectMutation.isPending
              ? "Connecting..."
              : "Connect repository"}
          </button>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            Repository:{" "}
            <strong className="text-foreground">{conn.repositoryName}</strong> (
            {conn.visibility})
          </span>
          <button
            type="button"
            disabled={disconnectMutation.isPending}
            onClick={() => disconnectMutation.mutate()}
            className="secondary min-h-10 px-3 text-xs"
          >
            <Unplug size={13} aria-hidden />
            <span>
              {disconnectMutation.isPending ? "Disconnecting..." : "Disconnect"}
            </span>
          </button>
        </div>
      )}

      {errMsg && (
        <p role="alert" className="feedback mt-2">
          {errMsg}
        </p>
      )}
      {statusMsg && (
        <p role="status" className="mt-2 text-xs text-primary">
          {statusMsg}
        </p>
      )}
    </section>
  );
}
