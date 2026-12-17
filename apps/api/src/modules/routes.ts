import { Router } from "express";
import type { AuthConfig } from "./auth/routes.js";
import { context } from "./context.js";
import { createAuthMiddleware } from "../middleware/auth.js";
import { projectRoutes } from "./projects/routes.js";
import { issueRoutes } from "./issues/routes.js";
import { collaborationRoutes } from "./collaboration/routes.js";
import { dashboardRoutes } from "./dashboard/routes.js";
import {githubRoutes} from "./github/routes.js";
export function featureRoutes(
  config: AuthConfig,
  ping: () => Promise<boolean>,
): Router {
  const ctx = context(config),
    router = Router();
  const authenticate = createAuthMiddleware(ctx.users, config.secret, ping);
  router.use((req, res, next) => {
    if (
      !/^\/(projects|issues|notifications|dashboard|search|github)(\/|$)/.test(
        req.path,
      )
    )
      return next("router");
    if (req.method === "GET" && req.path === "/github/callback") {
      return next();
    }
    return authenticate(req, res, next);
  });
  router.use("/projects", projectRoutes(ctx, config.secret, config.prefix));
  router.use(issueRoutes(ctx,config.github));
  router.use(collaborationRoutes(ctx));
  router.use(dashboardRoutes(ctx));
  router.use(githubRoutes(ctx,config.github,config.secret,ping));
  return router;
}
