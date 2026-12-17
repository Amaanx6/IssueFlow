import { lazy, Suspense, useLayoutEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { MotionConfig } from "motion/react";

const LandingPage = lazy(() =>
  import("@/features/landing/LandingPage").then((module) => ({
    default: module.LandingPage,
  })),
);
const AccountPages = lazy(() => import("./AccountPages"));

export function Router() {
  const { pathname, hash } = useLocation();
  useLayoutEffect(() => {
    if (!hash) window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, hash]);
  return (
    <MotionConfig reducedMotion="user">
      <Suspense fallback={<p role="status">Loading...</p>}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/overview" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<AccountPages />} />
        </Routes>
      </Suspense>
    </MotionConfig>
  );
}
