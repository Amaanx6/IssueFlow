import { motion } from "motion/react";
import { Brand } from "@/components/Brand";
import Loader from "@/components/kokonutui/loader";
import { reveal } from "@/lib/motion";
import { useState } from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Connectivity } from "@/Connectivity";
import { DashboardOverview } from "@/features/dashboard/DashboardOverview";
import { ProjectsView } from "@/features/projects/ProjectsView";
import { IssuesWorkspace } from "@/features/issues/IssuesWorkspace";
import { BoardView } from "@/features/board/BoardView";
import { AuthForm } from "@/features/auth/AuthForm";
import { useSession } from "@/features/auth/session";
import { SettingsView } from "@/features/settings/SettingsView";
import { http } from "@/lib/http";

function ProtectedRoute({
  view,
}: {
  view:
    | "settings"
    | "overview"
    | "projects"
    | "project-members"
    | "project-integrations"
    | "project-issues"
    | "project-board"
    | "project-activity"
    | "my-issues"
    | "issue-detail"
    | "notifications";
}) {
  const navigate = useNavigate();
  const { query, replace } = useSession();
  const [logout, setLogout] = useState<"pending" | "failed">();

  async function signOut() {
    setLogout("pending");
    try {
      await http.post("/auth/logout", {});
      navigate("/", { replace: true });
      await replace(null);
    } catch {
      setLogout("failed");
    }
  }

  if (query.isPending || (!query.data && query.isFetching))
    return <Loader title="Checking your session..." subtitle="" size="sm" />;
  if (query.isError && !query.data)
    return (
      <section>
        <h1>Couldn&apos;t check your session</h1>
        <p className="my-4">Check your connection and try again.</p>
        <button
          className="primary"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          Retry
        </button>
      </section>
    );
  if (!query.data) return <Navigate to="/login" replace />;

  if (view === "settings") return <SettingsView user={query.data} />;

  if (view === "overview") {
    return (
      <DashboardOverview
        user={query.data}
        signingOut={logout === "pending"}
        logoutFailed={logout === "failed"}
        onSignOut={signOut}
      />
    );
  }

  if (view === "projects" || view === "project-members" || view === "project-integrations") {
    return (
      <ProjectsView
        user={query.data}
        mode={view === "project-integrations" ? "integrations" : view === "project-members" ? "members" : "directory"}
        signingOut={logout === "pending"}
        logoutFailed={logout === "failed"}
        onSignOut={signOut}
      />
    );
  }

  if (view === "project-board") {
    return (
      <BoardView
        user={query.data}
        signingOut={logout === "pending"}
        logoutFailed={logout === "failed"}
        onSignOut={signOut}
      />
    );
  }

  return (
    <IssuesWorkspace
      user={query.data}
      mode={view}
      signingOut={logout === "pending"}
      logoutFailed={logout === "failed"}
      onSignOut={signOut}
    />
  );
}

function AuthRoute({ signup = false }: { signup?: boolean }) {
  const { query, replace } = useSession();
  if (query.isPending || (!query.data && query.isFetching))
    return <Loader title="Checking your session..." subtitle="" size="sm" />;
  if (query.data) return <Navigate to="/dashboard" replace />;
  return <AuthForm key={String(signup)} signup={signup} done={replace} />;
}

export default function AccountPages() {
  const { pathname } = useLocation();
  const isWorkspace =
    pathname === "/settings" ||
    pathname === "/dashboard" ||
    pathname === "/projects" ||
    pathname === "/my-issues" ||
    pathname === "/notifications" ||
    /^\/projects\/[^/]+\/(members|integrations|issues|board|activity)$/.test(pathname) ||
    /^\/issues\/[^/]+$/.test(pathname);

  if (isWorkspace) {
    return (
      <Routes>
        <Route path="/settings" element={<ProtectedRoute view="settings" />} />
        <Route path="/dashboard" element={<ProtectedRoute view="overview" />} />
        <Route path="/projects" element={<ProtectedRoute view="projects" />} />
        <Route path="/my-issues" element={<ProtectedRoute view="my-issues" />} />
        <Route
          path="/notifications"
          element={<ProtectedRoute view="notifications" />}
        />
        <Route
          path="/projects/:projectId/members"
          element={<ProtectedRoute view="project-members" />}
        />
        <Route path="/projects/:projectId/integrations" element={<ProtectedRoute view="project-integrations" />} />
        <Route
          path="/projects/:projectId/issues"
          element={<ProtectedRoute view="project-issues" />}
        />
        <Route
          path="/projects/:projectId/board"
          element={<ProtectedRoute view="project-board" />}
        />
        <Route
          path="/projects/:projectId/activity"
          element={<ProtectedRoute view="project-activity" />}
        />
        <Route
          path="/issues/:issueId"
          element={<ProtectedRoute view="issue-detail" />}
        />
      </Routes>
    );
  }

  return (
    <main className="min-h-dvh grid place-items-center px-4 py-8">
      <motion.div
        key={pathname}
        {...reveal}
        className="w-full min-w-0 max-w-[400px]"
      >
        <Link to="/" className="inline-flex items-center min-h-11 mb-6">
          <Brand />
        </Link>
        <Routes>
          <Route path="/login" element={<AuthRoute />} />
          <Route path="/register" element={<AuthRoute signup />} />
          <Route path="/status" element={<Connectivity />} />
          <Route path="*" element={<h1>Page not found</h1>} />
        </Routes>
        <Link
          className="flex items-center justify-center gap-2 min-h-11 mt-4 text-muted-foreground hover:text-foreground"
          to="/"
        >
          <ArrowLeft size={16} />
          Back to home
        </Link>
      </motion.div>
    </main>
  );
}
