import { canShowCachedData, invalidateWorkspace } from "@/lib/query-cache";
import { WorkspaceSelect } from "@/components/WorkspaceSelect";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import {
  Check,
  Bell,
  Circle,
  CircleCheck,
  CircleDashed,
  Columns3,
  MessageSquare,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import {
  activity,
  commentInput,
  issueDetail,
  issueInput,
  issuePatch,
  issueSummary,
  label,
  pageMeta,
  priority,
  projectDetail,
  type Account,
  type Activity,
  type IssueDetail,
  type IssueSummary,
} from "@issueflow/shared";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { GitHubProjectAction, IssueGitHubPanel } from "@/features/github/GitHubPanels";
import { http } from "@/lib/http";

type LabelItem = { id: string; name: string; color: "lime" | "blue" | "amber" | "violet" };

type PageMetaInfo = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

type PagedIssues = { data: IssueSummary[]; meta: PageMetaInfo };
type PagedActivities = { data: Activity[]; meta: PageMetaInfo };

type CommentItem = {
  id: string;
  issueId: string;
  author: { id: string; name: string };
  body: string | null;
  version: number;
  editedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
};

type PagedComments = { data: CommentItem[]; meta: PageMetaInfo };

type NotificationItem = {
  id: string;
  projectId: string;
  issueId: string | null;
  sourceEventId: string;
  type: string;
  readAt: string | null;
  createdAt: string;
};

type PagedNotifications = {
  data: NotificationItem[];
  unreadTotal: number;
  meta: PageMetaInfo;
};

function parseCommentItem(raw: unknown): CommentItem {
  const c = (raw ?? {}) as Record<string, unknown>;
  const authorObj = (c.author ?? {}) as Record<string, unknown>;
  return {
    id: String(c.id ?? ""),
    issueId: String(c.issueId ?? ""),
    author: {
      id: String(authorObj.id ?? ""),
      name: String(authorObj.name ?? ""),
    },
    body: typeof c.body === "string" ? c.body : null,
    version: Number(c.version ?? 1),
    editedAt: typeof c.editedAt === "string" ? c.editedAt : null,
    deletedAt: typeof c.deletedAt === "string" ? c.deletedAt : null,
    createdAt: String(c.createdAt ?? ""),
  };
}

function parseNotificationItem(raw: unknown): NotificationItem {
  const n = (raw ?? {}) as Record<string, unknown>;
  return {
    id: String(n.id ?? ""),
    projectId: String(n.projectId ?? ""),
    issueId: typeof n.issueId === "string" ? n.issueId : null,
    sourceEventId: String(n.sourceEventId ?? ""),
    type: String(n.type ?? ""),
    readAt: typeof n.readAt === "string" ? n.readAt : null,
    createdAt: String(n.createdAt ?? ""),
  };
}

type Mode =
  | "project-issues"
  | "project-activity"
  | "my-issues"
  | "issue-detail"
  | "notifications";

interface IssuesWorkspaceProps {
  user: Account;
  mode: Mode;
  signingOut: boolean;
  logoutFailed: boolean;
  onSignOut: () => void;
}

const STATUS_LABEL: Record<string, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};

const PRIORITY_LABEL: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

interface IssueEditorBodyProps {
  issue: IssueDetail;
  user: Account;
  projectId?: string;
  mode: Mode;
  standalone: boolean;
  members: { id: string; name: string; role: string }[];
  onCloseDrawer: () => void;
  onDirtyChange: (dirty: boolean) => void;
}

