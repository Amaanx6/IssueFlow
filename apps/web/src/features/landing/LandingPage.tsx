import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUp, Menu, X } from "lucide-react";
import { Brand } from "@/components/Brand";
import { useSession } from "@/features/auth/session";
import { fast, reveal } from "@/lib/motion";
import { InteractiveDotGrid } from "./InteractiveDotGrid";
import { Preview } from "./Preview";
import { Walkthrough } from "./Walkthrough";
import "./landing.css";

const links = (
  <>
    <a href="#product">Product</a>
    <a href="#how-it-works">How it works</a>
    <a href="#features">Features</a>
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
    if (query.isError && query.data === undefined)
      return (
        <button className="secondary" onClick={() => void query.refetch()}>
          Retry session
        </button>
      );
    return (
      <Link className="primary" to={query.data ? "/dashboard" : "/register"}>
        {query.data ? "Open dashboard" : label}
      </Link>
    );
  }
  return (
    <div id="top" className="landing">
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
          <InteractiveDotGrid />
          <motion.h1 {...reveal}>
            Less tracking.
            <br />
            <span>More shipping.</span>
          </motion.h1>
          <motion.p {...reveal} transition={{ ...fast, delay: 0.04 }}>
            Manage issues, assign ownership and track development progress in
            one focused workspace.
          </motion.p>
          <motion.div
            {...reveal}
            transition={{ ...fast, delay: 0.08 }}
            className="actions"
          >
            {action()}
            <a className="secondary" href="#product">
              Explore the product
            </a>
          </motion.div>
        </section>
        <div className="wrap sample" id="features">
          <Preview onCreate={() => restart((n) => n + 1)} />
        </div>
        <div className="wrap">
          <section id="product">
            <Preview showcase />
          </section>
          <Walkthrough key={run} />
          <section className="section-head final">
            <h2>Ready to ship?</h2>
            <div className="actions">
              {signIn}
              {action("Create account")}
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
