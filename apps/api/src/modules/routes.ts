import { Router } from "express";
import type { AuthConfig } from "./auth/routes.js";
import { context } from "./context.js";
import { createAuthMiddleware } from "../middleware/auth.js";
import { projectRoutes } from "./projects/routes.js";
import { issueRoutes } from "./issues/routes.js";
export function featureRoutes(
  config: AuthConfig,
  ping: () => Promise<boolean>,
): Router {
  const ctx = context(config),
    router = Router();
  router.use(createAuthMiddleware(ctx.users, config.secret, ping));
  router.use("/projects", projectRoutes(ctx, config.secret, config.prefix));
  router.use(issueRoutes(ctx));
  return router;
}
