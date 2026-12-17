import { isAxiosError } from "axios";
import type { QueryClient } from "@tanstack/react-query";

// Never mask authorization, missing-resource or validation failures with stale data.
export function canShowCachedData(data: unknown, error: unknown): boolean {
  return data !== undefined && (!error || (isAxiosError(error) &&
    (!error.response || error.response.status >= 500)));
}

export function invalidateWorkspace(client: QueryClient, userId: string) {
  const keys = new Set(["dashboard", "dashboard-analytics", "issues", "board-lane", "projects", "project", "settings-projects", "project-activity", "issue-activity", "notifications", "search"]);
  // Mark inactive queries stale without fetching them; refresh mounted queries in parallel.
  void client.invalidateQueries({ predicate: q => q.queryKey[1] === userId && keys.has(String(q.queryKey[0])) });
}
