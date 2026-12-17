import type { Response } from "express";
import jwt from "jsonwebtoken";
import type { UserRecord } from "../modules/auth/user.js";

export interface SessionConfig {
  secret: string;
  secure: boolean;
}
export const cookieName = "issueflow_session";
export const issuer = "issueflow-api";
export const audience = "issueflow-web";
export const algorithm = "HS256";
export function issueSession(
  res: Response,
  user: UserRecord,
  config: SessionConfig,
) {
  const token = jwt.sign(
    { sessionVersion: user.sessionVersion },
    config.secret,
    {
      algorithm,
      issuer,
      audience,
      subject: user._id.toString(),
      expiresIn: "1h",
    },
  );
  res.cookie(cookieName, token, {
    httpOnly: true,
    secure: config.secure,
    sameSite: "lax",
    path: "/",
    maxAge: 3600000,
  });
}
