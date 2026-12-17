import { GitHubIcon } from "@/components/GitHubIcon";
import { canShowCachedData, invalidateWorkspace } from "@/lib/query-cache";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { FolderKanban, FolderPlus, Settings, Trash2, UserPlus, X } from "lucide-react";
import {
  pageMeta,
  projectDetail,
  projectInput,
  projectSummary,
  type Account,
  type ProjectDetail,
  type ProjectSummary,
} from "@issueflow/shared";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { GitHubProjectAction, ProjectGitHubSection } from "@/features/github/GitHubPanels";
import { http } from "@/lib/http";

type PagedProjects = {
  data: ProjectSummary[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
};

function parsePagedProjects(raw: unknown): PagedProjects {
  const obj = (raw ?? {}) as { data?: unknown; meta?: unknown };
  const rows = Array.isArray(obj.data) ? obj.data : [];
  return {
    data: rows.map((item) => projectSummary.parse(item)),
    meta: pageMeta.parse(obj.meta),
  };
}

function suggestKey(name: string) {
  const cleaned = name
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);
  if (!cleaned) return "";
  const first = /^[A-Z]/.test(cleaned) ? cleaned : "P" + cleaned.slice(0, 7);
  return first.length >= 2 ? first : (first + "1").slice(0, 8);
}

interface ProjectSettingsFormProps {
  project: ProjectDetail;
  projectId: string;
  userId: string;
}

