import { useEffect, useRef, useState, useId } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Circle,
  CircleCheck,
  CircleDot,
  X,
  List,
  Columns3,
  Activity,
  Search,
  ChevronDown,
  Folder,
  LayoutGrid,
  UserRound,
  ChartNoAxesColumnIncreasing,
} from "lucide-react";
import { Brand } from "@/components/Brand";
import { reveal, spring } from "@/lib/motion";
import { checkout, statuses, history, type Issue, type Status } from "./demo";

const icons = { List, Board: Columns3, Activity };
type View = keyof typeof icons;
function Tabs({ view, set }: { view: View; set: (v: View) => void }) {
  const id = useId();
  return (
    <div className="tabs" role="group" aria-label="Preview view">
      {(Object.keys(icons) as View[]).map((v) => {
        const Icon = icons[v];
        return (
          <button key={v} aria-pressed={v === view} onClick={() => set(v)}>
            {v === view && <motion.span layoutId={id} transition={spring} />}
            <Icon size={15} />
            {v}
          </button>
        );
      })}
    </div>
  );
}
export function State({ status }: { status: Status }) {
  const Icon =
    status === "Done" ? CircleCheck : status === "To do" ? Circle : CircleDot;
  return (
    <motion.span
      key={status}
      className="state"
      data-status={status}
      initial={{ scale: 0.75 }}
      animate={{ scale: 1 }}
      transition={spring}
    >
      <Icon size={16} />
      <span className="sr-only">{status}</span>
    </motion.span>
  );
}
function Owner({ name }: { name: string }) {
  return (
    <span className="owner">
      <i aria-hidden>{name[0]}</i>
      {name}
    </span>
  );
}
function Priority({ value }: { value: string }) {
  return (
    <span className="priority" data-priority={value}>
      <ChartNoAxesColumnIncreasing size={15} />
      {value}
    </span>
  );
}
function Board({
  issues,
  open,
}: {
  issues: Issue[];
  open: (i: Issue) => void;
}) {
  return (
    <div className="lanes">
      {statuses.map((status) => {
        const group = issues.filter((i) => i.status === status);
        return (
          <div key={status}>
            <h3>
              <State status={status} />
              {status}
              <code>{group.length}</code>
            </h3>
            {group.map((i) => (
              <button key={i.id} onClick={() => open(i)}>
                <span>
                  <code>{i.id}</code>
                  <Priority value={i.priority} />
                </span>
                {i.title}
                <span>
                  <Owner name={i.person} />
                  <code>{i.due}</code>
                </span>
              </button>
            ))}
          </div>
        );
      })}
    </div>
  );
}
type EventRow = readonly [string, string, string];
function Drawer({
  issue,
  close,
  change,
  events,
}: {
  issue: Issue;
  close: () => void;
  change: (status: Status) => void;
  events: EventRow[];
}) {
  const [menu, setMenu] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    const first = dialog.current?.querySelector<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    (first ?? dialog.current)?.focus();
  }, []);
  function dismiss() {
    setMenu(false);
    toggle.current?.focus();
  }
  return (
    <motion.div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="drawer"
      tabIndex={-1}
      initial={{ x: "100%" }}
      animate={{ x: 0 }}
      exit={{ x: "100%", transition: { duration: 0.2 } }}
      transition={spring}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          if (menu) dismiss();
          else close();
          return;
        }
        if (e.key === "Tab") {
          const focusable = dialog.current?.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          );
          if (!focusable?.length) {
            e.preventDefault();
            dialog.current?.focus();
            return;
          }
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last?.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first?.focus();
          }
        }
      }}
    >
      <div className="flex items-center gap-2">
        <code className="mr-auto">{issue.id}</code>
        <div
          className="relative"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setMenu(false);
          }}
        >
          <button
            className="secondary"
            aria-label={"Status, " + issue.status}
            aria-expanded={menu}
            ref={toggle}
            onClick={() => setMenu(!menu)}
          >
            <State status={issue.status} />
            {issue.status}
            <ChevronDown size={14} />
          </button>
          <AnimatePresence>
            {menu && (
              <motion.div {...reveal} className="options">
                {statuses.map((s) => (
                  <button
                    key={s}
                    aria-pressed={issue.status === s}
                    onClick={() => {
                      change(s);
                      dismiss();
                    }}
                  >
                    {s}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <button
          className="size-11 grid place-items-center"
          aria-label="Close details"
          onClick={close}
        >
          <X size={18} />
        </button>
      </div>
      <h3 id={titleId}>{issue.title}</h3>
      <p>{issue.description}</p>
      <dl>
        {Object.entries({
          Status: issue.status,
          Assignee: issue.person,
          Priority: issue.priority,
          "Due date": issue.due,
        }).map(([k, v]) => (
          <div className="flex justify-between py-1" key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <b>Activity</b>
      <div role="status">
        {events
          .filter((e) => e[1].includes(issue.id))
          .map(([name, text], n) => (
            <p key={n}>
              {name} {text}
            </p>
          ))}
        <p>{issue.person} joined as assignee.</p>
      </div>
    </motion.div>
  );
}
export function Preview({
  showcase = false,
  onCreate,
}: {
  onCreate?: () => void;
  showcase?: boolean;
}) {
  const [view, set] = useState<View>(showcase ? "Board" : "List");
  const [issues, update] = useState(checkout);
  const [events, record] = useState<EventRow[]>([...history]);
  const [selected, select] = useState("");
  const [search, filter] = useState("");
  const [status, limit] = useState("");
  const [priority, setPriority] = useState("");
  const [person, setPerson] = useState("");
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const extraFiltersId = useId();
  const [section, setSection] = useState<"overview" | "mine" | "project">("project");
  const mine = section === "mine";
  const overview = section === "overview";
  const trigger = useRef<HTMLElement | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const issue = issues.find((i) => i.id === selected);
  function open(i: Issue) {
    trigger.current = document.activeElement as HTMLElement;
    select(i.id);
  }
  function close() {
    select("");
  }
  function restoreFocus() {
    requestAnimationFrame(() => {
      const el = trigger.current;
      if (el?.isConnected) el.focus();
      else panel.current?.focus();
    });
  }
  const rows = issues.filter(
    (i) =>
      (!priority || i.priority === priority) &&
      (!person || i.person === person) &&
      (!mine || i.person === "Sara") &&
      (!status || status === i.status) &&
      (i.id + " " + i.title + " " + i.person + " " + i.priority)
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const tabs = <Tabs view={view} set={set} />;
  return (
    <>
      {showcase && (
        <div className="section-head">
          <h2>
            One workspace.
            <br />
            Every issue.
          </h2>
          {tabs}
        </div>
      )}
      <div
        className={"preview " + (showcase ? "showcase" : "workspace")}
        ref={panel}
        tabIndex={-1}
        aria-label="Interactive sample project"
        role="region"
        onBlur={(e) => {
          if (
            issue &&
            e.relatedTarget &&
            !e.currentTarget.contains(e.relatedTarget)
          )
            select("");
        }}
      >
        {!showcase && (
          <aside inert={!!issue}>
            <Brand />
            <button
              aria-pressed={overview}
              onClick={() => {
                setSection("overview");
              }}
            >
              <LayoutGrid />
              Overview
            </button>
            <button
              aria-pressed={mine}
              onClick={() => {
                setSection("mine");
                filter(""); limit(""); setPriority(""); setPerson("");
                set("List");
              }}
            >
              <UserRound />
              My issues
            </button>
            <p>Projects</p>
            <button
              aria-pressed={section === "project"}
              onClick={() => {
                setSection("project");
                set("List");
                filter("");
                limit("");
                setPriority("");
                setPerson("");
              }}
            >
              <Folder />
              Checkout<code>CHK</code>
            </button>
            <div className="mt-auto">
              <Owner name="Sara" /> · Owner
            </div>
          </aside>
        )}
        <div inert={!!issue} className="min-w-0">
          {!showcase && (
            <>
              <div className="project">
                <div>
                  {section === "project" ? <><span>Projects / </span><strong>Checkout</strong> <code className="ml-2">CHK</code></> : <strong>{overview ? "Overview" : "My issues"}</strong>}
                </div>
                <small>Demo project</small>
              </div>
              {!overview && <div className="bar">
                {tabs}
                <a className="primary" onClick={onCreate} href="#how-it-works">
                  + New issue
                </a>
              </div>}
              {!overview && view !== "Activity" && (
                <div className="bar filters">
                  <label>
                    <Search size={16} />
                    <input
                      aria-label="Search issues"
                      placeholder="Search issues…"
                      type="search"
                      value={search}
                      onChange={(e) => filter(e.target.value)}
                    />
                  </label>
                  <select
                    aria-label="Filter by status"
                    value={status}
                    onChange={(e) => limit(e.target.value)}
                  >
                    <option value="">All statuses</option>
                    {statuses.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                  <button
                    className="mobile-filter-toggle"
                    aria-expanded={filtersExpanded}
                    aria-controls={extraFiltersId}
                    onClick={() => setFiltersExpanded((expanded) => !expanded)}
                  >
                    {filtersExpanded ? "Fewer filters" : "More filters"}
                  </button>
                  <div
                    className="filters-extra"
                    id={extraFiltersId}
                    data-expanded={filtersExpanded}
                  >
                    <select
                      aria-label="Filter by priority"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value)}
                    >
                      <option value="">All priorities</option>
                      {["Urgent", "High", "Medium", "Low"].map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                    </select>
                    <select
                      aria-label="Filter by assignee"
                      value={person}
                      onChange={(e) => setPerson(e.target.value)}
                    >
                      <option value="">All assignees</option>
                      {["Sara", "Amaan", "Ravi"].map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                    </select>
                  </div>
                  <code>
                    {rows.length} {rows.length === 1 ? "issue" : "issues"}
                  </code>
                </div>
              )}
            </>
          )}
          <motion.div key={overview ? "overview" : `${section}-${view}`} {...reveal}>
            {overview ? (
              <div className="sample-overview">
                <h3>Issue activity</h3>
                <div className="sample-metrics">
                  {statuses.map((s) => <div key={s}><span><State status={s} /> {s}</span><strong>{issues.filter(i => i.status === s).length}</strong></div>)}
                </div>
                <h3>Project progress</h3>
                <div className="sample-progress"><span>Checkout</span><progress value={issues.filter(i => i.status === "Done").length} max={issues.length} /><code>{issues.filter(i => i.status === "Done").length}/{issues.length} completed</code></div>
                <div className="timeline"><h3>Recent activity</h3>{events.slice(0, 4).map(([name, text, time], n) => <div key={n}><Owner name={name}/><span>{text}</span><code>{time}</code></div>)}</div>
              </div>
            ) : view === "Activity" ? (
              <div className="timeline">
                <h3>Workspace activity</h3>
                {events.map(([name, text, time], n) => (
                  <div key={n}>
                    <Owner name={name} />
                    <span>{text}</span>
                    <code>{time}</code>
                  </div>
                ))}
              </div>
            ) : !rows.length ? (
              <p className="p-6">
                No matching issues.{" "}
                <button
                  className="action"
                  onClick={() => {
                    setSection("project");
                    filter("");
                    limit("");
                    setPriority("");
                    setPerson("");
                  }}
                >
                  Clear filters
                </button>
              </p>
            ) : view === "Board" ? (
              <Board issues={rows} open={open} />
            ) : (
              rows.map((i) => (
                <button className="issue" key={i.id} onClick={() => open(i)}>
                  <State status={i.status} />
                  <code>{i.id}</code>
                  <span className="subject">{i.title}</span>
                  <Priority value={i.priority} />
                  <Owner name={i.person} />
                  <code
                    className={
                      i.id === "CHK-18" && i.status !== "Done"
                        ? "text-destructive"
                        : ""
                    }
                  >
                    {i.due}
                  </code>
                </button>
              ))
            )}
          </motion.div>
        </div>
        <AnimatePresence onExitComplete={restoreFocus}>
          {issue && (
            <Drawer
              issue={issue}
              events={events}
              close={close}
              change={(s) => {
                if (issue.status === s) return;
                update(
                  issues.map((i) => (i === issue ? { ...i, status: s } : i)),
                );
                record([
                  [
                    "You",
                    "moved " + issue.id + " from " + issue.status + " to " + s,
                    "Just now",
                  ],
                  ...events,
                ]);
              }}
            />
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
