import { AreaChart, Area } from "@/components/charts/area-chart";
import { Grid } from "@/components/charts/grid";
import { XAxis } from "@/components/charts/x-axis";
import { ChartTooltip } from "@/components/charts/tooltip/chart-tooltip";
import { PieChart } from "@/components/charts/pie-chart";
import { PieSlice } from "@/components/charts/pie-slice";

const trend = [3, 5, 4, 8, 6, 9, 7].map((created, i) => ({
  date: `2026-12-${String(11 + i).padStart(2, "0")}`,
  created,
  completed: [1, 3, 2, 4, 5, 6, 7][i]!,
}));
const status = [
  { label: "Open", value: 8, color: "#858b96" },
  { label: "In progress", value: 12, color: "#a5a0f5" },
  { label: "Done", value: 28, color: "#b5ef78" },
];
export function LandingAnalytics() {
  return (
    <section id="analytics">
      <div className="landing-section-intro"><span className="eyebrow">Workspace analytics</span><h2>See progress, not just tasks.</h2><p>Understand issue activity and status distribution at a glance.</p></div>
      <div className="analytics-preview-label">Illustrative analytics · Sample data</div>
      <div className="landing-analytics-grid">
        <article className="feature-tile"><h3>Issue activity</h3><p>Created and completed over time</p><AreaChart data={trend} aspectRatio="2 / 1" margin={{ top: 16, right: 24, bottom: 36, left: 24 }}><Grid /><Area dataKey="created" fill="#b5ef78" /><Area dataKey="completed" fill="#a5a0f5" /><XAxis /><ChartTooltip /></AreaChart><div className="landing-chart-legend"><span>● Created</span><span>● Completed</span></div></article>
        <article className="feature-tile"><h3>Issues by status</h3><p>48 sample issues</p><div className="landing-pie"><PieChart data={status} size={180} innerRadius={60} padAngle={0.025} cornerRadius={4}>{status.map((row, index) => <PieSlice key={row.label} index={index} />)}</PieChart></div><div className="landing-status-legend">{status.map(row => <div key={row.label}><span style={{ background: row.color }} /><span>{row.label}</span><strong>{row.value}</strong></div>)}</div></article>
      </div>
    </section>
  );
}
