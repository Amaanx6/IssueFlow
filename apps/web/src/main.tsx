import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { BrowserRouter } from "react-router-dom";
import { Router } from "./app/router";
import "./index.css";
const client = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 15 * 60_000,
      networkMode: "online",
      refetchOnReconnect: "always",
      refetchOnWindowFocus: true,
      retry: (count, error) => count < 1 && isAxiosError(error) &&
        (!error.response || error.response.status >= 500),
    },
    mutations: { networkMode: "always", retry: false },
  },
});
// Poll only mounted workspace queries; inactive pages remain cached.
for (const key of ["dashboard", "dashboard-analytics", "projects", "project", "issues", "board-lane", "issue-detail", "issue-comments", "issue-activity", "project-activity", "notifications", "settings-projects"]) {
  client.setQueryDefaults([key], { refetchInterval: 30_000, refetchIntervalInBackground: false });
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <BrowserRouter>
      <Router />
    </BrowserRouter>
  </QueryClientProvider>,
);