function IssueEditorBody({
  issue: d,
  user,
  projectId,
  mode,
  standalone,
  members,
  onCloseDrawer,
  onDirtyChange,
}: IssueEditorBodyProps) {
  const navigate = useNavigate();
  const client = useQueryClient();

  const [editTitle, setEditTitle] = useState(d.title);
  const [editDesc, setEditDesc] = useState(d.description);
  const [editStatus, setEditStatus] = useState<"todo" | "in_progress" | "done">(
    d.status,
  );
  const [editPriority, setEditPriority] = useState<
    "low" | "medium" | "high" | "urgent"
  >(d.priority);
  const [editAssigneeId, setEditAssigneeId] = useState<string>(
    d.assignee?.id ?? "",
  );
  const [editDueDate, setEditDueDate] = useState<string>(d.dueDate ?? "");
  const [editLabelIds, setEditLabelIds] = useState<string[]>(
    d.labels.map((l) => l.id),
  );
  const [editing, setEditing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const [commentBody, setCommentBody] = useState("");
  const [commentError, setCommentError] = useState<string | null>(null);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentBody, setEditingCommentBody] = useState("");

  function markDirty() {
    setDirty(true);
    onDirtyChange(true);
  }

  function resetDraft() {
    setEditTitle(d.title);
    setEditDesc(d.description);
    setEditStatus(d.status);
    setEditPriority(d.priority);
    setEditAssigneeId(d.assignee?.id ?? "");
    setEditDueDate(d.dueDate ?? "");
    setEditLabelIds(d.labels.map((l) => l.id));
    setDirty(false);
    onDirtyChange(false);
  }

  const issueActivityQuery = useQuery<PagedActivities>({
    queryKey: ["issue-activity", user.id, d.id],
    queryFn: async ({ signal }) => {
      const res = await http.get(`/issues/${d.id}/activity?page=1&pageSize=20`, {
        signal,
      });
      const raw = Array.isArray(res.data?.data) ? res.data.data : [];
      return {
        data: raw.map((item: unknown) => activity.parse(item)),
        meta: pageMeta.parse(res.data?.meta),
      };
    },
  });

  const commentsQuery = useQuery<PagedComments>({
    queryKey: ["issue-comments", user.id, d.id],
    queryFn: async ({ signal }) => {
      const res = await http.get(`/issues/${d.id}/comments?page=1&pageSize=50`, {
        signal,
      });
      const raw = Array.isArray(res.data?.data) ? res.data.data : [];
      return {
        data: raw.map((item: unknown) => parseCommentItem(item)),
        meta: pageMeta.parse(res.data?.meta),
      };
    },
  });

  const patchIssueMutation = useMutation({
    mutationFn: async (payload: {
      version: number;
      title: string;
      description: string;
      status: "todo" | "in_progress" | "done";
      priority: "low" | "medium" | "high" | "urgent";
      assigneeId: string | null;
      dueDate: string | null;
      labelIds: string[];
    }) => {
      const res = await http.patch(`/issues/${d.id}`, payload);
      return issueDetail.parse(res.data.data);
    },
    onSuccess: async (updated) => {
      setSaveError(null);
      setSaveNotice("Changes saved.");
      setEditing(false);
      setDirty(false);
      onDirtyChange(false);
      client.setQueryData(["issue-detail", user.id, d.id], updated);
      invalidateWorkspace(client, user.id);
      await client.invalidateQueries({
        queryKey: ["issue-activity", user.id, d.id],
      });
      await client.invalidateQueries({ queryKey: ["notifications", user.id] });
    },
    onError: (err) => {
      setSaveNotice(null);
      if (isAxiosError(err)) {
        const status = err.response?.status;
        const code = err.response?.data?.error?.code;
        if (status === 409 || code === "VERSION_CONFLICT") {
          setSaveError(
            "This issue was modified elsewhere. Refresh to load the latest version and reapply your draft.",
          );
          return;
        }
        if (status === 400 || code === "INVALID_ASSIGNEE") {
          setSaveError("Invalid assignee or field value.");
          return;
        }
      }
      setSaveError("Could not save changes.");
    },
  });

  const deleteIssueMutation = useMutation({
    mutationFn: async (currentVersion: number) => {
      await http.delete(`/issues/${d.id}`, {
        headers: { "If-Match": `"${currentVersion}"` },
      });
    },
    onSuccess: async () => {
      setDeleteConfirm(false);
      onDirtyChange(false);
      onCloseDrawer();
      invalidateWorkspace(client, user.id);
      if (mode === "issue-detail" && projectId) {
        navigate(`/projects/${projectId}/issues`, { replace: true });
      } else if (mode === "issue-detail") {
        navigate("/my-issues", { replace: true });
      }
    },
    onError: (err) => {
      if (isAxiosError(err) && err.response?.status === 403) {
        setSaveError("Only the project owner can delete an issue.");
        return;
      }
      if (isAxiosError(err) && err.response?.status === 409) {
        setSaveError("Issue version changed. Refresh and try again.");
        return;
      }
      setSaveError("Could not delete issue.");
    },
  });

  const createCommentMutation = useMutation({
    mutationFn: async (body: string) => {
      const res = await http.post(`/issues/${d.id}/comments`, { body });
      return parseCommentItem(res.data?.data);
    },
    onSuccess: async () => {
      setCommentBody("");
      setCommentError(null);
      await client.invalidateQueries({
        queryKey: ["issue-comments", user.id, d.id],
      });
      await client.invalidateQueries({
        queryKey: ["issue-activity", user.id, d.id],
      });
    },
    onError: () => {
      setCommentError("Could not post comment. Check your input and try again.");
    },
  });

  const editCommentMutation = useMutation({
    mutationFn: async (payload: {
      commentId: string;
      body: string;
      version: number;
    }) => {
      const res = await http.patch(
        `/issues/${d.id}/comments/${payload.commentId}`,
        { body: payload.body, version: payload.version },
      );
      return parseCommentItem(res.data?.data);
    },
    onSuccess: async () => {
      setEditingCommentId(null);
      setEditingCommentBody("");
      await client.invalidateQueries({
        queryKey: ["issue-comments", user.id, d.id],
      });
    },
  });

  const deleteCommentMutation = useMutation({
    mutationFn: async (payload: { commentId: string; version: number }) => {
      await http.delete(`/issues/${d.id}/comments/${payload.commentId}`, {
        headers: { "If-Match": `"${payload.version}"` },
      });
    },
    onSuccess: async () => {
      await client.invalidateQueries({
        queryKey: ["issue-comments", user.id, d.id],
      });
    },
  });

  function handleSaveIssue(e: FormEvent) {
    e.preventDefault();
    if (!editing || !d.permissions.canEdit || !dirty || patchIssueMutation.isPending) return;
    setSaveError(null);
    setSaveNotice(null);
    const parsed = issuePatch.safeParse({
      version: d.version,
      title: editTitle.trim(),
      description: editDesc,
      status: editStatus,
      priority: editPriority,
      assigneeId: editAssigneeId ? editAssigneeId : null,
      dueDate: editDueDate ? editDueDate : null,
      labelIds: editLabelIds,
    });
    if (!parsed.success) {
      setSaveError("Check title (3-160 chars) and field values.");
      return;
    }
    patchIssueMutation.mutate({
      version: d.version,
      title: editTitle.trim(),
      description: editDesc,
      status: editStatus,
      priority: editPriority,
      assigneeId: editAssigneeId ? editAssigneeId : null,
      dueDate: editDueDate ? editDueDate : null,
      labelIds: editLabelIds,
    });
  }

  function handleAddComment(e: FormEvent) {
    e.preventDefault();
    setCommentError(null);
    const parsed = commentInput.safeParse({ body: commentBody.trim() });
    if (!parsed.success) {
      setCommentError("Comment must be 1 to 2,000 characters.");
      return;
    }
    createCommentMutation.mutate(parsed.data.body);
  }

  const issueProjectId = d.project.id;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3 border-b pb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-medium text-primary">
              {d.key}
            </span>
            <span className="rounded bg-[var(--raised)] px-2 py-0.5 text-xs text-muted-foreground">
              {STATUS_LABEL[d.status] ?? d.status}
            </span>
            <span className="text-xs text-muted-foreground">
              {d.project.name}
            </span>
          </div>

        </div>
        <div className="flex items-center gap-1">
          {d.permissions.canEdit && !editing && (
            <button type="button" title="Edit issue" aria-label="Edit issue" className="secondary grid size-9 place-items-center" onClick={() => { resetDraft(); setSaveError(null); setSaveNotice(null); setEditing(true); }}><Pencil size={15} /></button>
          )}
        {!standalone && (
          <button
            type="button"
            onClick={onCloseDrawer}
            aria-label="Close issue drawer"
            className="grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-[var(--interactive)] hover:text-foreground"
          >
            <X size={18} />
          </button>
        )}
        </div>
      </div>

      <form onSubmit={handleSaveIssue} onKeyDown={e => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && dirty && !patchIssueMutation.isPending && d.permissions.canEdit) { e.preventDefault(); e.currentTarget.requestSubmit(); } }} className="workspace-editor space-y-4">
        {editing ? <>
        <div>
          <label
            htmlFor="detail-title"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Title
          </label>
          <input
            id="detail-title"
            type="text"
            value={editTitle}
            disabled={!d.permissions.canEdit || patchIssueMutation.isPending}
            onChange={(e) => {
              setEditTitle(e.target.value);
              markDirty();
            }}
            className="workspace-editor-title"
          />
        </div>

        <div>
          <label
            htmlFor="detail-desc"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Description
          </label>
          <textarea
            id="detail-desc"
            rows={3}
            value={editDesc}
            disabled={!d.permissions.canEdit || patchIssueMutation.isPending}
            onChange={(e) => {
              setEditDesc(e.target.value);
              markDirty();
            }}
            className="workspace-editor-description"
          />
        </div>

        <div className="workspace-properties"><h3>Properties</h3>
          <div>
            <label
              htmlFor="detail-status"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Status
            </label>
            <WorkspaceSelect
              id="detail-status"
              value={editStatus}
              disabled={!d.permissions.canEdit || patchIssueMutation.isPending}
              onChange={(e) => {
                setEditStatus(
                  e.target.value as "todo" | "in_progress" | "done",
                );
                markDirty();
              }}
              className="entry pr-3"
            >
              <option value="todo">To do</option>
              <option value="in_progress">In progress</option>
              <option value="done">Done</option>
            </WorkspaceSelect>
          </div>

          <div>
            <label
              htmlFor="detail-priority"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Priority
            </label>
            <WorkspaceSelect
              id="detail-priority"
              value={editPriority}
              disabled={!d.permissions.canEdit || patchIssueMutation.isPending}
              onChange={(e) => {
                setEditPriority(
                  e.target.value as "low" | "medium" | "high" | "urgent",
                );
                markDirty();
              }}
              className="entry pr-3"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </WorkspaceSelect>
          </div>

          <div>
            <label
              htmlFor="detail-assignee"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Assignee
            </label>
            <WorkspaceSelect
              id="detail-assignee"
              value={editAssigneeId}
              disabled={!d.permissions.canEdit || patchIssueMutation.isPending}
              onChange={(e) => {
                setEditAssigneeId(e.target.value);
                markDirty();
              }}
              className="entry pr-3"
            >
              <option value="">Unassigned</option>
              {d.assignee &&
                !members.some((m) => m.id === d.assignee!.id) && (
                  <option value={d.assignee.id}>{d.assignee.name}</option>
                )}
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </WorkspaceSelect>
          </div>

          <div>
            <label
              htmlFor="detail-due"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Due date
            </label>
            <input
              id="detail-due"
              type="date"
              value={editDueDate}
              disabled={!d.permissions.canEdit || patchIssueMutation.isPending}
              onChange={(e) => {
                setEditDueDate(e.target.value);
                markDirty();
              }}
              className="entry pr-3"
            />
          </div>
        </div>

        </> : <>
          <h2 className="break-words text-xl font-semibold">{d.title}</h2>
          <p className="whitespace-pre-wrap break-words text-sm">{d.description || "No description"}</p>
          <div className="workspace-properties"><h3>Properties</h3>
            <div><span className="text-xs text-muted-foreground">Status</span><span className="text-sm">{STATUS_LABEL[d.status]}</span></div>
            <div><span className="text-xs text-muted-foreground">Priority</span><span className="text-sm">{PRIORITY_LABEL[d.priority]}</span></div>
            <div><span className="text-xs text-muted-foreground">Assignee</span><span className="text-sm">{d.assignee?.name ?? "Unassigned"}</span></div>
            <div><span className="text-xs text-muted-foreground">Due date</span><span className="text-sm">{d.dueDate ?? "No due date"}</span></div>
          </div>
        </>}

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>Reporter: {d.reporter.name}</span>
          <Link
            to={`/issues/${d.id}`}
            onClick={onCloseDrawer}
            className="text-primary hover:underline"
          >
            Open full link
          </Link>
        </div>

        {saveError && (
          <p role="alert" className="feedback">
            {saveError}
          </p>
        )}
        {saveNotice && (
          <p role="status" className="text-xs text-primary">
            {saveNotice}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <div className="flex items-center gap-2">
            {editing && d.permissions.canEdit && (
              <button
                type="submit"
                disabled={!dirty || patchIssueMutation.isPending}
                className="primary min-h-10 px-4 text-xs"
              >
                {patchIssueMutation.isPending ? "Saving..." : "Save changes"}
              </button>
            )}
            {editing && (
              <button
                type="button"
                disabled={patchIssueMutation.isPending}
                onClick={() => { resetDraft(); setSaveError(null); setEditing(false); }}
                className="secondary min-h-10 px-3 text-xs"
              >
                Cancel
              </button>
            )}
          </div>

          {!editing && d.permissions.canDelete && (
            <div>
              {!deleteConfirm ? (
                <details className="relative">
                  <summary className="secondary cursor-pointer list-none px-3 py-2 text-xs" aria-label="Issue actions">•••</summary>
                <button
                  type="button"
                  onClick={() => setDeleteConfirm(true)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--destructive)]/50 px-3 text-xs font-medium text-[var(--destructive)] hover:bg-[var(--destructive)]/10"
                >
                  <Trash2 size={14} aria-hidden />
                  <span>Delete</span>
                </button>
                </details>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[var(--destructive)]">
                    Delete {d.key}?
                  </span>
                  <button
                    type="button"
                    disabled={deleteIssueMutation.isPending}
                    onClick={() => deleteIssueMutation.mutate(d.version)}
                    className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-[var(--destructive)] px-3 text-xs font-medium text-black"
                  >
                    <RotateCcw size={13} aria-hidden />
                    <span>Confirm</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteConfirm(false)}
                    className="secondary min-h-10 px-2.5 text-xs"
                  >
                    Keep
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </form>

      <section aria-label="Comments" className="space-y-3 border-t pt-4">
        <div className="flex items-center gap-2">
          <MessageSquare
            size={15}
            aria-hidden
            className="text-muted-foreground"
          />
          <h3 className="text-sm font-semibold">
            Comments ({commentsQuery.data?.data.length ?? 0})
          </h3>
        </div>

        <form onSubmit={handleAddComment} className="space-y-2">
          <label htmlFor="new-comment" className="sr-only">
            Add a comment
          </label>
          <textarea
            id="new-comment"
            rows={2}
            value={commentBody}
            onChange={(e) => setCommentBody(e.target.value)}
            placeholder="Write a comment..."
            className="w-full rounded-lg border bg-muted p-2.5 text-sm text-foreground focus:border-primary"
          />
          {commentError && (
            <p role="alert" className="feedback">
              {commentError}
            </p>
          )}
          <button
            type="submit"
            disabled={createCommentMutation.isPending}
            className="secondary min-h-10 px-3.5 text-xs"
          >
            {createCommentMutation.isPending ? "Posting..." : "Post comment"}
          </button>
        </form>

        <ul className="divide-y">
          {(commentsQuery.data?.data ?? []).map((c: CommentItem) => {
            const isAuthor = c.author.id === user.id;
            const isDeleted = Boolean(c.deletedAt);
            return (
              <li key={c.id} className="py-2.5 text-sm">
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">
                    {c.author.name}
                  </span>
                  <span>
                    {c.editedAt && !isDeleted ? "Edited · " : ""}
                    {c.createdAt.slice(0, 10)}
                  </span>
                </div>
                {isDeleted ? (
                  <p className="mt-1 italic text-muted-foreground">
                    Comment removed.
                  </p>
                ) : editingCommentId === c.id ? (
                  <div className="mt-2 space-y-2">
                    <input
                      type="text"
                      value={editingCommentBody}
                      onChange={(e) => setEditingCommentBody(e.target.value)}
                      className="entry pr-3"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          editCommentMutation.mutate({
                            commentId: c.id,
                            body: editingCommentBody.trim(),
                            version: c.version,
                          })
                        }
                        className="primary min-h-9 px-3 text-xs"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCommentId(null)}
                        className="secondary min-h-9 px-3 text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-1 text-foreground">{c.body}</p>
                )}
                {isAuthor && !isDeleted && editingCommentId !== c.id && (
                  <div className="mt-1.5 flex gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCommentId(c.id);
                        setEditingCommentBody(c.body ?? "");
                      }}
                      className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                    >
                      <Pencil size={12} aria-hidden />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        deleteCommentMutation.mutate({
                          commentId: c.id,
                          version: c.version,
                        })
                      }
                      className="inline-flex items-center gap-1 text-[var(--destructive)] hover:underline"
                    >
                      <Trash2 size={12} aria-hidden />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <IssueGitHubPanel issueId={d.id} userId={user.id} />

      <section aria-label="Issue history" className="space-y-2 border-t pt-4">
        <h3 className="text-sm font-semibold">History</h3>
        {(issueActivityQuery.data?.data.length ?? 0) === 0 ? (
          <p className="text-xs text-muted-foreground">No history events yet.</p>
        ) : (
          <ul className="divide-y text-xs">
            {(issueActivityQuery.data?.data ?? []).map((ev: Activity) => (
              <li
                key={ev.id}
                className="flex items-center justify-between gap-2 py-2"
              >
                <div>
                  <span className="font-medium text-foreground">
                    {ev.actor.name}
                  </span>{" "}
                  <span className="text-muted-foreground">{ev.action}</span>
                </div>
                <span className="font-mono text-muted-foreground">
                  {ev.createdAt.slice(0, 10)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {standalone && (
        <div className="border-t pt-4">
          <Link
            to={`/projects/${issueProjectId}/issues`}
            className="secondary min-h-10 px-4 text-xs"
          >
            Back to project issues
          </Link>
        </div>
      )}
    </div>
  );
}

interface IssuesWorkspaceProps {
  user: Account;
  mode: Mode;
  signingOut: boolean;
  logoutFailed: boolean;
  onSignOut: () => void;
}

export function IssuesWorkspace({
  user,
  mode,
  signingOut,
  logoutFailed,
  onSignOut,
}: IssuesWorkspaceProps) {
  const { projectId, issueId } = useParams();
  const client = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const qParam = searchParams.get("q") ?? "";
  const statusParam =
    searchParams.get("status") ?? (mode === "my-issues" ? "open" : "");
  const priorityParam = searchParams.get("priority") ?? "";
  const dueParam = searchParams.get("due") ?? "";
  const pageParam = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);

  const [groupBy, setGroupBy] = useState(() => searchParams.get("group") ?? "status");
  const [sortBy, setSortBy] = useState(() => searchParams.get("order") ?? "default");
  const [showProject, setShowProject] = useState(true);
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>([]);
  const [showDates, setShowDates] = useState(true);
  const [showAssignees, setShowAssignees] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPriority, setNewPriority] = useState<
    "low" | "medium" | "high" | "urgent"
  >("medium");
  const [newStatus, setNewStatus] = useState<"todo" | "in_progress" | "done">(
    "todo",
  );
  const [newAssigneeId, setNewAssigneeId] = useState<string>("");
  const [newDueDate, setNewDueDate] = useState<string>("");
  const [newLabelIds, setNewLabelIds] = useState<string[]>([]);
  const [createError, setCreateError] = useState<string | null>(null);

  const [drawerIssueId, setDrawerIssueId] = useState<string | null>(null);
  const activeIssueId = mode === "issue-detail" ? issueId : drawerIssueId;
  const [drawerDirty, setDrawerDirty] = useState(false);
  const [discardPrompt, setDiscardPrompt] = useState(false);

  const [unreadOnly, setUnreadOnly] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (discardPrompt) {
          setDiscardPrompt(false);
          return;
        }
        if (createOpen) {
          setCreateOpen(false);
          setCreateError(null);
          return;
        }
        if (drawerIssueId) {
          if (drawerDirty) setDiscardPrompt(true);
          else setDrawerIssueId(null);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [createOpen, drawerIssueId, drawerDirty, discardPrompt]);

  function updateParam(
    patch: Record<string, string | undefined>,
    resetPage = true,
  ) {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(patch)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    if (resetPage) next.set("page", "1");
    setSearchParams(next, { replace: true });
  }

  const projectQuery = useQuery({
    queryKey: ["project", user.id, projectId],
    queryFn: async ({ signal }) => {
      const res = await http.get(`/projects/${projectId}`, { signal });
      return projectDetail.parse(res.data.data);
    },
    enabled:
      Boolean(projectId) &&
      (mode === "project-issues" || mode === "project-activity"),
  });

  const labelsQuery = useQuery<LabelItem[]>({
    queryKey: ["project-labels", user.id, projectId],
    queryFn: async ({ signal }) => {
      const res = await http.get(`/projects/${projectId}/labels`, { signal });
      const raw = Array.isArray(res.data?.data) ? res.data.data : [];
      return raw.map((item: unknown) => label.parse(item) as LabelItem);
    },
    enabled: Boolean(projectId) && mode === "project-issues",
  });

  const issuesQuery = useQuery<PagedIssues>({
    queryKey: [
      "issues",
      user.id,
      mode,
      projectId ?? "all",
      qParam,
      statusParam,
      priorityParam,
      dueParam,
      pageParam,
    ],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams();
      params.set("page", String(pageParam));
      params.set("pageSize", "20");
      if (mode === "my-issues") params.set("assignee", "me");
      if (qParam.trim()) params.set("q", qParam.trim());
      if (statusParam) params.set("status", statusParam);
      if (priorityParam) params.set("priority", priorityParam);
      if (dueParam) params.set("due", dueParam);

      const endpoint =
        mode === "project-issues"
          ? `/projects/${projectId}/issues?${params.toString()}`
          : `/issues?${params.toString()}`;
      const res = await http.get(endpoint, { signal });
      const raw = Array.isArray(res.data?.data) ? res.data.data : [];
      return {
        data: raw.map((item: unknown) => issueSummary.parse(item)),
        meta: pageMeta.parse(res.data?.meta),
      };
    },
    enabled: mode === "project-issues" || mode === "my-issues",
  });

  const projectActivityQuery = useQuery<PagedActivities>({
    queryKey: ["project-activity", user.id, projectId, pageParam],
    queryFn: async ({ signal }) => {
      const res = await http.get(
        `/projects/${projectId}/activity?page=${pageParam}&pageSize=20`,
        { signal },
      );
      const raw = Array.isArray(res.data?.data) ? res.data.data : [];
      return {
        data: raw.map((item: unknown) => activity.parse(item)),
        meta: pageMeta.parse(res.data?.meta),
      };
    },
    enabled: mode === "project-activity" && Boolean(projectId),
  });

  const detailQuery = useQuery<IssueDetail>({
    queryKey: ["issue-detail", user.id, activeIssueId],
    queryFn: async ({ signal }) => {
      const res = await http.get(`/issues/${activeIssueId}`, { signal });
      return issueDetail.parse(res.data.data);
    },
    enabled: Boolean(activeIssueId),
  });

  const notificationsQuery = useQuery<PagedNotifications>({
    queryKey: ["notifications", user.id, unreadOnly, pageParam],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({
        page: String(pageParam),
        pageSize: "20",
      });
      if (unreadOnly) params.set("unread", "true");
      const res = await http.get(`/notifications?${params.toString()}`, {
        signal,
      });
      const raw = Array.isArray(res.data?.data) ? res.data.data : [];
      return {
        data: raw.map((item: unknown) => parseNotificationItem(item)),
        unreadTotal:
          typeof res.data?.unreadTotal === "number" ? res.data.unreadTotal : 0,
        meta: pageMeta.parse(res.data?.meta),
      };
    },
    enabled: mode === "notifications",
  });

  const attempt = useRef<{ draft: string; key: string } | null>(null);
  const createIssueMutation = useMutation({
    mutationFn: async (payload: {
      title: string;
      description?: string;
      priority?: "low" | "medium" | "high" | "urgent";
      status?: "todo" | "in_progress" | "done";
      assigneeId?: string | null;
      dueDate?: string | null;
      labelIds?: string[];
    }) => {
      // A lost response can follow a committed write. Replay that receipt on retry.
      const draft = JSON.stringify([user.id, projectId, payload]);
      if (attempt.current?.draft !== draft) {
        attempt.current = { draft, key: crypto.randomUUID() };
      }
      const res = await http.post(`/projects/${projectId}/issues`, payload, {
        headers: { "Idempotency-Key": attempt.current.key },
        timeout: 60000,
      });
      return issueDetail.parse(res.data.data);
    },
    onSuccess: async (created) => {
      attempt.current = null;
      setCreateOpen(false);
      setNewTitle("");
      setNewDesc("");
      setNewPriority("medium");
      setNewStatus("todo");
      setNewAssigneeId("");
      setNewDueDate("");
      setNewLabelIds([]);
      setCreateError(null);
      invalidateWorkspace(client, user.id);
      setDrawerIssueId(created.id);
    },
    onError: (err) => {
      if (isAxiosError(err)) {
        if (err.response?.status === 400) {
          setCreateError("Enter a title (3-160 characters) and valid fields.");
          return;
        }
        if (err.response?.status === 409) {
          setCreateError(
            "Project state or version conflict. Refresh and try again.",
          );
          return;
        }
      }
      setCreateError(
        "Could not create issue. Check your connection and try again.",
      );
    },
  });

  const markNotificationReadMutation = useMutation({
    mutationFn: async (notificationId: string) => {
      await http.patch(`/notifications/${notificationId}`, {});
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["notifications", user.id] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      await http.post("/notifications/read-all", {});
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["notifications", user.id] });
    },
  });

  function handleCreateIssue(e: FormEvent) {
    e.preventDefault();
    setCreateError(null);
    const parsed = issueInput.safeParse({
      title: newTitle.trim(),
      description: newDesc,
      priority: newPriority,
      status: newStatus,
      assigneeId: newAssigneeId ? newAssigneeId : null,
      dueDate: newDueDate ? newDueDate : null,
      labelIds: newLabelIds,
    });
    if (!parsed.success) {
      setCreateError("Title must be 3 to 160 characters.");
      return;
    }
    createIssueMutation.mutate({
      title: newTitle.trim(),
      description: newDesc,
      priority: newPriority,
      status: newStatus,
      assigneeId: newAssigneeId ? newAssigneeId : null,
      dueDate: newDueDate ? newDueDate : null,
      labelIds: newLabelIds,
    });
  }

  const createDialog = createOpen && projectId && (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-issue-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
    >
      <div className="w-full max-w-lg rounded-xl border bg-[var(--raised)] p-6 text-foreground shadow-xl">
        <div className="flex items-center justify-between">
          <h2 id="new-issue-title" className="text-lg font-semibold">
            New issue
          </h2>
          <button
            type="button"
            onClick={() => {
              setCreateOpen(false);
              setCreateError(null);
            }}
            aria-label="Close issue dialog"
            className="grid size-11 place-items-center rounded-lg text-muted-foreground hover:bg-[var(--interactive)] hover:text-foreground"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleCreateIssue} className="mt-4 space-y-4">
          <div>
            <label htmlFor="issue-title" className="mb-1.5 block font-medium">
              Title
            </label>
            <input
              id="issue-title"
              type="text"
              autoFocus
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Payment button stays disabled after retry"
              className="entry pr-3"
            />
          </div>
          <div>
            <label htmlFor="issue-desc" className="mb-1.5 block font-medium">
              Description
            </label>
            <textarea
              id="issue-desc"
              rows={3}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Steps to reproduce and expected behavior"
              className="w-full rounded-lg border bg-muted p-3 text-sm text-foreground focus:border-primary"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="issue-priority"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                Priority
              </label>
              <WorkspaceSelect
                id="issue-priority"
                value={newPriority}
                onChange={(e) =>
                  setNewPriority(
                    e.target.value as "low" | "medium" | "high" | "urgent",
                  )
                }
                className="entry pr-3"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </WorkspaceSelect>
            </div>
            <div>
              <label
                htmlFor="issue-status"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                Status
              </label>
              <WorkspaceSelect
                id="issue-status"
                value={newStatus}
                onChange={(e) =>
                  setNewStatus(
                    e.target.value as "todo" | "in_progress" | "done",
                  )
                }
                className="entry pr-3"
              >
                <option value="todo">To do</option>
                <option value="in_progress">In progress</option>
                <option value="done">Done</option>
              </WorkspaceSelect>
            </div>
            <div>
              <label
                htmlFor="issue-assignee"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                Assignee
              </label>
              <WorkspaceSelect
                id="issue-assignee"
                value={newAssigneeId}
                onChange={(e) => setNewAssigneeId(e.target.value)}
                className="entry pr-3"
              >
                <option value="">Unassigned</option>
                {(projectQuery.data?.members ?? []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </WorkspaceSelect>
            </div>
            <div>
              <label
                htmlFor="issue-due"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                Due date
              </label>
              <input
                id="issue-due"
                type="date"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                className="entry pr-3"
              />
            </div>
          </div>

          {(labelsQuery.data?.length ?? 0) > 0 && (
            <div>
              <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Labels
              </span>
              <div className="flex flex-wrap gap-2">
                {(labelsQuery.data ?? []).map((l) => {
                  const checked = newLabelIds.includes(l.id);
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() =>
                        setNewLabelIds((prev) =>
                          checked
                            ? prev.filter((id) => id !== l.id)
                            : [...prev, l.id],
                        )
                      }
                      className={
                        checked
                          ? "min-h-9 rounded-lg border border-primary bg-[var(--selection)] px-2.5 text-xs font-medium text-foreground"
                          : "min-h-9 rounded-lg border bg-[var(--muted)] px-2.5 text-xs text-muted-foreground"
                      }
                    >
                      {l.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {createError && (
            <p role="alert" className="feedback">
              {createError}
            </p>
          )}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setCreateOpen(false);
                setCreateError(null);
              }}
              className="secondary min-h-11 px-4 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createIssueMutation.isPending}
              className="primary min-h-11 px-4 text-sm"
            >
              {createIssueMutation.isPending ? "Saving..." : "Create issue"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  function renderDetailPanel(standalone: boolean) {
    const d = detailQuery.data;
    if (detailQuery.isPending) {
      return (
        <div
          aria-busy="true"
          className="h-64 rounded-xl border bg-[var(--muted)] p-4"
        />
      );
    }
    if (!d || (detailQuery.isError && !canShowCachedData(d, detailQuery.error))) {
      return (
        <section className="rounded-xl border bg-[var(--muted)] p-6">
          <h2 className="text-base font-semibold">Issue unavailable</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            This issue does not exist or you do not have access to it.
          </p>
          <div className="mt-4 flex gap-2">
            {!standalone && (
              <button
                type="button"
                onClick={() => setDrawerIssueId(null)}
                className="secondary min-h-11 px-4 text-sm"
              >
                Close drawer
              </button>
            )}
            <Link to="/my-issues" className="primary min-h-11 px-4 text-sm">
              Go to My issues
            </Link>
          </div>
        </section>
      );
    }

    return (
      <div className="space-y-4">
        {discardPrompt && (
          <div
            role="alertdialog"
            aria-label="Discard unsaved changes"
            className="rounded-xl border border-[var(--warning)] bg-[var(--raised)] p-4"
          >
            <p className="text-sm font-medium">
              Discard unsaved edits to {d.key}?
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setDiscardPrompt(false);
                  setDrawerDirty(false);
                  setDrawerIssueId(null);
                }}
                className="primary min-h-10 px-3 text-xs"
              >
                Discard edits
              </button>
              <button
                type="button"
                onClick={() => setDiscardPrompt(false)}
                className="secondary min-h-10 px-3 text-xs"
              >
                Keep editing
              </button>
            </div>
          </div>
        )}
        <IssueEditorBody
          key={`${d.id}-${d.version}`}
          issue={d}
          user={user}
          projectId={projectId}
          mode={mode}
          standalone={standalone}
          members={projectQuery.data?.members ?? []}
          onCloseDrawer={() => setDrawerIssueId(null)}
          onDirtyChange={setDrawerDirty}
        />
      </div>
    );
  }

  if (mode === "issue-detail") {
    return (
      <WorkspaceShell
        user={user}
        title={detailQuery.data ? detailQuery.data.key : "Issue"}
        signingOut={signingOut}
        logoutFailed={logoutFailed}
        onSignOut={onSignOut}
      >
        <div className="workspace-detail-page">
          {renderDetailPanel(true)}
        </div>
      </WorkspaceShell>
    );
  }

  if (mode === "notifications") {
    const items = notificationsQuery.data?.data ?? [];
    return (
      <WorkspaceShell
        user={user}
        title="Notifications"
        signingOut={signingOut}
        logoutFailed={logoutFailed}
        onSignOut={onSignOut}
        headerActions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setUnreadOnly((v) => !v)}
              className="secondary min-h-11 px-3 text-xs"
            >
              {unreadOnly ? "Showing unread" : "All"}
            </button>
            <button
              type="button"
              disabled={markAllReadMutation.isPending}
              onClick={() => markAllReadMutation.mutate()}
              className="secondary min-h-11 px-3 text-xs"
            >
              <Check size={14} aria-hidden />
              <span>Mark all read</span>
            </button>
          </div>
        }
      >
        {notificationsQuery.isPending ? (
          <div
            aria-busy="true"
            className="h-40 rounded-xl border bg-[var(--muted)]"
          />
        ) : notificationsQuery.isError && !canShowCachedData(notificationsQuery.data, notificationsQuery.error) ? (
          <p role="alert" className="p-4 text-sm">Unable to load data. Reconnecting automatically.</p>
        ) : items.length === 0 ? (
          <section className="workspace-empty p-6 text-center">
            <Bell size={28} aria-hidden className="mx-auto mb-4 text-muted-foreground" />
            <h2 className="text-base font-semibold">No notifications</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {unreadOnly
                ? "You have no unread notifications."
                : "Activity notifications will appear here."}
            </p>
          </section>
        ) : (
          <div className="overflow-hidden rounded-xl border bg-[var(--muted)]">
            <ul className="divide-y">
              {items.map((n: NotificationItem) => (
                <li
                  key={n.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm"
                >
                  <div>
                    <span className="font-medium text-foreground">{n.type.replace(/_/g, " ")}</span>
                    {!n.readAt && (
                      <span className="ml-2 rounded bg-[var(--selection)] px-1.5 py-0.5 text-xs text-primary">
                        Unread
                      </span>
                    )}
                    <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                      {new Date(n.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {n.issueId && (
                      <Link
                        to={`/issues/${n.issueId}`}
                        onClick={() => {
                          if (!n.readAt)
                            markNotificationReadMutation.mutate(n.id);
                        }}
                        className="secondary min-h-10 px-3 text-xs"
                      >
                        Open issue
                      </Link>
                    )}
                    {!n.readAt && (
                      <button
                        type="button"
                        onClick={() => markNotificationReadMutation.mutate(n.id)}
                        className="primary min-h-10 px-3 text-xs"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </WorkspaceShell>
    );
  }

  if (mode === "project-activity") {
    const events = projectActivityQuery.data?.data ?? [];
    return (
      <WorkspaceShell
        user={user}
        title={
          projectQuery.data
            ? `${projectQuery.data.name} · Activity`
            : "Project activity"
        }
        signingOut={signingOut}
        logoutFailed={logoutFailed}
        onSignOut={onSignOut}
        headerActions={
          <div className="flex items-center gap-2">
            <Link
              to={`/projects/${projectId}/issues`}
              className="secondary min-h-11 px-3.5 text-sm"
            >
              Issues
            </Link>
            <Link
              to={`/projects/${projectId}/members`}
              className="secondary min-h-11 px-3.5 text-sm"
            >
              Project settings
            </Link>
          </div>
        }
      >
        {projectActivityQuery.isPending ? (
          <div
            aria-busy="true"
            className="h-40 rounded-xl border bg-[var(--muted)]"
          />
        ) : projectActivityQuery.isError && !canShowCachedData(projectActivityQuery.data, projectActivityQuery.error) ? (
          <p role="alert" className="p-4 text-sm">Unable to load data. Reconnecting automatically.</p>
        ) : events.length === 0 ? (
          <section className="rounded-xl border bg-[var(--muted)] p-6 text-center">
            <h2 className="text-base font-semibold">No changes yet</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Project and issue events will appear here.
            </p>
          </section>
        ) : (
          <div className="overflow-hidden rounded-xl border bg-[var(--muted)]">
            <ul className="divide-y">
              {events.map((ev: Activity) => (
                <li
                  key={ev.id}
                  className="flex items-center justify-between gap-3 p-4 text-sm"
                >
                  <div>
                    <span className="font-medium text-foreground">
                      {ev.actor.name}
                    </span>{" "}
                    <span className="text-muted-foreground">{ev.action}</span>
                    {ev.issueId && ev.issueKey && (
                      <Link
                        to={`/issues/${ev.issueId}`}
                        className="ml-2 font-mono text-xs text-primary hover:underline"
                      >
                        {ev.issueKey}
                      </Link>
                    )}
                  </div>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">
                    {ev.createdAt.slice(0, 10)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </WorkspaceShell>
    );
  }

  const rows = issuesQuery.data?.data ?? [];
  const orderedRows = [...rows].sort((a, b) => sortBy === "title" ? a.title.localeCompare(b.title) : sortBy === "due" ? (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") : 0);
  const groupKeys = groupBy === "priority" ? ["urgent", "high", "medium", "low"] : groupBy === "none" ? ["all"] : ["todo", "in_progress", "done"];
  const groups = groupKeys.map(status => ({ status, items: orderedRows.filter(item => groupBy === "none" || (groupBy === "priority" ? item.priority : item.status) === status) })).filter(group => group.items.length > 0);
  const metaInfo = issuesQuery.data?.meta;
  const pageTitle =
    mode === "project-issues"
      ? projectQuery.data
        ? `${projectQuery.data.name} (${projectQuery.data.key})`
        : "Project issues"
      : "My issues";

  return (
    <WorkspaceShell
      user={user}
      title={pageTitle}
      signingOut={signingOut}
      logoutFailed={logoutFailed}
      onSignOut={onSignOut}
      headerActions={
        <div className="flex items-center gap-2">
          {mode === "project-issues" && projectId && (
            <>
              {projectQuery.data?.viewerRole === "owner" && <GitHubProjectAction projectId={projectId} userId={user.id} />}
              <Link
                to={`/projects/${projectId}/board`}
                className="secondary min-h-11 px-3 text-xs"
              >
                <Columns3 size={14} aria-hidden /> Board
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
                Project settings
              </Link>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="primary min-h-11 px-3.5 text-sm"
              >
                <Plus size={15} aria-hidden />
                <span>New issue</span>
              </button>
            </>
          )}
        </div>
      }
    >
      {createDialog}

      <div className="flex flex-col gap-6 lg:flex-row">
        <div className="min-w-0 flex-1 space-y-4">
          <section
            aria-label="Issue filters"
            className="workspace-toolbar workspace-filterbar"
          >
            <div>
              <label htmlFor="filter-q" className="sr-only">
                Search issues
              </label>
              <input
                id="filter-q"
                type="search"
                value={qParam}
                onChange={(e) => updateParam({ q: e.target.value || undefined })}
                placeholder="Search title or key..."
                className="entry pr-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="filter-status" className="sr-only">
                Status filter
              </label>
              <WorkspaceSelect
                id="filter-status"
                value={statusParam}
                onChange={(e) =>
                  updateParam({ status: e.target.value || undefined })
                }
                className="entry pr-3 text-sm"
              >
                <option value="">All statuses</option>
                <option value="open">Open (To do + In progress)</option>
                <option value="todo">To do</option>
                <option value="in_progress">In progress</option>
                <option value="done">Done</option>
              </WorkspaceSelect>
            </div>

            <div>
              <label htmlFor="filter-priority" className="sr-only">
                Priority filter
              </label>
              <WorkspaceSelect
                id="filter-priority"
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
              {(qParam || statusParam || priorityParam || dueParam) && (
                <button
                  type="button"
                  onClick={() =>
                    setSearchParams(new URLSearchParams(), { replace: true })
                  }
                  className="secondary min-h-11 px-3 text-xs"
                >
                  Clear filters
                </button>
              )}
            </div>
            <details className="workspace-display"><summary>Display</summary><div className="workspace-display-panel">
              <label>Grouping <WorkspaceSelect value={groupBy} onChange={e => setGroupBy(e.target.value)}><option value="status">Status</option><option value="priority">Priority</option><option value="none">No grouping</option></WorkspaceSelect></label>
              <label>Ordering <WorkspaceSelect value={sortBy} onChange={e => setSortBy(e.target.value)}><option value="default">Default</option><option value="title">Title</option><option value="due">Due date</option></WorkspaceSelect></label>
              <label><input type="checkbox" checked={showProject} onChange={e => setShowProject(e.target.checked)} /> Show project</label>
              <label><input type="checkbox" checked={showDates} onChange={e => setShowDates(e.target.checked)} /> Show due dates</label>
              <label><input type="checkbox" checked={showAssignees} onChange={e => setShowAssignees(e.target.checked)} /> Show assignees</label>
              <small>Applies to the current page of issues.</small>
            </div></details>
          </section>

          {issuesQuery.isPending ? (
            <div aria-busy="true" className="space-y-2">
              {[0, 1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-12 rounded-xl border bg-[var(--muted)]"
                />
              ))}
            </div>
          ) : issuesQuery.isError && !canShowCachedData(issuesQuery.data, issuesQuery.error) ? (
            <section className="rounded-xl border bg-[var(--muted)] p-6">
              <h2 className="text-base font-semibold">
                Couldn&apos;t load issues
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Check your connection and try again.
              </p>
              <button
                type="button"
                onClick={() => void issuesQuery.refetch()}
                className="primary mt-4"
              >
                Retry
              </button>
            </section>
          ) : rows.length === 0 ? (
            <section className="rounded-xl border bg-[var(--muted)] p-6 text-center">
              <h2 className="text-base font-semibold">
                {qParam || statusParam || priorityParam || dueParam
                  ? "No issues match these filters"
                  : mode === "my-issues"
                    ? "Nothing assigned to you"
                    : "No issues yet"}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {qParam || statusParam || priorityParam || dueParam
                  ? "Adjust or clear active filters to see more issues."
                  : mode === "project-issues"
                    ? "Create the first issue for this project."
                    : "Issues assigned to you across projects will appear here."}
              </p>
              {mode === "project-issues" && (
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="primary mt-4"
                >
                  Create issue
                </button>
              )}
            </section>
          ) : (
            <div className="workspace-issue-groups">
              {groups.map(group => <section key={group.status} aria-label={STATUS_LABEL[group.status] ?? PRIORITY_LABEL[group.status] ?? "All issues"}>
                <div className="workspace-group-heading"><button type="button" aria-expanded={!collapsedGroups.includes(group.status)} aria-label={`Toggle ${STATUS_LABEL[group.status] ?? PRIORITY_LABEL[group.status] ?? "All issues"}`} onClick={() => setCollapsedGroups(prev => prev.includes(group.status) ? prev.filter(key => key !== group.status) : [...prev, group.status])} className="workspace-group-toggle">{collapsedGroups.includes(group.status) ? "▸" : "▾"}</button><span className="workspace-status" data-status={group.status}>{group.status === "done" ? <CircleCheck size={15} /> : group.status === "in_progress" ? <CircleDashed size={15} /> : <Circle size={15} />}</span>{STATUS_LABEL[group.status] ?? PRIORITY_LABEL[group.status] ?? "All issues"} <span className="text-muted-foreground">{group.items.length}</span></div>
                <ul hidden={collapsedGroups.includes(group.status)}>{group.items.map(item => <li key={item.id} className="workspace-issue-line" data-selected={drawerIssueId === item.id}>
                  <span className="workspace-issue-key" title={PRIORITY_LABEL[item.priority]}>{item.key}</span>
                  <button type="button" className="workspace-issue-title" onClick={() => { if (drawerDirty) setDiscardPrompt(true); else setDrawerIssueId(item.id); }}>{item.title}</button>
                  <span className="workspace-issue-project">{showProject ? item.project.name : ""}</span>
                  <span className="workspace-issue-date">{showDates && item.dueDate ? new Date(item.dueDate).toLocaleDateString(undefined, {month: "short", day: "numeric", timeZone: "UTC"}) : ""}</span>
                  <span className="workspace-mini-avatar" style={{visibility: showAssignees ? "visible" : "hidden"}} title={item.assignee?.name ?? "Unassigned"} aria-label={item.assignee?.name ?? "Unassigned"}>{showAssignees ? item.assignee?.name.slice(0, 1).toUpperCase() ?? "–" : ""}</span>
                </li>)}</ul>
              </section>)}
            </div>
          )}

          {metaInfo && metaInfo.totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Page {metaInfo.page} of {metaInfo.totalPages} ({metaInfo.total}{" "}
                total)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={metaInfo.page <= 1}
                  onClick={() =>
                    updateParam({ page: String(metaInfo.page - 1) }, false)
                  }
                  className="secondary min-h-10 px-3 text-xs"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={metaInfo.page >= metaInfo.totalPages}
                  onClick={() =>
                    updateParam({ page: String(metaInfo.page + 1) }, false)
                  }
                  className="secondary min-h-10 px-3 text-xs"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>

        {drawerIssueId && (
          <aside
            aria-label="Issue details"
            className="workspace-detail-pane w-full shrink-0 border-l p-5 lg:w-[460px]"
          >
            {renderDetailPanel(false)}
          </aside>
        )}
      </div>
    </WorkspaceShell>
  );
}