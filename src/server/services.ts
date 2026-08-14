import { randomUUID } from "node:crypto";
import { buildFocalGroups } from "../domain/focal";
import { GAME_CATALOG, getGame } from "../domain/games";
import { buildMatches } from "../domain/matching";
import {
  aggregateRoundScores,
  makeScoreEntries,
  nextCentipedeTurn,
  scoreClassCoordination,
  scoreFocalPoints,
  scoreMatch,
} from "../domain/scoring";
import { allTimeLeaderboard, participantViews, privateUser, projectRound, sessionScoreboard } from "../domain/privacy";
import type {
  AppData,
  ChoiceSubmission,
  ClassSession,
  FocalMerge,
  FocalResponse,
  GameId,
  Match,
  Participant,
  PlayerRole,
  PromptKey,
  Round,
  ScoreEntry,
  Sex,
  User,
} from "../shared/types";
import { nowIso, type AppStore } from "./store";
import { generateToken, hashSecret, normalizeNickname, verifySecret } from "./security";

export class AppError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export class AppServices {
  constructor(public readonly store: AppStore) {}

  async ensureSuperAdmin(): Promise<void> {
    const hasAdmin = await this.store.read((data) => data.users.some((user) => user.role === "superadmin"));
    if (hasAdmin) return;

    const nickname = process.env.SUPER_ADMIN_NICKNAME || "superadmin";
    const password = process.env.SUPER_ADMIN_PASSWORD || "ChangeThisPassword1!";
    if (process.env.NODE_ENV === "production" && password === "ChangeThisPassword1!") {
      throw new Error("SUPER_ADMIN_PASSWORD must be set to a non-default value in production.");
    }

    await this.store.write(async (data) => {
      data.users.push({
        id: randomUUID(),
        role: "superadmin",
        nickname,
        realName: "Super Admin",
        passwordHash: await hashSecret(password),
        disabled: false,
        mustChangePassword: true,
        createdAt: nowIso(),
      });
    });
  }

  async me(user: User | undefined) {
    return user ? privateUser(user) : null;
  }

  async registerTeacher(input: { nickname: string; realName: string; password: string }): Promise<User> {
    validatePassword(input.password);
    return this.store.write(async (data) => {
      ensureUniqueNickname(data, input.nickname);
      const user: User = {
        id: randomUUID(),
        role: "teacher",
        nickname: normalizeNickname(input.nickname),
        realName: requiredText(input.realName, "Real name"),
        passwordHash: await hashSecret(input.password),
        disabled: false,
        createdAt: nowIso(),
      };
      data.users.push(user);
      return user;
    });
  }

  async login(input: { nickname: string; password: string }): Promise<User> {
    const nickname = normalizeNickname(input.nickname);
    const user = await this.store.read((data) => data.users.find((item) => item.nickname === nickname));
    if (!user || user.disabled || !(await verifySecret(input.password, user.passwordHash))) {
      throw new AppError(401, "Invalid nickname or password.");
    }
    return user;
  }

  async joinWithCode(input: {
    joinCode: string;
    nickname: string;
    password: string;
    realName?: string;
    sex?: Sex;
  }): Promise<{ user: User; session: ClassSession }> {
    const code = input.joinCode.trim().toLocaleUpperCase("en");
    return this.store.write(async (data) => {
      const session = data.classSessions.find(
        (item) => item.joinCode === code && item.active && !item.deletedAt,
      );
      if (!session) {
        throw new AppError(404, "Join code is invalid.");
      }

      const nickname = normalizeNickname(input.nickname);
      let user = data.users.find((item) => item.nickname === nickname);
      if (user) {
        if (user.role !== "student" || !(await verifySecret(input.password, user.passwordHash))) {
          throw new AppError(401, "Invalid nickname or password.");
        }
      } else {
        if (!input.sex || (input.sex !== "boy" && input.sex !== "girl")) {
          throw new AppError(400, "Choose boy or girl.");
        }
        validatePassword(input.password);
        user = {
          id: randomUUID(),
          role: "student",
          nickname,
          realName: requiredText(input.realName, "Real name"),
          sex: input.sex,
          passwordHash: await hashSecret(input.password),
          createdAt: nowIso(),
        };
        data.users.push(user);
      }

      ensureParticipant(data, session.id, user.id);
      return { user, session };
    });
  }

