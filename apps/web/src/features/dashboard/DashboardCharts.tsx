import { canShowCachedData } from "@/lib/query-cache";
import { useQuery } from "@tanstack/react-query";
import { AreaChart, Area } from "@/components/charts/area-chart";
import { BarChart } from "@/components/charts/bar-chart";
import { Bar } from "@/components/charts/bar";
import { BarXAxis } from "@/components/charts/bar-x-axis";
import { BarYAxis } from "@/components/charts/bar-y-axis";
import { PieChart } from "@/components/charts/pie-chart";
import { PieSlice } from "@/components/charts/pie-slice";
import { XAxis } from "@/components/charts/x-axis";
import { Grid } from "@/components/charts/grid";
import { ChartTooltip } from "@/components/charts/tooltip/chart-tooltip";
import { http } from "@/lib/http";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

type Analytics = {
  trend: { date: string; created: number; completed: number }[];
  workload: { assigneeId: string | null; name: string; count: number }[];
  projects: { id: string; name: string; total: number; done: number }[];
};
const green = "#b5ef78";
const purple = "#a5a0f5";
function Panel({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <section className="min-w-0 rounded-xl border bg-[var(--muted)] p-4"><h2 className="text-sm font-semibold">{title}</h2><p className="mt-1 mb-4 text-xs text-muted-foreground">{description}</p>{children}</section>;
}
function Legend({ rows }: { rows: { label: string; value: number; color: string }[] }) {
  return <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs">{rows.map(row => <span key={row.label} className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: row.color }} /><span className="text-muted-foreground">{row.label}</span><strong>{row.value}</strong></span>)}</div>;
}
export function useDashboardAnalytics(userId: string, days: number) {
  return useQuery({ queryKey: ["dashboard-analytics", userId, days], queryFn: async ({ signal }) => {
    const response = await http.get<{ data: Analytics }>("/dashboard/analytics", { params: { days }, signal });
    return response.data.data;
  } });
}
export function DashboardCharts({ analytics, days, setDays, counts, priorities }: {
  analytics: ReturnType<typeof useDashboardAnalytics>; days: number; setDays: (days: number) => void;
  counts: { open: number; inProgress: number; done: number };
  priorities: Record<"low" | "medium" | "high" | "urgent", number>;
}) {
  const status = [{ label: "Open", value: counts.open, color: "#858b96" }, { label: "In progress", value: counts.inProgress, color: purple }, { label: "Done", value: counts.done, color: green }];
  const priority = [{ label: "Urgent", value: priorities.urgent, color: "#f87171" }, { label: "High", value: priorities.high, color: "#fbbf75" }, { label: "Medium", value: priorities.medium, color: purple }, { label: "Low", value: priorities.low, color: "#858b96" }];
  const total = status.reduce((sum, row) => sum + row.value, 0);
  const data = canShowCachedData(analytics.data, analytics.error) ? analytics.data : undefined;
  const workload = [...(data?.workload ?? [])].sort((a,b) => b.count-a.count).map((row,i) => ({ ...row, label: `${row.name} (${i+1})` }));
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-semibold">Workspace analytics</h2><p className="text-xs text-muted-foreground">Active projects you have access to</p></div><label className="flex items-center gap-2 text-xs text-muted-foreground">Activity range<select className="rounded-md border bg-[var(--muted)] px-3 py-2 text-foreground" value={days} onChange={event => setDays(Number(event.target.value))}>{[7,14,30,90].map(n => <option key={n} value={n}>Last {n} days</option>)}</select></label></div>
    {analytics.isError && !data && <div role="alert" className="flex items-center justify-between rounded-lg border p-3 text-sm">Analytics unavailable.<button className="secondary" onClick={() => void analytics.refetch()}>Retry</button></div>}
    <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
      <Panel title="Issue activity" description="Daily creation and completion events (UTC)">
        <AreaChart data={data?.trend ?? []} status={analytics.isPending ? "loading" : "ready"} aspectRatio="2.8 / 1" margin={{ top: 16, right: 24, bottom: 36, left: 24 }}><Grid /><Area dataKey="created" fill={green} /><Area dataKey="completed" fill={purple} /><XAxis /><ChartTooltip /></AreaChart>
        {data && <Legend rows={[{ label: "Created", color: green, value: data.trend.reduce((s,r) => s+r.created,0) }, { label: "Completed", color: purple, value: data.trend.reduce((s,r) => s+r.completed,0) }]} />}
      </Panel>
      <Panel title="Issue status" description="Current distribution across active projects">
        {total > 0 ? <div className="relative mx-auto flex h-48 items-center justify-center"><PieChart data={status} size={190} innerRadius={62} padAngle={0.025} cornerRadius={4}>{status.map((row,index) => <PieSlice key={row.label} index={index} />)}</PieChart><div className="pointer-events-none absolute text-center"><p className="text-2xl font-semibold">{total}</p><p className="text-xs text-muted-foreground">Issues</p></div></div> : <p className="flex h-48 items-center justify-center text-sm text-muted-foreground">No issues yet</p>}
        <Legend rows={status} />
      </Panel>
      <Panel title="Priority distribution" description="Current issues by priority"><BarChart data={priority} xDataKey="label" aspectRatio="2.8 / 1" margin={{ top: 12, right: 20, bottom: 32, left: 30 }}><Grid /><Bar dataKey="value" colorKey="color" fill={green} /><BarXAxis showAllLabels /><BarYAxis /></BarChart><Legend rows={priority} /></Panel>
      <Panel title="Team workload" description="Current unfinished issues per assignee">{workload.length ? <><BarChart data={workload} xDataKey="label" orientation="horizontal" aspectRatio="1.5 / 1" margin={{ top: 12, right: 20, bottom: 30, left: 90 }}><Bar dataKey="count" fill={green} /><BarXAxis /><BarYAxis /></BarChart><div className="max-h-40 overflow-auto text-xs">{workload.map(row => <div key={row.assigneeId ?? "unassigned"} className="flex justify-between gap-2 border-b py-2"><span>{row.label}</span><strong>{row.count}</strong></div>)}</div></> : <p className="py-12 text-center text-sm text-muted-foreground">{analytics.isPending ? "Loading workload…" : analytics.isError && !data ? "Workload unavailable" : "No unfinished issues"}</p>}</Panel>
    </div>
    {data && <Panel title="Project completion" description="Current completion across all active projects">{data.projects.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{data.projects.map(project => <Link key={project.id} to={`/projects/${project.id}/issues`} className="rounded-lg border p-3 hover:bg-[var(--raised)]"><div className="flex justify-between gap-2 text-sm"><span className="truncate">{project.name}</span><span>{project.total ? Math.round(project.done/project.total*100) : 0}%</span></div><progress className="mt-3 h-2 w-full accent-[#b5ef78]" value={project.done} max={project.total || 1} aria-label={`${project.name} completion`} /><p className="mt-2 text-xs text-muted-foreground">{project.done} of {project.total} completed</p></Link>)}</div> : <p className="text-sm text-muted-foreground">No active projects</p>}</Panel>}
  </div>;
}
