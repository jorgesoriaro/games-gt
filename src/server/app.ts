import { createServer, type Server as HttpServer } from "node:http";
import { resolve } from "node:path";
import express, { type NextFunction, type Request, type Response } from "express";
import { Server } from "socket.io";
import { parse } from "cookie";
import { GAME_CATALOG } from "../domain/games";
import type { GameId, PromptKey } from "../shared/types";
import { AppError, AppServices } from "./services";
import { loadRuntimeStore, resolveRuntimeConfig } from "./runtime-store";
import type { AppStore } from "./store";
import {
  attachAuth,
  clearSessionCookie,
  createAuthSession,
  destroyAuthSession,
  originGuard,
  requireCsrf,
  requireRole,
  requireUser,
  sessionCookie,
  type AuthedRequest,
} from "./security";

export type ServerBundle = {
  app: express.Express;
  httpServer: HttpServer;
  io: Server;
  services: AppServices;
  store: AppStore;
};

export async function createServerBundle(initialStore?: AppStore): Promise<ServerBundle> {
  const config = resolveRuntimeConfig();
  const store = initialStore ?? await loadRuntimeStore(config);
  const services = new AppServices(store);
  await services.ensureSuperAdmin();

  const app = express();
  if (config.trustProxy) {
    app.set("trust proxy", 1);
  }
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: config.appOrigin || false,
      credentials: true,
    },
  });

  app.disable("x-powered-by");
  app.use(express.json({ limit: "64kb" }));
  app.use(originGuard);
  app.use(attachAuth(store));
  app.use(requireCsrf);

  io.use(async (socket, next) => {
    const cookies = parse(socket.handshake.headers.cookie ?? "");
    const sid = cookies["gamesgt.sid"];
    const authSession = await store.read((data) => data.authSessions.find((session) => session.id === sid));
    const user = authSession ? await store.read((data) => data.users.find((item) => item.id === authSession.userId)) : undefined;
    if (!user || user.disabled) {
      next(new Error("unauthorized"));
      return;
    }
    socket.data.userId = user.id;
    next();
  });

  io.on("connection", (socket) => {
    socket.on("session:join", async (sessionId: string) => {
      const user = await store.read((data) => data.users.find((item) => item.id === socket.data.userId));
      if (!user) return;
      try {
        await services.getSession(user, sessionId);
        socket.join(sessionRoom(sessionId));
        socket.join(userRoom(user.id));
      } catch {
        socket.emit("error", "Not allowed.");
      }
    });
  });

  app.get("/api/health", (_req, res) => res.json({ ok: true, app: "Games GT" }));
  app.get("/api/games", (_req, res) => res.json({ games: GAME_CATALOG }));

  app.get("/api/me", async (req: AuthedRequest, res) => {
    res.json({ user: await services.me(req.user), csrfToken: req.authSession?.csrfToken });
  });

  const teacherSignupLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 8 });
  const sessionCreateLimit = rateLimit({ windowMs: 5 * 60 * 1000, max: 12 });

  app.post("/api/auth/register-teacher", teacherSignupLimit, asyncHandler(async (req, res) => {
    const user = await services.registerTeacher(req.body);
    const authSession = await createAuthSession(store, user.id);
    res.setHeader("set-cookie", sessionCookie(authSession.id, req));
    res.status(201).json({ user: await services.me(user), csrfToken: authSession.csrfToken });
  }));

  app.post("/api/auth/login", asyncHandler(async (req, res) => {
    const user = await services.login(req.body);
    const authSession = await createAuthSession(store, user.id);
    res.setHeader("set-cookie", sessionCookie(authSession.id, req));
    res.json({ user: await services.me(user), csrfToken: authSession.csrfToken });
  }));

  app.post("/api/auth/join", asyncHandler(async (req, res) => {
    const { user, session } = await services.joinWithCode(req.body);
    const authSession = await createAuthSession(store, user.id);
    res.setHeader("set-cookie", sessionCookie(authSession.id, req));
    res.status(201).json({ user: await services.me(user), csrfToken: authSession.csrfToken, session });
    emitSession(io, services, session.id);
  }));

  app.post("/api/auth/logout", requireUser, asyncHandler(async (req: AuthedRequest, res) => {
    await destroyAuthSession(store, req.authSession?.id);
    res.setHeader("set-cookie", clearSessionCookie());
    res.json({ ok: true });
  }));

  app.post("/api/auth/reset-code", requireUser, requireRole("teacher", "superadmin"), asyncHandler(async (req: AuthedRequest, res) => {
    const code = await services.issueResetCode(req.user!, String(req.body.studentId));
    res.json({ resetCode: code });
  }));

  app.post("/api/auth/reset-password", asyncHandler(async (req, res) => {
    const user = await services.resetStudentPassword(req.body);
    res.json({ user: await services.me(user) });
  }));

  app.post("/api/account/nickname", requireUser, asyncHandler(async (req: AuthedRequest, res) => {
    const targetUserId = String(req.body.userId || req.user!.id);
    const user = await services.changeNickname(req.user!, targetUserId, String(req.body.nickname));
    res.json({ user: await services.me(user) });
  }));

  app.get("/api/sessions", requireUser, requireRole("teacher", "superadmin"), asyncHandler(async (req: AuthedRequest, res) => {
    res.json({ sessions: await services.teacherSessions(req.user!) });
  }));

  app.post("/api/sessions", requireUser, requireRole("teacher", "superadmin"), sessionCreateLimit, asyncHandler(async (req: AuthedRequest, res) => {
    const session = await services.createSession(req.user!, req.body.name);
    res.status(201).json({ session });
  }));

  app.get("/api/sessions/:sessionId", requireUser, asyncHandler(async (req: AuthedRequest, res) => {
    res.json(await services.getSession(req.user!, routeParam(req, "sessionId")));
  }));

  app.post("/api/sessions/:sessionId/rename", requireUser, requireRole("teacher", "superadmin"), asyncHandler(async (req: AuthedRequest, res) => {
    const session = await services.renameSession(req.user!, routeParam(req, "sessionId"), String(req.body.name));
    res.json({ session });
    emitSession(io, services, session.id);
  }));

  app.post("/api/sessions/:sessionId/rotate-code", requireUser, requireRole("teacher", "superadmin"), asyncHandler(async (req: AuthedRequest, res) => {
    const session = await services.rotateJoinCode(req.user!, routeParam(req, "sessionId"));
    res.json({ session });
    emitSession(io, services, session.id);
  }));

  app.post("/api/sessions/:sessionId/blind-reveal", requireUser, requireRole("teacher", "superadmin"), asyncHandler(async (req: AuthedRequest, res) => {
    const session = await services.setBlindReveal(req.user!, routeParam(req, "sessionId"), Boolean(req.body.blindReveal));
    res.json({ session });
    emitSession(io, services, session.id);
  }));

  app.delete("/api/sessions/:sessionId", requireUser, requireRole("teacher", "superadmin"), asyncHandler(async (req: AuthedRequest, res) => {
    const session = await services.softDeleteSession(req.user!, routeParam(req, "sessionId"));
    res.json({ session });
    emitSession(io, services, session.id);
  }));

  app.post("/api/admin/sessions/:sessionId/exclude", requireUser, requireRole("superadmin"), asyncHandler(async (req: AuthedRequest, res) => {
    const session = await services.excludeDeletedSession(req.user!, routeParam(req, "sessionId"), Boolean(req.body.excluded));
    res.json({ session });
  }));

  app.post("/api/admin/teachers/:teacherId/disable", requireUser, requireRole("superadmin"), asyncHandler(async (req: AuthedRequest, res) => {
    const teacher = await services.disableTeacher(req.user!, routeParam(req, "teacherId"), Boolean(req.body.disabled));
    res.json({ teacher });
  }));

  app.get("/api/admin/archive", requireUser, requireRole("superadmin"), asyncHandler(async (req: AuthedRequest, res) => {
    res.json(await services.adminArchive(req.user!));
  }));

  app.get("/api/admin/archive/rounds.csv", requireUser, requireRole("superadmin"), asyncHandler(async (req: AuthedRequest, res) => {
    const csv = await services.exportAdminRounds(req.user!);
    res.setHeader("content-type", "text/csv; charset=utf-8");
    res.setHeader("content-disposition", 'attachment; filename="games-gt-rounds-archive.csv"');
    res.send(csv);
  }));

  app.get("/api/admin/archive/choices.csv", requireUser, requireRole("superadmin"), asyncHandler(async (req: AuthedRequest, res) => {
    const csv = await services.exportAdminChoices(req.user!);
    res.setHeader("content-type", "text/csv; charset=utf-8");
    res.setHeader("content-disposition", 'attachment; filename="games-gt-choices-archive.csv"');
    res.send(csv);
  }));

  app.post("/api/sessions/:sessionId/rounds", requireUser, requireRole("teacher", "superadmin"), asyncHandler(async (req: AuthedRequest, res) => {
    const sessionId = routeParam(req, "sessionId");
    const round = await services.startRound(req.user!, sessionId, {
      gameId: String(req.body.gameId) as GameId,
      options: req.body.options,
      cityLabel: req.body.cityLabel,
    });
    res.status(201).json(round);
    emitSession(io, services, sessionId);
  }));

  app.get("/api/rounds/:roundId", requireUser, asyncHandler(async (req: AuthedRequest, res) => {
    res.json(await services.getRound(req.user!, routeParam(req, "roundId")));
  }));

  app.post("/api/rounds/:roundId/submit", requireUser, requireRole("student"), asyncHandler(async (req: AuthedRequest, res) => {
    const view = await services.submitChoice(req.user!, routeParam(req, "roundId"), req.body);
    res.json(view);
    const sessionId = view.round.sessionId;
    emitRound(io, services, sessionId, view.round.id);
  }));

  app.post("/api/matches/:matchId/close", requireUser, requireRole("teacher", "superadmin"), asyncHandler(async (req: AuthedRequest, res) => {
    const view = await services.closeMatch(req.user!, routeParam(req, "matchId"), req.body.adjustments ?? {});
    res.json(view);
    emitRound(io, services, view.round.sessionId, view.round.id);
  }));

  app.post("/api/rounds/:roundId/focal/merge", requireUser, requireRole("teacher", "superadmin"), asyncHandler(async (req: AuthedRequest, res) => {
    const view = await services.mergeFocalGroups(req.user!, routeParam(req, "roundId"), {
      prompt: req.body.prompt as PromptKey,
      sourceKeys: Array.isArray(req.body.sourceKeys) ? req.body.sourceKeys.map(String) : [],
      label: String(req.body.label ?? ""),
    });
    res.json(view);
    emitRound(io, services, view.round.sessionId, view.round.id);
  }));

  app.post("/api/rounds/:roundId/close", requireUser, requireRole("teacher", "superadmin"), asyncHandler(async (req: AuthedRequest, res) => {
    const view = await services.closeRound(req.user!, routeParam(req, "roundId"));
    res.json(view);
    emitRound(io, services, view.round.sessionId, view.round.id);
    emitScoreboards(io, services, view.round.sessionId);
  }));

  app.get("/api/sessions/:sessionId/scoreboard", requireUser, asyncHandler(async (req: AuthedRequest, res) => {
    res.json({ scoreboard: await services.getScoreboard(req.user!, routeParam(req, "sessionId")) });
  }));

  app.get("/api/leaderboard", asyncHandler(async (req: AuthedRequest, res) => {
    res.json({ leaderboard: await services.getLeaderboard(req.user) });
  }));

  app.get("/api/profile", requireUser, asyncHandler(async (req: AuthedRequest, res) => {
    res.json(await services.getProfile(req.user!));
  }));

  app.get("/api/sessions/:sessionId/export.csv", requireUser, requireRole("teacher", "superadmin"), asyncHandler(async (req: AuthedRequest, res) => {
    const sessionId = routeParam(req, "sessionId");
    const csv = await services.exportSession(req.user!, sessionId);
    res.setHeader("content-type", "text/csv; charset=utf-8");
    res.setHeader("content-disposition", `attachment; filename="games-gt-${sessionId}.csv"`);
    res.send(csv);
  }));

  const clientDist = resolve("dist/client");
  app.use(express.static(clientDist));
  app.use((req, res) => {
    if (req.path.startsWith("/api")) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    res.sendFile(resolve(clientDist, "index.html"));
  });

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof AppError) {
      res.status(error.status).json({ error: error.message });
      return;
    }
    console.error(error);
    res.status(500).json({ error: "Unexpected server error." });
  });

  return { app, httpServer, io, services, store };
}

