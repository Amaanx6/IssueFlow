import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUp, Menu, X, ArrowRight, Users, Bell, Search, ListChecks } from "lucide-react";
import { Brand } from "@/components/Brand";
import { useSession } from "@/features/auth/session";
import { fast, reveal } from "@/lib/motion";
import { LandingAnalytics } from "./LandingAnalytics";
import { InteractiveDotGrid } from "./InteractiveDotGrid";
import { Preview } from "./Preview";
import { Walkthrough } from "./Walkthrough";
import "./landing.css";

const links = (
  <>
    <a href="#product">Product</a>
    <a href="#how-it-works">How it works</a>
    <a href="#features">Features</a>
    <a href="#analytics">Analytics</a>
  </>
);
export function LandingPage() {
  const { query } = useSession();
  const [run, restart] = useState(0);
  const [menu, toggle] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const signIn = !query.data && !query.isPending && (
    <Link to="/login">Sign in</Link>
  );
  function action(label = "Get started") {
    if (query.isPending)
      return (
        <span role="status" className="text-muted-foreground">
          Checking session…
        </span>
      );
    return (
      <Link className="primary" to={query.data ? "/dashboard" : "/register"}>
        {query.data ? "Open dashboard" : label}
      </Link>
    );
  }
  return (
    <div id="top" className="landing">
      <InteractiveDotGrid />

      <header
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            toggle(false);
            button.current?.focus();
          }
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) toggle(false);
        }}
      >
        <div className="wrap mast">
          <a href="#top" onClick={() => toggle(false)}>
            <Brand />
          </a>
          <nav className="hidden md:flex gap-8" aria-label="Primary">
            {links}
          </nav>
          <div className="flex items-center gap-4">
            <span className="hidden md:flex">{signIn}</span>
            {action()}
            <button
              ref={button}
              className="md:hidden size-11 grid place-items-center"
              aria-expanded={menu}
              aria-label="Navigation"
              onClick={() => toggle(!menu)}
            >
              <motion.span key={String(menu)} {...reveal}>
                {menu ? <X /> : <Menu />}
              </motion.span>
            </button>
          </div>
        </div>
        <AnimatePresence>
          {menu && (
            <motion.nav
              {...reveal}
              className="mobile-nav md:hidden"
              onClick={() => toggle(false)}
            >
              {links}
              {signIn}
            </motion.nav>
          )}
        </AnimatePresence>
      </header>
      <main>
        <section className="hero">
          <div className="hero-kicker"><span /> Issue tracking for engineering teams</div>
          <motion.h1 {...reveal}>
            Less tracking.
            <br />
            <span>More shipping.</span>
          </motion.h1>
          <motion.p {...reveal} transition={{ ...fast, delay: 0.04 }}>
            Plan projects, assign issues and see what your team is shipping.
            One focused workspace for the entire development cycle.
          </motion.p>
          <motion.div
            {...reveal}
            transition={{ ...fast, delay: 0.08 }}
            className="actions"
          >
            {action()}
            <a className="secondary" href="#product">
              Explore IssueFlow
            </a>
          </motion.div>
        </section>
        <div className="wrap sample">
          <div className="demo-caption"><span>Interactive product preview</span><span>Sample project · Checkout</span></div>
          <Preview onCreate={() => restart((n) => n + 1)} />
        </div>
        <div className="wrap">
          <section id="product">
            <Preview showcase />
          </section>
          <section id="features" className="feature-section">
            <div className="landing-section-intro"><span className="eyebrow">Built for teamwork</span><h2>Keep everyone in the loop.</h2><p>From the first bug report to the final fix, give your team a shared view of the work.</p></div>
            <div className="feature-grid">
              <article className="feature-tile feature-wide"><Users size={22} /><h3>Shared ownership</h3><p>Invite teammates to projects and assign issues to the people doing the work.</p><div className="team-preview">{["Sara", "Amaan", "Ravi"].map((name, i) => <div key={name}><span className="team-avatar">{name[0]}</span><strong>{name}</strong><span>{i === 0 ? "Owner" : "Member"}</span></div>)}</div><small>Illustrative project members</small></article>
              <article className="feature-tile"><Bell size={22} /><h3>Stay informed</h3><p>See assignments and project membership updates in your inbox.</p><div className="notification-preview"><span className="notification-dot"/><div><strong>New issue assigned</strong><p>CHK-18 · Checkout</p></div></div></article>
              <article className="feature-tile"><Search size={22} /><h3>Find work fast</h3><p>Search issues and narrow the list by status, priority or assignee.</p><div className="search-preview"><Search size={16}/> Search issues <kbd>Ctrl K</kbd></div></article>
              <article className="feature-tile feature-wide"><ListChecks size={22} /><h3>Make priorities clear</h3><p>Track deadlines, ownership and progress without losing context.</p><div className="priority-preview"><span>Urgent</span><span>High</span><span>Medium</span><span>Low</span></div></article>
            </div>
          </section>
          <LandingAnalytics />
          <div className="landing-section-intro walkthrough-intro"><span className="eyebrow">How it works</span><h2>From report to resolution.</h2><p>Try the interactive workflow below.</p></div>
          <Walkthrough key={run} />
          <section className="section-head final">
            <div><span className="eyebrow">Your next project starts here</span><h2>Ready to ship?</h2><p>Bring your team and your issues into one workspace.</p></div>
            <div className="actions">
              {signIn}
              {action("Create account")}<ArrowRight size={18} aria-hidden="true" />
            </div>
          </section>
        </div>
      </main>
      <footer>
        <div className="wrap">
          <a href="#top">
            <Brand />
          </a>
          <a href="#product">Product</a>
          {signIn}
          {action()}
          <a href="#top">
            Back to top <ArrowUp size={14} />
          </a>
        </div>
      </footer>
    </div>
  );
}