  async changeNickname(actor: User, targetUserId: string, nickname: string): Promise<User> {
    return this.store.write((data) => {
      const target = getUser(data, targetUserId);
      if (actor.role !== "superadmin" && actor.id !== target.id) {
        throw new AppError(403, "Only the student or super admin can change a nickname.");
      }
      ensureUniqueNickname(data, nickname, target.id);
      target.nickname = normalizeNickname(nickname);
      return target;
    });
  }

  async issueResetCode(actor: User, studentId: string): Promise<string> {
    if (actor.role !== "teacher" && actor.role !== "superadmin") {
      throw new AppError(403, "Only teachers and super admin can issue reset codes.");
    }
    const code = generateToken(12);
    await this.store.write(async (data) => {
      const student = getUser(data, studentId);
      if (student.role !== "student") throw new AppError(400, "Reset target must be a student.");
      if (actor.role === "teacher" && !teacherCanSeeStudent(data, actor.id, studentId)) {
        throw new AppError(403, "Teacher can reset only students in their own sessions.");
      }
      data.resetCodes.push({
        id: randomUUID(),
        userId: studentId,
        codeHash: await hashSecret(code),
        issuedByUserId: actor.id,
        createdAt: nowIso(),
        expiresAt: new Date(Date.now() + 1000 * 60 * 15).toISOString(),
      });
    });
    return code;
  }

  async resetStudentPassword(input: { nickname: string; resetCode: string; newPassword: string }): Promise<User> {
    validatePassword(input.newPassword);
    const nickname = normalizeNickname(input.nickname);
    return this.store.write(async (data) => {
      const student = data.users.find((user) => user.nickname === nickname && user.role === "student");
      if (!student) throw new AppError(404, "Reset code is invalid.");
      const usable = data.resetCodes.filter(
        (code) => code.userId === student.id && !code.usedAt && Date.parse(code.expiresAt) > Date.now(),
      );
      const matching = await firstMatchingResetCode(usable, input.resetCode);
      if (!matching) throw new AppError(404, "Reset code is invalid.");
      matching.usedAt = nowIso();
      student.passwordHash = await hashSecret(input.newPassword);
      return student;
    });
  }

