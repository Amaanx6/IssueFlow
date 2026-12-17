import { canShowCachedData } from "@/lib/query-cache";
import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, User, Shield, FolderKanban, Users } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { account, projectSummary, type Account } from "@issueflow/shared";
import { http } from "@/lib/http";
import { isAxiosError } from "axios";

export function SettingsView({ user }: { user: Account }) {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") ?? "profile";
  const client = useQueryClient();
  const [name, setName] = useState(user.name);
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNew] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(1);
  const projects = useQuery({ queryKey: ["settings-projects", user.id, page], enabled: tab === "projects" || tab === "members", queryFn: async ({ signal }) => {
    const res = await http.get(`/projects?state=active&page=${page}&pageSize=20`, { signal });
    return (res.data.data as unknown[]).map(item => projectSummary.parse(item));
  }});
  async function save(e: FormEvent, password = false) {
    e.preventDefault(); setBusy(true); setMessage(""); setFailed(false);
    try {
      if (password) {
        await http.post("/auth/password", { currentPassword, newPassword });
        setCurrent(""); setNew(""); setMessage("Password updated. Other sessions have been revoked.");
      } else {
        const res = await http.patch("/auth/me", { name });
        client.setQueryData(["session"], account.parse(res.data.data));
        await client.invalidateQueries({ predicate: q => q.queryKey[0] !== "session" });
        setMessage("Profile saved.");
      }
    } catch (error) {
      setFailed(true); setMessage(isAxiosError(error) && error.response?.status === 401 && password ? "Current password is incorrect or your session expired." : "Unable to save. Check your details and try again.");
    } finally { setBusy(false); }
  }
  const tabs = [{ id: "profile", label: "Profile", icon: User }, { id: "security", label: "Security", icon: Shield }, { id: "projects", label: "Projects", icon: FolderKanban }, { id: "members", label: "Project members", icon: Users }];
  return <main className="min-h-dvh bg-background text-foreground md:flex">
    <aside className="border-b p-4 md:min-h-dvh md:w-60 md:shrink-0 md:border-b-0 md:border-r">
      <Link to="/dashboard" className="flex items-center gap-2 py-3 text-sm"><ArrowLeft size={16}/> Back to workspace</Link>
      <h1 className="mb-5 mt-4 text-lg font-semibold">Settings</h1>
      <nav aria-label="Settings" className="space-y-1">{tabs.map(({id,label,icon: Icon}) => <button key={id} type="button" disabled={busy} aria-current={tab === id ? "page" : undefined} onClick={() => {setParams({tab:id});setMessage("");setPage(1);}} className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm ${tab === id ? "bg-[var(--raised)] text-foreground" : "text-muted-foreground hover:bg-[var(--raised)]"}`}><Icon size={16}/>{label}</button>)}</nav>
    </aside>
    <section className="w-full max-w-3xl p-6 md:p-10">
      <h2 className="mb-2 text-2xl font-semibold">{tabs.find(t => t.id === tab)?.label ?? "Settings"}</h2>
      {tab === "profile" && <form onSubmit={e => void save(e)} className="mt-6 space-y-5">
        <p className="text-sm text-muted-foreground">Manage your account information.</p>
        <label className="block text-sm">Full name<input className="mt-2 block w-full rounded-lg border bg-transparent p-3" value={name} onChange={e => setName(e.target.value)} required minLength={2} maxLength={60}/></label>
        <label className="block text-sm">Email address<input className="mt-2 block w-full rounded-lg border bg-transparent p-3 text-muted-foreground" value={user.email} readOnly/></label>
        <button className="primary" disabled={busy || name.trim() === user.name}>{busy ? "Saving..." : "Save changes"}</button>
      </form>}
      {tab === "security" && <form onSubmit={e => void save(e,true)} className="mt-6 space-y-5">
        <p className="text-sm text-muted-foreground">Changing your password signs out other devices.</p>
        <label className="block text-sm">Current password<input type="password" autoComplete="current-password" className="mt-2 block w-full rounded-lg border bg-transparent p-3" value={currentPassword} onChange={e => setCurrent(e.target.value)} required/></label>
        <label className="block text-sm">New password<input type="password" autoComplete="new-password" className="mt-2 block w-full rounded-lg border bg-transparent p-3" value={newPassword} onChange={e => setNew(e.target.value)} required minLength={12}/></label>
        <button className="primary" disabled={busy}>{busy ? "Saving..." : "Change password"}</button>
      </form>}
      {(tab === "projects" || tab === "members") && <div className="mt-6 space-y-4">
        <p className="text-sm text-muted-foreground">Manage projects and their existing access permissions.</p>
        <Link to="/projects" className="secondary inline-flex">Open project directory</Link>
        {projects.isPending ? <p>Loading projects...</p> : !projects.data || (projects.isError && !canShowCachedData(projects.data, projects.error)) ? <button onClick={() => void projects.refetch()}>Could not load projects. Retry</button> : <div className="divide-y rounded-lg border">{projects.data.length === 0 && <p className="p-4 text-sm">No active projects on this page.</p>}{projects.data.map(p => <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><span>{p.name} <span className="text-xs text-muted-foreground">{p.key}</span></span><Link className="secondary" to={`/projects/${p.id}/${tab === "members" ? "members" : "issues"}`}>{tab === "members" ? "Manage members" : "Open project"}</Link></div>)}</div>}
        <div className="flex gap-3"><button className="secondary" disabled={page === 1} onClick={() => setPage(p => p-1)}>Previous</button><button className="secondary" disabled={(projects.data?.length ?? 0) < 20} onClick={() => setPage(p => p+1)}>Next</button></div>
      </div>}
      {message && <p className="mt-4 text-sm" role={failed ? "alert" : "status"}>{message}</p>}
    </section>
  </main>;
}
