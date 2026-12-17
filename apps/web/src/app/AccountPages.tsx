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
import { ArrowLeft, LogOut } from "lucide-react";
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
    return <Loader title="Checking your session…" subtitle="" size="sm" />;
  if (query.isError && !query.data && home)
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
  if (!home) return <Navigate to="/dashboard" replace />;
  return (
    <section>
      <h1 className="break-words">Welcome, {query.data.name}</h1>
      <p className="mt-2 text-muted-foreground break-all">{query.data.email}</p>
      <div className="mt-7 border-t pt-5">
        <p className="sr-only">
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
export default function AccountPages() {
  const { pathname } = useLocation();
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
          <Route path="/dashboard" element={<AccountRoute home />} />
          <Route path="/login" element={<AccountRoute />} />
          <Route path="/register" element={<AccountRoute signup />} />
          <Route path="/status" element={<Connectivity />} />
          <Route path="*" element={<h1>Page not found</h1>} />
        </Routes>
        {pathname !== "/dashboard" && (
          <Link
            className="flex items-center justify-center gap-2 min-h-11 mt-4 text-muted-foreground hover:text-foreground"
            to="/"
          >
            <ArrowLeft size={16} />
            Back to home
          </Link>
        )}
      </motion.div>
    </main>
  );
}
