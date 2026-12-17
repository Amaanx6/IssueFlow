import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { Router } from "./app/router";
import "./index.css";
const client = new QueryClient({
  defaultOptions: { queries: { retry: false, networkMode: "always" } },
});
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <BrowserRouter>
      <Router />
    </BrowserRouter>
  </QueryClientProvider>,
);
