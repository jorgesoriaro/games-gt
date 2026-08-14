import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { NextFunction, Request, Response } from "express";
import { parse, serialize } from "cookie";
import type { AuthSession, User } from "../shared/types";
import type { AppStore } from "./store";
import { nowIso } from "./store";

const scrypt = promisify(scryptCallback);
const SESSION_COOKIE = "gamesgt.sid";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;

export type AuthedRequest = Request & {
  user?: User;
  authSession?: AuthSession;
};

export async function hashSecret(secret: string): Promise<string> {
  const salt = randomBytes(16).toString("base64url");
  const key = (await scrypt(secret, salt, 64)) as Buffer;
  return `scrypt$${salt}$${key.toString("base64url")}`;
}

export async function verifySecret(secret: string, encoded: string): Promise<boolean> {
  const [, salt, key] = encoded.split("$");
  if (!salt || !key) return false;
  const expected = Buffer.from(key, "base64url");
  const actual = (await scrypt(secret, salt, expected.length)) as Buffer;
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function generateToken(bytes = 24): string {
  return randomBytes(bytes).toString("base64url");
}

export function sessionCookie(value: string, req: Request): string {
  return serialize(SESSION_COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(req),
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
}

export function clearSessionCookie(): string {
  return serialize(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: 0,
  });
}

export function originGuard(req: Request, res: Response, next: NextFunction): void {
  const origin = req.header("origin");
  if (!origin) {
    next();
    return;
  }
  const allowed = process.env.APP_ORIGIN;
  const sameHost = origin === `${req.protocol}://${req.header("host")}`;
  if ((allowed && origin === allowed) || sameHost) {
    next();
    return;
  }
  res.status(403).json({ error: "Request origin is not allowed." });
}

export function attachAuth(store: AppStore) {
  return async (req: AuthedRequest, _res: Response, next: NextFunction) => {
    const cookies = parse(req.header("cookie") ?? "");
    const sessionId = cookies[SESSION_COOKIE];
    if (!sessionId) {
      next();
      return;
    }
    const session = await store.read((data) => data.authSessions.find((item) => item.id === sessionId));
    if (!session || Date.parse(session.expiresAt) < Date.now()) {
      next();
      return;
    }
    const user = await store.read((data) => data.users.find((item) => item.id === session.userId));
    if (!user || user.disabled) {
      next();
      return;
    }
    req.user = user;
    req.authSession = session;
    next();
  };
}

export function requireUser(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: "Sign in required." });
    return;
  }
  next();
}

export function requireRole(...roles: User["role"][]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ error: "Not allowed." });
      return;
    }
    next();
  };
}

export function requireCsrf(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    next();
    return;
  }
  if (req.path.startsWith("/api/auth/login") || req.path.startsWith("/api/auth/join") || req.path.startsWith("/api/auth/register-teacher")) {
    next();
    return;
  }
  const header = req.header("x-csrf-token");
  if (!req.authSession || !header || header !== req.authSession.csrfToken) {
    res.status(403).json({ error: "CSRF check failed." });
    return;
  }
  next();
}

export async function createAuthSession(store: AppStore, userId: string): Promise<AuthSession> {
  const session: AuthSession = {
    id: generateToken(32),
    userId,
    csrfToken: generateToken(24),
    createdAt: nowIso(),
    expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
  };
  await store.write((data) => {
    data.authSessions = data.authSessions.filter((item) => Date.parse(item.expiresAt) > Date.now());
    data.authSessions.push(session);
  });
  return session;
}

export async function destroyAuthSession(store: AppStore, sessionId: string | undefined): Promise<void> {
  if (!sessionId) return;
  await store.write((data) => {
    data.authSessions = data.authSessions.filter((item) => item.id !== sessionId);
  });
}

export function normalizeNickname(value: string): string {
  return value.trim().toLocaleLowerCase("en");
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

function shouldUseSecureCookie(req?: Request): boolean {
  if (process.env.COOKIE_SECURE === "0") {
    return req?.secure ?? false;
  }
  if (process.env.COOKIE_SECURE === "1") {
    return true;
  }
  return isProduction() || req?.secure === true;
}
