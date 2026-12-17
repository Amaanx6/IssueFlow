import { useState } from "react";
import { Link, Navigate, Route, Routes } from "react-router-dom";
import { Activity, LogOut } from "lucide-react";
import { Connectivity } from "@/Connectivity";
import { AuthForm } from "@/features/auth/AuthForm";
import { useSession } from "@/features/auth/session";
import { http } from "@/lib/http";

function AccountRoute({
  signup = false,
  home = false,
}: {
  signup?: boolean;
  home?: boolean;
}) {
  const { query, replace } = useSession();
  const [logout, setLogout] = useState<"pending" | "failed">();
  async function signOut() {
    setLogout("pending");
    try {
      await http.post("/auth/logout", {});
      await replace(null);
    } catch {
      setLogout("failed");
    }
  }
  if (query.isPending) return <p role="status">Checking your session…</p>;
  if (query.isError)
    return (
      <section>
        <h1>Couldn’t check your session</h1>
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
  if (!query.data)
    return home ? (
      <Navigate to="/login" replace />
    ) : (
      <AuthForm key={String(signup)} signup={signup} done={replace} />
    );
  if (!home) return <Navigate to="/" replace />;
  return (
    <section>
      <h1 className="break-words">Welcome, {query.data.name}</h1>
      <p className="mt-2 text-muted-foreground break-all">{query.data.email}</p>
      <div className="mt-7 border-t pt-5">
        <p className="text-muted-foreground mb-3">
          Signing out ends your sessions on all devices.
        </p>
        {logout === "failed" && (
          <p className="feedback mb-3" role="alert">
            Couldn’t confirm sign-out. Please try again.
          </p>
        )}
        <button
          className="primary"
          disabled={logout === "pending"}
          onClick={signOut}
        >
          <LogOut aria-hidden size={16} />
          {logout === "pending" ? "Signing out…" : "Sign out of all devices"}
        </button>
      </div>
    </section>
  );
}
export function Router() {
  return (
    <div className="min-h-dvh flex flex-col">
      <header className="h-[60px] flex-none border-b px-4 sm:px-6 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-3 text-lg font-semibold tracking-tight"
        >
          <span aria-hidden className="mark" />
          IssueFlow
        </Link>
        <Link
          to="/status"
          className="inline-flex items-center min-h-11 gap-2 text-muted-foreground hover:text-primary"
        >
          <Activity aria-hidden size={16} />
          System status
        </Link>
      </header>
      <main className="flex-1 grid place-items-center px-4 py-8 sm:pb-20">
        <div className="w-full min-w-0 max-w-[400px]">
          <Routes>
            <Route path="/" element={<AccountRoute home />} />
            <Route path="/login" element={<AccountRoute />} />
            <Route path="/register" element={<AccountRoute signup />} />
            <Route path="/status" element={<Connectivity />} />
            <Route
              path="*"
              element={
                <>
                  <h1>Page not found</h1>
                  <Link className="action" to="/">
                    Return home
                  </Link>
                </>
              }
            />
          </Routes>
        </div>
      </main>
    </div>
  );
}
