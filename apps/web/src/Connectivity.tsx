import { useQuery } from "@tanstack/react-query";
import { Server, Database, RefreshCw } from "lucide-react";
import { health, ready } from "@issueflow/shared";
import { http } from "@/lib/http";
import { cn } from "@/lib/utils";
import { isAxiosError } from "axios";

export function Connectivity() {
  const api = useQuery({
    queryKey: ["health"],
    queryFn: async () => health.parse((await http.get("/health")).data).data,
  });
  const db = useQuery({
    queryKey: ["ready"],
    queryFn: async () => ready.parse((await http.get("/ready")).data),
  });
  const busy = api.isFetching || db.isFetching;
  const failure = api.isError || db.isError;
  const unavailable =
    isAxiosError(db.error) &&
    db.error.response?.data?.error?.code === "DB_UNAVAILABLE";
  const rows = [
    {
      icon: Server,
      label: "Express API",
      value: api.isError ? "Unreachable" : api.data ? "Online" : "Checking…",
      error: api.isError,
    },
    {
      icon: Database,
      label: "MongoDB",
      value: db.isError
        ? unavailable
          ? "Unavailable"
          : "Unknown"
        : db.data
          ? "Ready"
          : "Checking…",
      error: db.isError,
    },
  ];
  return (
    <>
      <h1 className="text-[22px] leading-7 font-semibold tracking-tight">
        System status
      </h1>
      <p className="mt-1 text-muted-foreground">
        Check the API connection and database readiness.
      </p>
      <section
        aria-label="Connectivity"
        className="mt-6 rounded-xl border overflow-hidden"
      >
        <div aria-live="polite" className="divide-y">
          {rows.map(({ icon: Icon, label, value, error }) => (
            <div key={label} className="flex items-center gap-3 p-4">
              <Icon aria-hidden size={18} className="text-muted-foreground" />
              <span className="font-medium">{label}</span>
              <span
                className={cn(
                  "ml-auto flex items-center gap-2 text-muted-foreground",
                  error ? "text-destructive" : !busy && "text-emerald-400",
                )}
              >
                <span className="size-2 rounded-full bg-current" />
                {value}
              </span>
            </div>
          ))}
        </div>
        <footer className="border-t bg-muted flex flex-wrap items-center justify-end gap-3 p-4">
          <p role="status" className="flex-1 min-w-36 text-muted-foreground">
            {busy
              ? "Checking connections…"
              : api.isError
                ? "Couldn’t reach the API. Check your connection and retry."
                : unavailable
                  ? "The API is online, but MongoDB is unavailable."
                  : failure
                    ? "Couldn’t verify database readiness."
                    : "Both services are available."}
          </p>
          <button
            disabled={busy}
            onClick={() => {
              void api.refetch();
              void db.refetch();
            }}
            className="flex items-center gap-2 rounded-lg bg-primary text-primary-foreground px-4 min-h-11 font-medium cursor-pointer disabled:opacity-70"
          >
            <RefreshCw aria-hidden size={16} />
            {failure ? "Retry" : "Check again"}
          </button>
        </footer>
      </section>
    </>
  );
}