function ProjectSettingsForm({
  project,
  projectId,
  userId,
}: ProjectSettingsFormProps) {
  const client = useQueryClient();
  const [editName, setEditName] = useState(project.name);
  const [editDescription, setEditDescription] = useState(project.description);
  const [editError, setEditError] = useState<string | null>(null);
  const [editNotice, setEditNotice] = useState<string | null>(null);

  const updateMutation = useMutation({
    mutationFn: async (payload: {
      version: number;
      name: string;
      description: string;
    }) => {
      const res = await http.patch(`/projects/${projectId}`, payload);
      return projectDetail.parse(res.data.data);
    },
    onSuccess: async (updated) => {
      setEditError(null);
      setEditNotice("Project details saved.");
      client.setQueryData(["project", userId, projectId], updated);
      invalidateWorkspace(client, userId);
    },
    onError: (err) => {
      setEditNotice(null);
      if (isAxiosError(err) && err.response?.status === 409) {
        setEditError(err.response?.data?.error?.message ?? "Project changed on the server. Refresh and try again.");
        return;
      }
      setEditError("Could not save project changes.");
    },
  });

  function handleEditSubmit(e: FormEvent) {
    e.preventDefault();
    setEditError(null);
    setEditNotice(null);
    updateMutation.mutate({
      version: project.version,
      name: editName.trim(),
      description: editDescription.trim(),
    });
  }

  return (
    <section className="rounded-xl border bg-[var(--muted)] p-4">
      <h2 className="mb-3 text-sm font-semibold">Project settings</h2>
      <form onSubmit={handleEditSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="edit-project-name"
            className="mb-1.5 block text-xs font-medium text-muted-foreground"
          >
            Project name
          </label>
          <input
            id="edit-project-name"
            type="text"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            required
            className="entry pr-3"
          />
        </div>
        <div>
          <label
            htmlFor="edit-project-desc"
            className="mb-1.5 block text-xs font-medium text-muted-foreground"
          >
            Description
          </label>
          <textarea
            id="edit-project-desc"
            rows={3}
            value={editDescription}
            onChange={(e) => setEditDescription(e.target.value)}
            className="w-full rounded-lg border bg-muted p-3 text-sm text-foreground focus:border-primary"
          />
        </div>
        {editError && (
          <p role="alert" className="feedback">
            {editError}
          </p>
        )}
        {editNotice && (
          <p role="status" className="text-xs text-primary">
            {editNotice}
          </p>
        )}
        <button
          type="submit"
          disabled={updateMutation.isPending}
          className="secondary min-h-11 px-4 text-sm"
        >
          {updateMutation.isPending ? "Saving..." : "Save changes"}
        </button>
      </form>
    </section>
  );
}

interface ProjectsViewProps {
  user: Account;
  mode: "directory" | "members" | "integrations";
  signingOut: boolean;
  logoutFailed: boolean;
  onSignOut: () => void;
}

export function ProjectsView({
  user,
  mode,
  signingOut,
  logoutFailed,
  onSignOut,
}: ProjectsViewProps) {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [createDismissed, setCreateDismissed] = useState(false);
  const createOpen = searchParams.get("new") === "1" && !createDismissed;
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [keyEdited, setKeyEdited] = useState(false);
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [memberEmail, setMemberEmail] = useState("");
  const [memberError, setMemberError] = useState<string | null>(null);
  const [memberNotice, setMemberNotice] = useState<string | null>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && createOpen) {
        setCreateDismissed(true);
        setFormError(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [createOpen]);

  const listState = searchParams.get("state") === "trashed" ? "trashed" : searchParams.get("state") === "archived" ? "archived" : "active";
  const listQuery = useQuery<PagedProjects>({
    queryKey: ["projects", user.id, listState],
    queryFn: async ({ signal }) => {
      const res = await http.get(`/projects?state=${listState}&page=1&pageSize=50`, {
        signal,
      });
      return parsePagedProjects(res.data);
    },
    enabled: mode === "directory",
  });

  const detailQuery = useQuery<ProjectDetail>({
    queryKey: ["project", user.id, projectId],
    queryFn: async ({ signal }) => {
      const res = await http.get(`/projects/${projectId}`, { signal });
      return projectDetail.parse(res.data.data);
    },
    enabled: mode !== "directory" && Boolean(projectId),
  });

  const createMutation = useMutation({
    mutationFn: async (payload: {
      name: string;
      key: string;
      description?: string;
    }) => {
      const res = await http.post("/projects", payload);
      return projectDetail.parse(res.data.data);
    },
    onSuccess: async (created) => {
      setCreateDismissed(false);
      setName("");
      setKey("");
      setKeyEdited(false);
      setDescription("");
      setFormError(null);
      searchParams.delete("new");
      setSearchParams(searchParams, { replace: true });
      client.setQueryData(["project", user.id, created.id], created);
      invalidateWorkspace(client, user.id);
      navigate(`/projects/${created.id}/members`);
    },
    onError: (err) => {
      if (isAxiosError(err)) {
        const code = err.response?.data?.error?.code;
        if (code === "PROJECT_NAME_EXISTS") {
          setFormError("You already own a project with this name.");
          return;
        }
        if (code === "PROJECT_KEY_EXISTS" || err.response?.status === 409) {
          setFormError("That project key already exists. Choose another key.");
          return;
        }
        if (err.response?.status === 400) {
          setFormError(
            "Enter a project name (2-80 chars) and valid key (2-8 uppercase letters/digits starting with a letter).",
          );
          return;
        }
      }
      setFormError(
        "Could not create project. Check your connection and try again.",
      );
    },
  });

  const addMemberMutation = useMutation({
    mutationFn: async (payload: { email: string; version: number }) => {
      await http.post(`/projects/${projectId}/members`, payload);
      const refreshed = await http.get(`/projects/${projectId}`);
      return projectDetail.parse(refreshed.data.data);
    },
    onSuccess: async (refreshed) => {
      setMemberEmail("");
      setMemberError(null);
      setMemberNotice("Teammate added to project.");
      client.setQueryData(["project", user.id, projectId], refreshed);
      invalidateWorkspace(client, user.id);
    },
    onError: (err) => {
      setMemberNotice(null);
      if (isAxiosError(err)) {
        const status = err.response?.status;
        const code = err.response?.data?.error?.code;
        if (status === 404 || code === "ACCOUNT_NOT_FOUND") {
          setMemberError(
            "No account found with that email. They must register first.",
          );
          return;
        }
        if (code === "MEMBER_EXISTS") {
          setMemberError("That account is already on this project.");
          return;
        }
        if (status === 409) {
          void detailQuery.refetch();
          setMemberError("Project membership changed. Review the refreshed roster and try again.");
          return;
        }
        if (status === 429) {
          setMemberError(
            "Too many member lookups. Please wait and try again.",
          );
          return;
        }
      }
      setMemberError("Could not add member. Check the email and try again.");
    },
  });

  const [deleteKey, setDeleteKey] = useState("");
  const lifecycle = useMutation({
    mutationFn: async ({ project, action }: { project: ProjectDetail; action: "delete" | "restore" }) => {
      const url = `/projects/${project.id}`;
      if (action === "delete") {
        const archived = project.state === "active" ? projectDetail.parse((await http.post(`${url}/archive`, { version: project.version })).data.data) : project;
        await http.delete(url, { headers: { "If-Match": `"${archived.version}"` }, data: { key: deleteKey } });
      } else await http.post(`${url}/${action}`, { version: project.version });
    },
    onSuccess: () => { setDeleteKey(""); invalidateWorkspace(client, user.id); navigate("/projects"); },
    onError: () => { void detailQuery.refetch(); invalidateWorkspace(client, user.id); },
  });
  const removeMember = useMutation({
    mutationFn: async ({ id, project }: { id: string; project: ProjectDetail }) => {
      await http.delete(`/projects/${project.id}/members/${id}`, { headers: { "If-Match": `"${project.version}"` } });
    },
    onSuccess: () => { setMemberError(null); setMemberNotice("Teammate removed."); invalidateWorkspace(client, user.id); },
    onError: err => { setMemberError(isAxiosError(err) ? err.response?.data?.error?.message ?? "Could not remove teammate." : "Could not remove teammate."); void detailQuery.refetch(); },
  });

  function openCreateModal() {
    setCreateDismissed(false);
    setFormError(null);
    const next = new URLSearchParams(searchParams);
    next.set("new", "1");
    setSearchParams(next, { replace: true });
  }

  function closeCreateModal() {
    setCreateDismissed(true);
    setFormError(null);
    const next = new URLSearchParams(searchParams);
    next.delete("new");
    setSearchParams(next, { replace: true });
  }

  function handleNameChange(value: string) {
    setName(value);
    if (!keyEdited) setKey(suggestKey(value));
  }

  function handleCreateSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const parsed = projectInput.safeParse({
      name: name.trim(),
      key: key.trim().toUpperCase(),
      description: description.trim() ? description.trim() : undefined,
    });
    if (!parsed.success) {
      setFormError(
        "Enter a name (2-80 characters) and a key starting with a letter (2-8 uppercase letters or digits).",
      );
      return;
    }
    createMutation.mutate(parsed.data);
  }

  function handleAddMember(e: FormEvent) {
    e.preventDefault();
    if (!detailQuery.data) return;
    setMemberError(null);
    setMemberNotice(null);
    addMemberMutation.mutate({
      email: memberEmail.trim().toLowerCase(),
      version: detailQuery.data.version,
    });
  }

  const createModal = createOpen && (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-project-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
    >
      <div className="w-full max-w-md rounded-xl border bg-[var(--raised)] p-6 text-foreground shadow-xl">
        <div className="flex items-center justify-between">
          <h2 id="create-project-title" className="text-lg font-semibold">
            New project
          </h2>
          <button
            type="button"
            onClick={closeCreateModal}
            aria-label="Close modal"
            className="grid size-11 place-items-center rounded-lg text-muted-foreground hover:bg-[var(--interactive)] hover:text-foreground"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="project-name" className="mb-1.5 block font-medium">
              Project name
            </label>
            <input
              id="project-name"
              type="text"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="Checkout"
              required
              className="entry pr-3"
            />
          </div>
          <div>
            <label htmlFor="project-key" className="mb-1.5 block font-medium">
              Project key
            </label>
            <input
              id="project-key"
              type="text"
              value={key}
              onChange={(e) => {
                setKeyEdited(true);
                setKey(e.target.value.toUpperCase());
              }}
              placeholder="CHK"
              required
              className="entry pr-3 font-mono uppercase"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Preview: <span className="font-mono">{key || "KEY"}-1</span>{" "}
              (immutable after creation)
            </p>
          </div>
          <div>
            <label
              htmlFor="project-description"
              className="mb-1.5 block font-medium"
            >
              Description (optional)
            </label>
            <textarea
              id="project-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short project summary"
              className="w-full rounded-lg border bg-muted p-3 text-sm text-foreground focus:border-primary"
            />
          </div>
          {formError && (
            <p role="alert" className="feedback">
              {formError}
            </p>
          )}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeCreateModal}
              className="secondary min-h-11 px-4 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="primary min-h-11 px-4 text-sm"
            >
              {createMutation.isPending ? "Creating..." : "Create project"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  if (mode !== "directory") {
    const project = detailQuery.data;
    const isOwner = project?.viewerRole === "owner";

    return (
      <WorkspaceShell
        user={user}
        title={project ? `${project.name} · ${mode === "integrations" ? "Integrations" : "Members"}` : "Project members"}
        signingOut={signingOut}
        logoutFailed={logoutFailed}
        onSignOut={onSignOut}
        headerActions={
          <div className="flex items-center gap-2">
            {projectId && (
              <Link
                to={`/projects/${projectId}/issues`}
                className="secondary min-h-11 px-3.5 text-sm"
              >
                Issues
              </Link>
            )}
            <Link to="/projects" className="secondary min-h-11 px-3.5 text-sm">
              All projects
            </Link>
          </div>
        }
      >
        {detailQuery.isPending ? (
          <div
            aria-busy="true"
            className="h-48 rounded-xl border bg-[var(--muted)]"
          />
        ) : !project || (detailQuery.isError && !canShowCachedData(project, detailQuery.error)) ? (
          <section className="rounded-xl border bg-[var(--muted)] p-6">
            <h2 className="text-base font-semibold">Project unavailable</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              This project does not exist or you do not have access to it.
            </p>
            <Link
              to="/projects"
              className="primary mt-4 inline-flex px-4 text-sm"
            >
              Back to projects
            </Link>
          </section>
        ) : (
          <div className="space-y-6">
            <section className="rounded-xl border bg-[var(--muted)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-xs text-muted-foreground">
                    {project.key}
                  </span>
                  <h2 className="text-lg font-semibold">{project.name}</h2>
                  {project.description && (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {project.description}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {isOwner && mode !== "integrations" && <GitHubProjectAction projectId={project.id} userId={user.id} />}
                  <span className="rounded-lg border bg-[var(--raised)] px-3 py-1 text-xs font-medium capitalize text-muted-foreground">{project.viewerRole}</span>
                </div>
              </div>
            </section>

            <nav aria-label="Project settings navigation" className="flex flex-wrap gap-2 border-b pb-3">
              <Link aria-current={mode === "members" ? "page" : undefined} className={mode !== "integrations" ? "secondary px-3 text-sm text-foreground" : "px-3 inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"} to={`/projects/${projectId}/members`}><Settings size={16} aria-hidden /> Members &amp; settings</Link>
              <Link aria-current={mode === "integrations" ? "page" : undefined} className={mode === "integrations" ? "primary px-3 text-sm" : "secondary px-3 text-sm text-primary"} to={`/projects/${projectId}/integrations`}><GitHubIcon size={16} aria-hidden /> GitHub integrations</Link>
            </nav>
            {mode === "integrations" ? <ProjectGitHubSection key={project.id} projectId={project.id} projectVersion={project.version} isOwner={isOwner} userId={user.id} /> : <>
            <section className="rounded-xl border bg-[var(--muted)] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold">
                  Project members ({project.memberCount})
                </h2>
              </div>
              <p className="mb-3 text-sm text-muted-foreground">Add registered teammates by email so they can access this project and receive issue assignments.</p>
              <ul className="divide-y">
                {project.members.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <span className="font-medium text-foreground">{m.name}</span>
                    <span className="rounded bg-[var(--raised)] px-2 py-0.5 text-xs capitalize text-muted-foreground">
                      {m.role}
                    </span>
                    {isOwner && project.state === "active" && m.role !== "owner" && <button className="secondary px-3 text-xs" disabled={removeMember.isPending || addMemberMutation.isPending} onClick={() => { if (window.confirm(`Remove ${m.name} from this project?`)) removeMember.mutate({ id: m.id, project }); }}>Remove</button>}
                  </li>
                ))}
              </ul>

              {isOwner && project.state === "active" && (
                <form
                  onSubmit={handleAddMember}
                  className="mt-4 flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-end"
                >
                  <div className="flex-1">
                    <label
                      htmlFor="member-email"
                      className="mb-1.5 block text-xs font-medium text-muted-foreground"
                    >
                      Add teammate by registered email
                    </label>
                    <input
                      id="member-email"
                      type="email"
                      value={memberEmail}
                      onChange={(e) => setMemberEmail(e.target.value)}
                      placeholder="teammate@example.org"
                      required
                      className="entry pr-3"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={addMemberMutation.isPending}
                    className="primary min-h-11 px-4 text-sm"
                  >
                    <UserPlus size={15} aria-hidden />
                    <span>
                      {addMemberMutation.isPending ? "Adding..." : "Add member"}
                    </span>
                  </button>
                </form>
              )}
              {memberError && (
                <p role="alert" className="feedback mt-2">
                  {memberError}
                </p>
              )}
              {memberNotice && (
                <p role="status" className="mt-2 text-xs text-primary">
                  {memberNotice}
                </p>
              )}
            </section>

            {isOwner && projectId && project.state === "active" && (
              <ProjectSettingsForm
                key={`${project.id}-${project.version}`}
                project={project}
                projectId={projectId}
                userId={user.id}
              />
            )}
            {isOwner && <section className="rounded-xl border border-red-500/40 p-4 space-y-3">
              <h2 className="font-semibold text-red-400">Project lifecycle</h2>
              {project.state !== "trashed" && <>
                <p className="text-sm text-muted-foreground">Delete moves this project to trash and preserves its data. Disconnect GitHub first. Type {project.key} to confirm.</p>
                <input aria-label="Confirm project key" className="entry" value={deleteKey} onChange={e => setDeleteKey(e.target.value)} placeholder={project.key} />
                <button className="secondary px-3 text-red-400" disabled={deleteKey !== project.key || lifecycle.isPending} onClick={() => lifecycle.mutate({ project, action: "delete" })}><Trash2 size={15} /> Delete project</button>
              </>}
              {project.state !== "active" && <button className="secondary px-3" disabled={lifecycle.isPending} onClick={() => lifecycle.mutate({ project, action: "restore" })}>Restore project</button>}
              {lifecycle.isError && <p role="alert" className="feedback">{isAxiosError(lifecycle.error) ? lifecycle.error.response?.data?.error?.message ?? "Project action failed." : "Project action failed."}</p>}
            </section>}
            </>}
          </div>
        )}
      </WorkspaceShell>
    );
  }

  const projects = listQuery.data?.data ?? [];

  return (
    <WorkspaceShell
      user={user}
      title="Projects"
      signingOut={signingOut}
      logoutFailed={logoutFailed}
      onSignOut={onSignOut}
      headerActions={
        <button
          type="button"
          onClick={openCreateModal}
          className="primary min-h-11 px-4 text-sm"
        >
          <FolderPlus size={15} aria-hidden />
          <span>New project</span>
        </button>
      }
    >
      {createModal}
      <nav className="flex gap-3 mb-4" aria-label="Project status">{(["active", "archived", "trashed"] as const).map(state => <Link key={state} className={listState === state ? "primary px-3" : "secondary px-3"} to={`/projects?state=${state}`}>{state === "trashed" ? "Trash" : state === "active" ? "Active" : "Archived"}</Link>)}</nav>

      {listQuery.isPending ? (
        <div aria-busy="true" className="space-y-3">
          {[0, 1, 2].map((n) => (
            <div
              key={n}
              className="h-16 rounded-xl border bg-[var(--muted)] p-4"
            />
          ))}
        </div>
      ) : listQuery.isError && !canShowCachedData(listQuery.data, listQuery.error) ? (
        <section className="rounded-xl border bg-[var(--muted)] p-6">
          <h2 className="text-base font-semibold">Couldn&apos;t load projects</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Check your connection and try again.
          </p>
          <button
            type="button"
            onClick={() => void listQuery.refetch()}
            className="primary mt-4"
          >
            Retry
          </button>
        </section>
      ) : projects.length === 0 ? (
        <section className="rounded-xl border bg-[var(--muted)] p-6 text-center">
          <h2 className="text-base font-semibold">No projects yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Create your first project to start tracking issues with your team.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="primary mt-4"
          >
            Create your first project
          </button>
        </section>
      ) : (
        <div className="workspace-project-table-wrap">
          <table className="workspace-project-table">
            <thead><tr><th>Project</th><th>Identifier</th><th>Lead</th><th>Members</th><th>Your role</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{projects.map((p: ProjectSummary) => (
              <tr key={p.id}>
                <td><Link className="workspace-project-name" to={`/projects/${p.id}/issues`}><span className="workspace-project-icon"><FolderKanban size={16} aria-hidden /></span>{p.name}</Link></td>
                <td className="text-muted-foreground">{p.key}</td>
                <td><span className="workspace-person"><span className="workspace-mini-avatar" aria-hidden>{p.owner.name.slice(0, 1).toUpperCase()}</span>{p.owner.name}</span></td>
                <td>{p.memberCount}</td><td className="capitalize">{p.viewerRole}</td>
                <td><div className="flex flex-wrap gap-3"><Link to={`/projects/${p.id}/members`} className="secondary px-3"><Settings size={15} /> Project settings</Link>{p.viewerRole === "owner" && <Link to={`/projects/${p.id}/integrations`} className="inline-flex items-center gap-1.5 text-primary hover:underline"><GitHubIcon size={15} aria-hidden /> GitHub</Link>}<Link to={`/projects/${p.id}/issues`} className="workspace-text-action">Open issues ›</Link></div></td>
              </tr>
            ))}</tbody>
          </table>
          <div className="workspace-table-footer">{projects.length} {projects.length === 1 ? "project" : "projects"}</div>
        </div>
      )}
    </WorkspaceShell>
  );
}
