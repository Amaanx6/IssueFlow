import type { Request, RequestHandler } from "express";
import jwt from "jsonwebtoken";
import type { Account } from "@issueflow/shared";
import { fail } from "./errors.js";
import { cookieName, issuer, audience, algorithm } from "./session.js";
import { publicUser, type userModel } from "../modules/auth/user.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- Express exposes this global for request extensions.
  namespace Express {
    interface Request {
      user?: Account;
    }
  }
}

export function verifiedSession(req: Request, secret: string) {
  const prefix = cookieName + "=";
  const token = req.headers.cookie
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix))
    ?.slice(prefix.length);
  if (!token) return;

  try {
    const claims = jwt.verify(token, secret, {
      algorithms: [algorithm],
      issuer,
      audience,
    });
    if (
      typeof claims === "string" ||
      typeof claims.exp !== "number" ||
      typeof claims.sub !== "string" ||
      !/^[a-f0-9]{24}$/i.test(claims.sub) ||
      !Number.isSafeInteger(claims.sessionVersion) ||
      claims.sessionVersion < 0
    )
      return;
    return { _id: claims.sub, sessionVersion: claims.sessionVersion as number };
  } catch {
    return;
  }
}

export function createAuthMiddleware(
  users: ReturnType<typeof userModel>,
  secret: string,
  ping: () => Promise<boolean>,
): RequestHandler {
  return async (req, res, next) => {
    const session = verifiedSession(req, secret);
    if (!session)
      return fail(res, 401, "UNAUTHENTICATED", "Authentication required.");
    if (!(await ping().catch(() => false)))
      return fail(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const user = await users.findOne(session).select("name emailNormalized");
    if (!user)
      return fail(res, 401, "UNAUTHENTICATED", "Authentication required.");
    req.user = publicUser(user);
    next();
  };
}
