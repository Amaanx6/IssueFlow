import { authRoutes, type AuthConfig } from "./modules/auth/routes.js";
import { featureRoutes } from "./modules/routes.js";
import { context } from "./modules/context.js";
import { githubWebhook } from "./modules/github/webhook.js";
import { runGithub } from "./modules/github/worker.js";
import { HttpError } from "./modules/http.js";
import { fail } from "./middleware/errors.js";
import { fileURLToPath } from "node:url";
import { extname } from "node:path";
import express, { type ErrorRequestHandler } from "express";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { health, ready, type DatabaseState } from "@issueflow/shared";

export interface Database {
  state(): DatabaseState;
  ping(): Promise<boolean>;
  ready?(): Promise<boolean>;
}
export function createApp(
  origin: string,
  db: Database,
  standalone = false,
  auth?: AuthConfig,
): express.Express {
  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    const started = performance.now();
    res.on("finish", () => {
      const duration = Math.round(performance.now() - started);
      if (duration > 1000) console.info("Slow request", req.method, res.statusCode, duration, res.get("X-Request-ID"));
    });
    res.set({ "X-Request-ID": randomUUID(), "Cache-Control": "no-store" });
    next();
  });
  if (auth?.github) {
    const ctx = context(auth);
    const github = auth.github;
    app.use(
      "/api/github/webhook",
      githubWebhook(ctx, github, () => db.ping()),
    );
    app.post("/api/github/worker", async (req, res, next) => {
      try {
        const header = req.get("Authorization") ?? "";
        const expected = "Bearer " + github.workerSecret;
        const a = Buffer.from(header);
        const b = Buffer.from(expected);
        if (a.length !== b.length || !timingSafeEqual(a, b))
          return fail(res, 403, "FORBIDDEN", "Invalid worker credentials.");
        if (!(await db.ping().catch(() => false)))
          return fail(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
        res.json({ data: await runGithub(ctx, github) });
      } catch (error) {
        next(error);
      }
    });
  }
  app.use(
    "/api",
    (req, res, next) => {
      const mutation = !["GET", "HEAD", "OPTIONS"].includes(req.method);
      if (
        (req.get("Origin") && req.get("Origin") !== origin) ||
        (mutation &&
          (req.get("Origin") !== origin ||
            req.get("X-IssueFlow-Request") !== "1"))
      ) {
        return fail(
          res,
          403,
          "FORBIDDEN",
          "Request origin or header rejected.",
        );
      }
      if (
        mutation &&
        (req.headers["transfer-encoding"] ||
          Number(req.headers["content-length"]) > 0) &&
        !req.is("application/json")
      )
        return fail(res, 415, "UNSUPPORTED_MEDIA_TYPE", "JSON required.");
      next();
    },
    express.json({ limit: "64kb" }),
  );
  app.get("/api/health", (_req, res) => {
    res.json(health.parse({ data: { status: "ok", database: db.state() } }));
  });
  app.get("/api/ready", async (_req, res) => {
    if (!(await (db.ready?.() ?? db.ping()).catch(() => false)))
      return fail(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    res.json(ready.parse({ data: { status: "ready" } }));
  });
  if (auth)
    app.use(
      "/api/auth",
      authRoutes(auth, () => db.ping()),
    );
  if (auth)
    app.use(
      "/api",
      featureRoutes({ ...auth, webOrigin: origin }, () => db.ping()),
    );
  app.use("/api", (_req, res) =>
    fail(res, 404, "NOT_FOUND", "Route not found."),
  );
  if (standalone) {
    const root = fileURLToPath(
      new URL("../../../apps/web/dist/", import.meta.url),
    );
    app.use(express.static(root, { index: false }));
    app.get("/{*path}", (req, res, next) => {
      if (
        extname(req.path) ||
        req.path.startsWith("/assets/") ||
        !req.get("Accept")?.includes("text/html")
      )
        return next();
      res.sendFile("index.html", { root });
    });
  }
  app.use((_req, res) => fail(res, 404, "NOT_FOUND", "Route not found."));
  const errors: ErrorRequestHandler = (err, _req, res, next) => {
    if (res.headersSent) return next(err);
    if (err instanceof HttpError)
      return fail(res, err.status, err.code, err.message);
    if (err.code === 11000)
      return fail(
        res,
        409,
        err.keyPattern?.key ? "PROJECT_KEY_EXISTS" : "VERSION_CONFLICT",
        "A conflicting record already exists.",
      );
    if (
      /^(MongoNetwork|MongoServerSelection|MongoTopologyClosed|MongoNotConnected)/.test(
        err.name,
      )
    )
      return fail(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    if (err.status === 413)
      return fail(res, 413, "PAYLOAD_TOO_LARGE", "Request exceeds 64 KB.");
    if (err.status === 400)
      return fail(res, 400, "VALIDATION_ERROR", "Invalid JSON.");
    if (err.status === 415)
      return fail(res, 415, "UNSUPPORTED_MEDIA_TYPE", "Unsupported encoding.");
    console.error("Request failed", res.get("X-Request-ID"));
    fail(res, 500, "INTERNAL_ERROR", "Unexpected server error.");
  };
  app.use(errors);
  return app;
}
