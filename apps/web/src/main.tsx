import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import { Connectivity } from "./Connectivity";
import "./index.css";

const client = new QueryClient({
  defaultOptions: { queries: { retry: false, networkMode: "always" } },
});
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <BrowserRouter>
      <header className="h-[60px] border-b px-4 sm:px-6 flex items-center gap-3 text-lg font-semibold tracking-tight">
        <span
          aria-hidden
          className="relative size-6 before:absolute before:size-[17px] before:border-2 before:border-primary before:rounded after:absolute after:bottom-0 after:right-0 after:size-[17px] after:border-2 after:border-primary after:rounded"
        />
        IssueFlow
      </header>
      <main className="mx-auto max-w-xl px-4 py-8 sm:p-6 sm:pt-16">
        <Routes>
          <Route path="/" element={<Connectivity />} />
          <Route
            path="*"
            element={
              <>
                <h1>Page not found</h1>
                <Link className="text-primary underline" to="/">
                  Return home
                </Link>
              </>
            }
          />
        </Routes>
      </main>
    </BrowserRouter>
  </QueryClientProvider>,
);