async function emitSession(io: Server, services: AppServices, sessionId: string): Promise<void> {
  const users = await usersWhoCanSeeSession(services, sessionId);
  for (const user of users) {
    io.to(userRoom(user.id)).emit("session:update", await services.getSession(user, sessionId));
  }
}

async function emitRound(io: Server, services: AppServices, sessionId: string, roundId: string): Promise<void> {
  const users = await services.store.read((data) => data.users.filter((user) => data.participants.some((p) => p.sessionId === sessionId && p.userId === user.id)));
  for (const user of users) {
    const view = await services.getRound(user, roundId);
    io.to(userRoom(user.id)).emit("round:update", view);
    for (const match of view.matches) {
      if (match.status !== "pending") {
        io.to(userRoom(user.id)).emit("match:result", match);
      }
    }
  }
}

async function emitScoreboards(io: Server, services: AppServices, sessionId: string): Promise<void> {
  const users = await usersWhoCanSeeSession(services, sessionId);
  for (const user of users) {
    io.to(userRoom(user.id)).emit("scoreboard:update", await services.getScoreboard(user, sessionId));
  }
}

async function usersWhoCanSeeSession(services: AppServices, sessionId: string) {
  return services.store.read((data) => {
    const session = data.classSessions.find((item) => item.id === sessionId);
    if (!session) return [];
    const participantIds = data.participants
      .filter((participant) => participant.sessionId === sessionId)
      .map((participant) => participant.userId);
    const teacherAndAdmins = data.users
      .filter((user) => user.id === session.teacherId || user.role === "superadmin")
      .map((user) => user.id);
    const ids = new Set([...participantIds, ...teacherAndAdmins]);
    return data.users.filter((user) => ids.has(user.id));
  });
}

function asyncHandler(
  fn: (req: AuthedRequest, res: Response, next: NextFunction) => Promise<void>,
): (req: AuthedRequest, res: Response, next: NextFunction) => void {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
}

function routeParam(req: Request, name: string): string {
  const value = req.params[name];
  if (typeof value !== "string" || !value) {
    throw new AppError(400, `${name} is required.`);
  }
  return value;
}

function rateLimit({ windowMs, max }: { windowMs: number; max: number }) {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = `${req.ip}:${req.path}`;
    const now = Date.now();
    const bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= max) {
      res.status(429).json({ error: "Too many attempts. Try again soon." });
      return;
    }
    bucket.count += 1;
    next();
  };
}

function sessionRoom(sessionId: string): string {
  return `session:${sessionId}`;
}

function userRoom(userId: string): string {
  return `user:${userId}`;
}
