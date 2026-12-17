import { Router, type RequestHandler } from "express";
import { isIP } from "node:net";
import bcrypt from "bcryptjs";
import { z } from "zod";
import type { Connection } from "mongoose";
import { registerInput, loginInput } from "@issueflow/shared";
import { createAuthMiddleware, verifiedSession } from "../../middleware/auth.js";
import { fail } from "../../middleware/errors.js";
import {
  issueSession,
  cookieName,
  type SessionConfig,
} from "../../middleware/session.js";
import { userModel, publicUser } from "./user.js";
import { limitModel, retryAfter } from "./limit.js";

export interface AuthConfig extends SessionConfig {
  webOrigin?: string;
  github?: import("../github/provider.js").GitHubConfig;
  connection: Connection;
  vercel: boolean;
  prefix?: string;
}
export function authRoutes(
  config: AuthConfig,
  ping: () => Promise<boolean>,
): Router {
  const router = Router();
  const users = userModel(config.connection, config.prefix);
  const windows = limitModel(config.connection, config.prefix);
  let indexes: Promise<unknown> | undefined;
  const prepare: RequestHandler = async (req, res, next) => {
    if (!req.is("application/json"))
      return fail(res, 415, "UNSUPPORTED_MEDIA_TYPE", "JSON required.");
    if (!(await ping().catch(() => false)))
      return fail(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    indexes ??= Promise.all([
      users.createIndexes(),
      windows.createIndexes(),
    ]).catch((error) => {
      indexes = undefined;
      throw error;
    });
    await indexes;
    const forwarded = config.vercel
      ? req.get("x-forwarded-for")?.split(",")[0]?.trim()
      : undefined;
    const ip =
      forwarded && isIP(forwarded)
        ? forwarded
        : (req.socket.remoteAddress ?? "unknown");
    const wait = await retryAfter(
      windows,
      config.secret,
      ip,
      req.path.toLowerCase().replace(/\/$/, ""),
    );
    if (wait) {
      res.set("Retry-After", String(wait));
      return fail(
        res,
        429,
        "RATE_LIMITED",
        "Too many attempts. Try again later.",
      );
    }
    next();
  };
  router.post("/register", prepare, async (req, res) => {
    const parsed = registerInput.safeParse(req.body);
    if (!parsed.success)
      return fail(
        res,
        400,
        "VALIDATION_ERROR",
        "Check the highlighted fields.",
        parsed.error.flatten().fieldErrors,
      );
    const { name, email, password } = parsed.data;
    const passwordHash = await bcrypt.hash(password, 12);
    try {
      const user = await users.create({
        name,
        emailNormalized: email,
        passwordHash,
      });
      issueSession(res, user, config);
      res.status(201).json({ data: publicUser(user) });
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === 11000)
        return fail(res, 409, "EMAIL_EXISTS", "Email already registered.", {
          email: ["Email already registered."],
        });
      throw error;
    }
  });
  router.post("/login", prepare, async (req, res) => {
    const parsed = loginInput.safeParse(req.body);
    if (!parsed.success)
      return fail(
        res,
        400,
        "VALIDATION_ERROR",
        "Check the highlighted fields.",
        parsed.error.flatten().fieldErrors,
      );
    const { email, password } = parsed.data;
    const user = await users
      .findOne({ emailNormalized: email })
      .select("+passwordHash");
    // Spend the same bcrypt cost when an email is unknown.
    const matches = user
      ? await bcrypt.compare(password, user.passwordHash)
      : await bcrypt.hash(password, 12).then(() => false);
    if (!user || !matches)
      return fail(
        res,
        401,
        "UNAUTHENTICATED",
        "Email or password is incorrect.",
      );
    issueSession(res, user, config);
    res.json({ data: publicUser(user) });
  });
  const authenticate = createAuthMiddleware(users, config.secret, ping);
  router.get("/me", authenticate, (req, res) => {
    res.json({ data: req.user });
  });
  router.patch("/me", authenticate, async (req, res) => {
    const input = registerInput.pick({ name: true }).safeParse(req.body);
    if (!input.success) return fail(res, 400, "VALIDATION_ERROR", "Enter a valid name.");
    const session = verifiedSession(req, config.secret);
    const user = await users.findOneAndUpdate(session!, { $set: input.data }, { returnDocument: "after", runValidators: true });
    if (!user) return fail(res, 401, "UNAUTHENTICATED", "Authentication required.");
    res.json({ data: publicUser(user) });
  });
  router.post("/password", authenticate, prepare, async (req, res) => {
    const input = z.strictObject({ currentPassword: loginInput.shape.password, newPassword: loginInput.shape.password }).safeParse(req.body);
    if (!input.success) return fail(res, 400, "VALIDATION_ERROR", "Passwords must meet the password requirements.");
    const session = verifiedSession(req, config.secret)!;
    const user = await users.findOne(session).select("+passwordHash");
    if (!user || !(await bcrypt.compare(input.data.currentPassword, user.passwordHash))) return fail(res, 401, "UNAUTHENTICATED", "Current password is incorrect.");
    const updated = await users.findOneAndUpdate({ ...session, passwordHash: user.passwordHash }, { $set: { passwordHash: await bcrypt.hash(input.data.newPassword, 12) }, $inc: { sessionVersion: 1 } }, { returnDocument: "after" });
    if (!updated) return fail(res, 409, "VERSION_CONFLICT", "Session changed. Sign in again.");
    issueSession(res, updated, config);
    res.status(204).end();
  });
  router.post("/logout", async (req, res) => {
    const session = verifiedSession(req, config.secret);
    if (session) {
      if (!(await ping().catch(() => false)))
        return fail(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
      // Only revoke the version that signed this request, even on retries.
      await users.updateOne(session, { $inc: { sessionVersion: 1 } });
    }
    res.clearCookie(cookieName, {
      httpOnly: true,
      secure: config.secure,
      sameSite: "lax",
      path: "/",
    });
    res.status(204).end();
  });
  return router;
}