  async createSession(teacher: User, name?: string): Promise<ClassSession> {
    if (teacher.role !== "teacher" && teacher.role !== "superadmin") {
      throw new AppError(403, "Only teachers can create sessions.");
    }
    return this.store.write((data) => {
      if (teacher.role === "teacher" && data.classSessions.some((s) => s.teacherId === teacher.id && s.active && !s.deletedAt)) {
        throw new AppError(409, "You already have one active session.");
      }
      const session: ClassSession = {
        id: randomUUID(),
        teacherId: teacher.id,
        name: name?.trim() || defaultSessionName(),
        joinCode: uniqueJoinCode(data),
        joinCodeVersion: 1,
        active: true,
        blindReveal: false,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      data.classSessions.push(session);
      return session;
    });
  }

  async getSession(actor: User, sessionId: string) {
    return this.store.read((data) => {
      const session = getSession(data, sessionId);
      assertCanSeeSession(data, actor, session);
      const rounds = data.rounds.filter((round) => round.sessionId === session.id);
      return {
        session,
        participants: participantViews(data, session.id, actor),
        rounds: rounds.map((round) => projectRound(data, round, actor)),
        scoreboard: sessionScoreboard(data, session.id, actor),
        games: GAME_CATALOG,
      };
    });
  }

  async teacherSessions(actor: User) {
    return this.store.read((data) => {
      if (actor.role === "superadmin") {
        return data.classSessions;
      }
      return data.classSessions.filter((session) => session.teacherId === actor.id && !session.deletedAt);
    });
  }

  async renameSession(actor: User, sessionId: string, name: string): Promise<ClassSession> {
    return this.store.write((data) => {
      const session = getSession(data, sessionId);
      assertTeacherOwns(data, actor, session);
      session.name = requiredText(name, "Session name");
      session.updatedAt = nowIso();
      return session;
    });
  }

  async rotateJoinCode(actor: User, sessionId: string): Promise<ClassSession> {
    return this.store.write((data) => {
      const session = getSession(data, sessionId);
      assertTeacherOwns(data, actor, session);
      session.joinCode = uniqueJoinCode(data);
      session.joinCodeVersion += 1;
      session.updatedAt = nowIso();
      return session;
    });
  }

  async setBlindReveal(actor: User, sessionId: string, blindReveal: boolean): Promise<ClassSession> {
    return this.store.write((data) => {
      const session = getSession(data, sessionId);
      assertTeacherOwns(data, actor, session);
      session.blindReveal = blindReveal;
      session.updatedAt = nowIso();
      return session;
    });
  }

  async softDeleteSession(actor: User, sessionId: string): Promise<ClassSession> {
    return this.store.write((data) => {
      const session = getSession(data, sessionId);
      assertTeacherOwns(data, actor, session);
      session.deletedAt = nowIso();
      session.active = false;
      session.updatedAt = nowIso();
      return session;
    });
  }

  async excludeDeletedSession(actor: User, sessionId: string, excluded: boolean): Promise<ClassSession> {
    if (actor.role !== "superadmin") throw new AppError(403, "Only super admin can exclude deleted sessions.");
    return this.store.write((data) => {
      const session = getSession(data, sessionId);
      if (!session.deletedAt) throw new AppError(400, "Only deleted sessions can be excluded.");
      session.excludedFromRankings = excluded;
      session.updatedAt = nowIso();
      return session;
    });
  }

  async disableTeacher(actor: User, teacherId: string, disabled: boolean): Promise<User> {
    if (actor.role !== "superadmin") throw new AppError(403, "Only super admin can disable teachers.");
    return this.store.write((data) => {
      const teacher = getUser(data, teacherId);
      if (teacher.role !== "teacher") throw new AppError(400, "Target must be a teacher.");
      teacher.disabled = disabled;
      return teacher;
    });
  }

  async startRound(actor: User, sessionId: string, input: { gameId: GameId; options?: string[]; cityLabel?: string }) {
    return this.store.write((data) => {
      const session = getSession(data, sessionId);
      assertTeacherOwns(data, actor, session);
      const game = getGame(input.gameId);
      const openRound = data.rounds.find((round) => round.sessionId === sessionId && round.status === "open");
      if (openRound) throw new AppError(409, "Close the open round before starting another.");

      const round: Round = {
        id: randomUUID(),
        sessionId,
        gameId: game.id,
        status: "open",
        options: input.options?.filter(Boolean).slice(0, 8),
        cityLabel: input.cityLabel,
        createdAt: nowIso(),
      };
      data.rounds.push(round);

      const participants = data.participants.filter((item) => item.sessionId === sessionId);
      const users = participants.map((participant) => getUser(data, participant.userId));
      const seeds = buildMatches(participants, users, game);
      for (const seed of seeds) {
        data.matches.push({
          id: randomUUID(),
          roundId: round.id,
          participantIds: seed.participantIds,
          roleByUserId: seed.roleByUserId,
          status: "pending",
          choices: {},
          actionLog: [],
          reusedUserId: seed.reusedUserId,
        });
      }
      return projectRound(data, round, actor);
    });
  }

  async submitChoice(actor: User, roundId: string, input: Record<string, unknown>) {
    if (actor.role !== "student") throw new AppError(403, "Only students submit choices.");
    return this.store.write((data) => {
      const round = getRound(data, roundId);
      const session = getSession(data, round.sessionId);
      if (round.status !== "open") throw new AppError(409, "Round is closed.");
      if (!data.participants.some((participant) => participant.sessionId === session.id && participant.userId === actor.id)) {
        throw new AppError(403, "Student is not in this session.");
      }
      const game = getGame(round.gameId);
      const submission: ChoiceSubmission = { userId: actor.id, submittedAt: nowIso() };

      if (game.decisionKind === "focal") {
        submission.song = requiredText(input.song, "Song");
        submission.place = requiredText(input.place, "Place");
        upsertFocalResponse(data, round.id, actor.id, submission.song, submission.place);
        return projectRound(data, round, actor);
      }

      if (game.decisionKind === "coordination" && game.mode === "class") {
        submission.choice = requiredText(input.choice, "Choice");
        const match = classMatchForRound(data, round);
        match.choices[actor.id] = submission;
        maybeLockClassCoordination(data, round, match);
        return projectRound(data, round, actor);
      }

      const matchId = requiredText(input.matchId, "Match");
      const match = getMatch(data, matchId);
      if (match.roundId !== round.id || !match.participantIds.includes(actor.id)) {
        throw new AppError(403, "Match is not available.");
      }
      if (match.status !== "pending") throw new AppError(409, "Match already locked.");

      if (game.decisionKind === "ultimatum") {
        const role = match.roleByUserId[actor.id];
        if (role === "proposer") {
          submission.offer = clampOffer(input.offer);
        } else {
          if (!Object.values(match.choices).some((choice) => typeof choice.offer === "number")) {
            throw new AppError(409, "Wait for the proposer offer.");
          }
          submission.response = input.response === "reject" ? "reject" : "accept";
        }
      } else if (game.decisionKind === "centipede") {
        const turn = nextCentipedeTurn(match);
        if (!turn || turn.userId !== actor.id) {
          throw new AppError(409, "It is not your turn.");
        }
        submission.action = input.action === "take" ? "take" : "pass";
        submission.node = turn.node;
        match.actionLog.push(submission);
      } else {
        submission.choice = requiredText(input.choice, "Choice");
      }

      match.choices[actor.id] = submission;
      maybeLockPairMatch(round.gameId, match);
      return projectRound(data, round, actor);
    });
  }

  async closeMatch(actor: User, matchId: string, adjustments: Record<string, number> = {}) {
    return this.store.write((data) => {
      const match = getMatch(data, matchId);
      const round = getRound(data, match.roundId);
      const session = getSession(data, round.sessionId);
      assertTeacherOwns(data, actor, session);
      if (match.status !== "pending") return projectRound(data, round, actor);
      const missing = match.participantIds.filter((id) => !match.choices[id]);
      match.status = "teacher_closed";
      match.teacherClosed = true;
      match.missingUserIds = missing;
      match.lockedAt = nowIso();
      match.scores = Object.fromEntries(match.participantIds.map((id) => [id, adjustments[id] ?? 0]));
      match.resultNote = "Teacher closed incomplete match.";
      return projectRound(data, round, actor);
    });
  }

  async mergeFocalGroups(actor: User, roundId: string, input: { prompt: PromptKey; sourceKeys: string[]; label: string }) {
    return this.store.write((data) => {
      const round = getRound(data, roundId);
      assertTeacherOwns(data, actor, getSession(data, round.sessionId));
      if (round.gameId !== "focal-points") throw new AppError(400, "Round is not Focal Points.");
      const merge: FocalMerge = {
        id: randomUUID(),
        roundId,
        prompt: input.prompt,
        sourceKeys: input.sourceKeys,
        label: requiredText(input.label, "Merged label"),
        createdAt: nowIso(),
      };
      data.focalMerges.push(merge);
      return projectRound(data, round, actor);
    });
  }

  async closeRound(actor: User, roundId: string) {
    return this.store.write((data) => {
      const round = getRound(data, roundId);
      const session = getSession(data, round.sessionId);
      assertTeacherOwns(data, actor, session);
      if (round.status === "closed") return projectRound(data, round, actor);
      const now = nowIso();
      const game = getGame(round.gameId);
      const existing = data.scoreEntries.some((entry) => entry.roundId === round.id);
      if (!existing) {
        if (game.decisionKind === "focal") {
          const responses = data.focalResponses.filter((response) => response.roundId === round.id);
          const merges = data.focalMerges.filter((merge) => merge.roundId === round.id);
          const nicknames = Object.fromEntries(data.users.map((user) => [user.id, user.nickname]));
          data.scoreEntries.push(...makeScoreEntries(session.id, round.id, undefined, scoreFocalPoints(responses, merges, nicknames), "focal", now));
        } else if (game.decisionKind === "coordination" && game.mode === "class") {
          const match = classMatchForRound(data, round);
          const participants = data.participants.filter((item) => item.sessionId === session.id).map((item) => item.userId);
          data.scoreEntries.push(
            ...makeScoreEntries(session.id, round.id, match.id, scoreClassCoordination(match.choices, participants), "coordination", now),
          );
        } else {
          for (const match of data.matches.filter((item) => item.roundId === round.id && item.status === "pending")) {
            const result = scoreMatch(round.gameId, match);
            if (result) {
              match.status = "locked";
              match.lockedAt = now;
              match.scores = result.scores;
              match.resultNote = result.note;
              continue;
            }
            match.status = "teacher_closed";
            match.teacherClosed = true;
            match.missingUserIds = match.participantIds.filter((id) => !match.choices[id]);
            match.lockedAt = now;
            match.scores = Object.fromEntries(match.participantIds.map((id) => [id, 0]));
            match.resultNote = "Teacher closed incomplete match.";
          }
          const scored = data.matches
            .filter((match) => match.roundId === round.id)
            .map((match) => ({ match, result: scoreMatch(round.gameId, match) }))
            .filter((item): item is { match: Match; result: { scores: Record<string, number>; note: string } } => item.result !== null);
          const aggregate = aggregateRoundScores(scored);
          data.scoreEntries.push(
            ...Object.entries(aggregate).map(([userId, score]) => ({
              id: randomUUID(),
              sessionId: session.id,
              roundId: round.id,
              userId,
              score,
              reason: "round-close",
              teacherClosed: scored.some((item) => item.match.teacherClosed && item.match.participantIds.includes(userId)),
              adjustedByTeacher: false,
              createdAt: now,
            } satisfies ScoreEntry)),
          );
        }
      }
      round.status = "closed";
      round.closedAt = now;
      return projectRound(data, round, actor);
    });
  }

  async getRound(actor: User, roundId: string) {
    return this.store.read((data) => {
      const round = getRound(data, roundId);
      assertCanSeeSession(data, actor, getSession(data, round.sessionId));
      return projectRound(data, round, actor);
    });
  }

  async getScoreboard(actor: User, sessionId: string) {
    return this.store.read((data) => {
      const session = getSession(data, sessionId);
      assertCanSeeSession(data, actor, session);
      return sessionScoreboard(data, session.id, actor);
    });
  }

  async getLeaderboard(actor?: User) {
    return this.store.read((data) => allTimeLeaderboard(data, actor?.role ?? "student"));
  }

  async getProfile(actor: User) {
    return this.store.read((data) => {
      if (actor.role !== "student") return { user: privateUser(actor), history: [], leaderboard: allTimeLeaderboard(data, actor.role) };
      const history = data.classSessions.map((session) => ({
        session,
        total: data.scoreEntries
          .filter((entry) => entry.sessionId === session.id && entry.userId === actor.id)
          .reduce((sum, entry) => sum + entry.score, 0),
      }));
      return { user: privateUser(actor), history, leaderboard: allTimeLeaderboard(data, actor.role) };
    });
  }

  async exportSession(actor: User, sessionId: string): Promise<string> {
    return this.store.read((data) => {
      const session = getSession(data, sessionId);
      assertTeacherOwns(data, actor, session);
      const rows = exportRows(data, session);
      return rows.map((row) => row.map(csvCell).join(",")).join("\n") + "\n";
    });
  }

  async adminArchive(actor: User) {
    if (actor.role !== "superadmin") throw new AppError(403, "Only super admin can see the global archive.");
    return this.store.read((data) => ({
      rounds: archiveRoundRows(data),
    }));
  }

  async exportAdminRounds(actor: User): Promise<string> {
    if (actor.role !== "superadmin") throw new AppError(403, "Only super admin can export the global archive.");
    return this.store.read((data) => archiveRoundCsvRows(data).map((row) => row.map(csvCell).join(",")).join("\n") + "\n");
  }

  async exportAdminChoices(actor: User): Promise<string> {
    if (actor.role !== "superadmin") throw new AppError(403, "Only super admin can export the global archive.");
    return this.store.read((data) => archiveChoiceCsvRows(data).map((row) => row.map(csvCell).join(",")).join("\n") + "\n");
  }
}

function archiveRoundRows(data: AppData) {
  return [...data.rounds]
    .sort((a, b) => Date.parse(b.closedAt ?? b.createdAt) - Date.parse(a.closedAt ?? a.createdAt))
    .map((round) => {
      const session = getSession(data, round.sessionId);
      const teacher = getUser(data, session.teacherId);
      const game = getGame(round.gameId);
      const matches = data.matches.filter((match) => match.roundId === round.id);
      return {
        roundId: round.id,
        sessionId: session.id,
        sessionName: session.name,
        teacherNickname: teacher.nickname,
        teacherRealName: teacher.realName,
        gameId: round.gameId,
        gameTitle: game.title,
        status: round.status,
        createdAt: round.createdAt,
        closedAt: round.closedAt,
        participantCount: data.participants.filter((participant) => participant.sessionId === session.id).length,
        matchCount: matches.length,
        choiceCount: choiceRowsForRound(data, round).length,
      };
    });
}

function archiveRoundCsvRows(data: AppData): string[][] {
  return [
    [
      "round_id",
      "session_id",
      "session_name",
      "teacher_nickname",
      "teacher_real_name",
      "game_id",
      "game_title",
      "round_status",
      "created_at",
      "closed_at",
      "participant_count",
      "match_count",
      "choice_count",
    ],
    ...archiveRoundRows(data).map((row) => [
      row.roundId,
      row.sessionId,
      row.sessionName,
      row.teacherNickname,
      row.teacherRealName,
      row.gameId,
      row.gameTitle,
      row.status,
      row.createdAt,
      row.closedAt ?? "",
      String(row.participantCount),
      String(row.matchCount),
      String(row.choiceCount),
    ]),
  ];
}

function archiveChoiceCsvRows(data: AppData): string[][] {
  return [
    [
      "round_id",
      "session_name",
      "game_id",
      "game_title",
      "match_id",
      "match_status",
      "student_real_name",
      "student_nickname",
      "sex_category",
      "role",
      "submitted_at",
      "choice",
      "offer",
      "response",
      "action",
      "node",
      "song",
      "place",
      "song_group",
      "place_group",
      "score",
      "result_note",
    ],
    ...data.rounds.flatMap((round) => choiceRowsForRound(data, round)),
  ];
}

function choiceRowsForRound(data: AppData, round: Round): string[][] {
  const session = getSession(data, round.sessionId);
  const game = getGame(round.gameId);
  const scoreByUserId = new Map(
    data.scoreEntries.filter((entry) => entry.roundId === round.id).map((entry) => [entry.userId, entry.score]),
  );
  if (game.decisionKind === "focal") {
    const nicknames = Object.fromEntries(data.users.map((user) => [user.id, user.nickname]));
    const focalGroups = buildFocalGroups(
      data.focalResponses.filter((item) => item.roundId === round.id),
      data.focalMerges.filter((item) => item.roundId === round.id),
      nicknames,
    );
    return data.focalResponses
      .filter((response) => response.roundId === round.id)
      .map((response) => {
        const user = getUser(data, response.userId);
        return [
          round.id,
          session.name,
          round.gameId,
          game.title,
          "",
          round.status,
          user.realName,
          user.nickname,
          user.sex ?? "",
          "",
          response.submittedAt,
          "",
          "",
          "",
          "",
          "",
          response.song,
          response.place,
          findFocalLabel(focalGroups.song, user.id, response.song),
          findFocalLabel(focalGroups.place, user.id, response.place),
          String(scoreByUserId.get(user.id) ?? ""),
          "",
        ];
      });
  }

  return data.matches
    .filter((match) => match.roundId === round.id)
    .flatMap((match) =>
      match.participantIds.map((userId) => {
        const user = getUser(data, userId);
        const submission = match.choices[userId];
        return [
          round.id,
          session.name,
          round.gameId,
          game.title,
          match.id,
          match.status,
          user.realName,
          user.nickname,
          user.sex ?? "",
          match.roleByUserId[userId] ?? "",
          submission?.submittedAt ?? "",
          submission?.choice ?? "",
          typeof submission?.offer === "number" ? String(submission.offer) : "",
          submission?.response ?? "",
          submission?.action ?? "",
          typeof submission?.node === "number" ? String(submission.node) : "",
          submission?.song ?? "",
          submission?.place ?? "",
          "",
          "",
          String(scoreByUserId.get(user.id) ?? match.scores?.[user.id] ?? ""),
          match.resultNote ?? "",
        ];
      }),
    );
}

function maybeLockPairMatch(gameId: GameId, match: Match): void {
  const result = scoreMatch(gameId, match);
  if (!result) return;
  match.status = "locked";
  match.lockedAt = nowIso();
  match.scores = result.scores;
  match.resultNote = result.note;
}

function maybeLockClassCoordination(data: AppData, round: Round, match: Match): void {
  const participants = data.participants.filter((item) => item.sessionId === round.sessionId);
  if (participants.every((participant) => match.choices[participant.userId])) {
    const result = scoreClassCoordination(
      match.choices,
      participants.map((participant) => participant.userId),
    );
    match.status = "locked";
    match.lockedAt = nowIso();
    match.scores = result.scores;
    match.resultNote = result.note;
  }
}

function classMatchForRound(data: AppData, round: Round): Match {
  let match = data.matches.find((item) => item.roundId === round.id);
  if (!match) {
    const participants = data.participants.filter((item) => item.sessionId === round.sessionId);
    match = {
      id: randomUUID(),
      roundId: round.id,
      participantIds: participants.map((item) => item.userId),
      roleByUserId: Object.fromEntries(participants.map((item) => [item.userId, "player1" as PlayerRole])),
      status: "pending",
      choices: {},
      actionLog: [],
    };
    data.matches.push(match);
  }
  return match;
}

function upsertFocalResponse(data: AppData, roundId: string, userId: string, song: string, place: string): FocalResponse {
  const existing = data.focalResponses.find((item) => item.roundId === roundId && item.userId === userId);
  if (existing) {
    existing.song = song;
    existing.place = place;
    existing.submittedAt = nowIso();
    return existing;
  }
  const response: FocalResponse = {
    id: randomUUID(),
    roundId,
    userId,
    song,
    place,
    submittedAt: nowIso(),
  };
  data.focalResponses.push(response);
  return response;
}

function exportRows(data: AppData, session: ClassSession): string[][] {
  const header = [
    "real_name",
    "nickname",
    "sex_category",
    "session",
    "date",
    "game",
    "round",
    "role",
    "match_identity",
    "choices",
    "score",
    "cumulative_session_total",
    "teacher_closed",
    "manual_adjusted",
    "focal_original",
    "focal_group",
  ];
  const rows = [header];
  const running = new Map<string, number>();
  const nicknames = Object.fromEntries(data.users.map((user) => [user.id, user.nickname]));
  for (const entry of data.scoreEntries.filter((item) => item.sessionId === session.id)) {
    const user = getUser(data, entry.userId);
    running.set(user.id, (running.get(user.id) ?? 0) + entry.score);
    const round = getRound(data, entry.roundId);
    const match = entry.matchId ? data.matches.find((item) => item.id === entry.matchId) : undefined;
    const choices = match ? JSON.stringify(match.choices[user.id] ?? {}) : "";
    const focal = data.focalResponses.find((item) => item.roundId === round.id && item.userId === user.id);
    const focalGroups =
      focal && round.gameId === "focal-points"
        ? buildFocalGroups(
            data.focalResponses.filter((item) => item.roundId === round.id),
            data.focalMerges.filter((item) => item.roundId === round.id),
            nicknames,
          )
        : undefined;
    const focalGroupLabel =
      focal && focalGroups
        ? [
            findFocalLabel(focalGroups.song, user.id, focal.song),
            findFocalLabel(focalGroups.place, user.id, focal.place),
          ].join(" / ")
        : "";
    rows.push([
      user.realName,
      user.nickname,
      user.sex ?? "",
      session.name,
      round.closedAt ?? round.createdAt,
      round.gameId,
      round.id,
      match?.roleByUserId[user.id] ?? "",
      match?.participantIds.map((id) => nicknames[id]).join(" vs ") ?? "class-wide",
      choices,
      String(entry.score),
      String(running.get(user.id) ?? entry.score),
      entry.teacherClosed ? "yes" : "no",
      entry.adjustedByTeacher ? "yes" : "no",
      focal ? `${focal.song} / ${focal.place}` : "",
      focalGroupLabel,
    ]);
  }
  return rows;
}

function findFocalLabel(groups: ReturnType<typeof buildFocalGroups>["song"], userId: string, original: string): string {
  return groups.find((group) => group.originals.some((item) => item.userId === userId && item.text === original))?.label ?? "";
}

function csvCell(value: string): string {
  const neutralized = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function ensureUniqueNickname(data: AppData, nickname: string, exceptUserId?: string): void {
  const normalized = normalizeNickname(nickname);
  if (!normalized) throw new AppError(400, "Nickname is required.");
  if (data.users.some((user) => user.nickname === normalized && user.id !== exceptUserId)) {
    throw new AppError(409, "Nickname is already taken.");
  }
}

function ensureParticipant(data: AppData, sessionId: string, userId: string): Participant {
  const existing = data.participants.find((item) => item.sessionId === sessionId && item.userId === userId);
  if (existing) return existing;
  const participant: Participant = { id: randomUUID(), sessionId, userId, joinedAt: nowIso() };
  data.participants.push(participant);
  return participant;
}

function uniqueJoinCode(data: AppData): string {
  let code = "";
  do {
    code = generateToken(8).replace(/[^A-Z0-9]/gi, "").slice(0, 10).toLocaleUpperCase("en");
  } while (code.length < 8 || data.classSessions.some((session) => session.joinCode === code));
  return code;
}

function getUser(data: AppData, userId: string): User {
  const user = data.users.find((item) => item.id === userId);
  if (!user) throw new AppError(404, "User not found.");
  return user;
}

function getSession(data: AppData, sessionId: string): ClassSession {
  const session = data.classSessions.find((item) => item.id === sessionId);
  if (!session) throw new AppError(404, "Session not found.");
  return session;
}

function getRound(data: AppData, roundId: string): Round {
  const round = data.rounds.find((item) => item.id === roundId);
  if (!round) throw new AppError(404, "Round not found.");
  return round;
}

function getMatch(data: AppData, matchId: string): Match {
  const match = data.matches.find((item) => item.id === matchId);
  if (!match) throw new AppError(404, "Match not found.");
  return match;
}

function assertCanSeeSession(data: AppData, actor: User, session: ClassSession): void {
  if (actor.role === "superadmin") return;
  if (actor.role === "teacher" && session.teacherId === actor.id) return;
  if (actor.role === "student" && data.participants.some((item) => item.sessionId === session.id && item.userId === actor.id)) {
    return;
  }
  throw new AppError(403, "Session is not available.");
}

function assertTeacherOwns(_data: AppData, actor: User, session: ClassSession): void {
  if (actor.role === "superadmin" || (actor.role === "teacher" && session.teacherId === actor.id)) return;
  throw new AppError(403, "Teacher does not own this session.");
}

function teacherCanSeeStudent(data: AppData, teacherId: string, studentId: string): boolean {
  const sessionIds = data.classSessions.filter((session) => session.teacherId === teacherId).map((session) => session.id);
  return data.participants.some((participant) => participant.userId === studentId && sessionIds.includes(participant.sessionId));
}

function requiredText(value: unknown, label: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new AppError(400, `${label} is required.`);
  }
  return value.trim();
}

function clampOffer(value: unknown): number {
  const offer = Number(value);
  if (!Number.isInteger(offer) || offer < 0 || offer > 10) {
    throw new AppError(400, "Offer must be an integer from 0 to 10.");
  }
  return offer;
}

function validatePassword(password: string): void {
  if (password.length < 6) {
    throw new AppError(400, "Password must have at least 6 characters.");
  }
}

async function firstMatchingResetCode<T extends { codeHash: string }>(codes: T[], raw: string): Promise<T | undefined> {
  for (const code of codes) {
    if (await verifySecret(raw, code.codeHash)) return code;
  }
  return undefined;
}

function defaultSessionName(): string {
  return `Class session ${new Date().toISOString().slice(0, 10)}`;
}
