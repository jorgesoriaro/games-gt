import { getGame, isBlindGame } from "./games";
import type {
  AppData,
  ClassSession,
  Match,
  MatchView,
  ParticipantView,
  PrivateUser,
  Role,
  Round,
  RoundView,
  ScoreRow,
  User,
} from "../shared/types";
import { buildFocalGroups } from "./focal";

export function privateUser(user: User): PrivateUser {
  return {
    id: user.id,
    nickname: user.nickname,
    realName: user.realName,
    role: user.role,
    sex: user.sex,
    disabled: user.disabled,
    mustChangePassword: user.mustChangePassword,
  };
}

export function participantViews(data: AppData, sessionId: string, viewer: User): ParticipantView[] {
  const participants = data.participants.filter((item) => item.sessionId === sessionId);
  return participants.map((participant) => {
    const user = findUser(data, participant.userId);
    const canSeePrivate = viewer.role === "superadmin" || (viewer.role === "teacher" && ownsSession(data, viewer.id, sessionId));
    return {
      userId: user.id,
      nickname: user.nickname,
      ...(canSeePrivate ? { realName: user.realName, sex: user.sex } : {}),
      joinedAt: participant.joinedAt,
    };
  });
}

export function projectRound(data: AppData, round: Round, viewer: User): RoundView {
  const matches = data.matches
    .filter((match) => match.roundId === round.id)
    .map((match) => projectMatch(data, round, match, viewer))
    .filter((match): match is MatchView => match !== null);

  const game = getGame(round.gameId);
  const focal =
    game.decisionKind === "focal" && canSeeTeacherProjection(data, viewer, round.sessionId)
      ? {
          responses: data.focalResponses.filter((response) => response.roundId === round.id),
          groups: buildFocalGroups(
            data.focalResponses.filter((response) => response.roundId === round.id),
            data.focalMerges.filter((merge) => merge.roundId === round.id),
            Object.fromEntries(data.users.map((user) => [user.id, user.nickname])),
          ),
          confirmed: round.status === "closed",
        }
      : undefined;

  return { round, matches, focal };
}

export function projectMatch(data: AppData, round: Round, match: Match, viewer: User): MatchView | null {
  const session = findSession(data, round.sessionId);
  const teacherView = canSeeTeacherProjection(data, viewer, session.id);
  const studentInMatch = viewer.role === "student" && match.participantIds.includes(viewer.id);
  if (!teacherView && !studentInMatch) {
    return null;
  }

  const opponentId = match.participantIds.find((id) => id !== viewer.id);
  const opponent = opponentId ? findUser(data, opponentId) : undefined;
  const game = getGame(round.gameId);
  const revealOpponent = teacherView || !isBlindGame(game.id) || session.blindReveal;
  const revealSex = teacherView || game.sexMode !== undefined;

  return {
    id: match.id,
    roundId: match.roundId,
    status: match.status,
    opponentNickname: opponent && revealOpponent ? opponent.nickname : undefined,
    opponentSex: opponent && revealSex ? opponent.sex : undefined,
    role: match.roleByUserId[viewer.id],
    choices: teacherView ? match.choices : pickOwnChoice(match, viewer.id),
    scores: teacherView || match.status !== "pending" ? match.scores : undefined,
    resultNote: match.status !== "pending" || teacherView ? match.resultNote : undefined,
    missingUserIds: teacherView ? match.missingUserIds : undefined,
  };
}

export function sessionScoreboard(data: AppData, sessionId: string, viewer: User): ScoreRow[] {
  const participants = data.participants.filter((participant) => participant.sessionId === sessionId);
  const canSeePrivate = viewer.role === "superadmin" || (viewer.role === "teacher" && ownsSession(data, viewer.id, sessionId));
  return participants
    .map((participant) => {
      const user = findUser(data, participant.userId);
      const sessionTotal = sumScores(
        data.scoreEntries.filter((entry) => entry.sessionId === sessionId && entry.userId === user.id),
      );
      return {
        userId: user.id,
        nickname: user.nickname,
        ...(canSeePrivate ? { realName: user.realName, sex: user.sex } : {}),
        sessionTotal,
      };
    })
    .sort((a, b) => b.sessionTotal - a.sessionTotal || a.nickname.localeCompare(b.nickname));
}

export function allTimeLeaderboard(data: AppData, viewerRole: Role = "student"): ScoreRow[] {
  const excludedSessions = new Set(
    data.classSessions.filter((session) => session.excludedFromRankings).map((session) => session.id),
  );
  return data.users
    .filter((user) => user.role === "student")
    .map((user) => {
      const scores = data.scoreEntries.filter(
        (entry) => entry.userId === user.id && !excludedSessions.has(entry.sessionId),
      );
      return {
        userId: user.id,
        nickname: user.nickname,
        ...(viewerRole === "superadmin" ? { realName: user.realName, sex: user.sex } : {}),
        sessionTotal: sumScores(scores),
        allTimeTotal: sumScores(scores),
      };
    })
    .sort((a, b) => (b.allTimeTotal ?? 0) - (a.allTimeTotal ?? 0) || a.nickname.localeCompare(b.nickname));
}

function pickOwnChoice(match: Match, userId: string): Record<string, Match["choices"][string]> {
  return match.choices[userId] ? { [userId]: match.choices[userId] } : {};
}

function canSeeTeacherProjection(data: AppData, viewer: User, sessionId: string): boolean {
  return viewer.role === "superadmin" || (viewer.role === "teacher" && ownsSession(data, viewer.id, sessionId));
}

function ownsSession(data: AppData, teacherId: string, sessionId: string): boolean {
  return data.classSessions.some((session) => session.id === sessionId && session.teacherId === teacherId);
}

function findUser(data: AppData, userId: string): User {
  const user = data.users.find((item) => item.id === userId);
  if (!user) throw new Error(`Missing user ${userId}`);
  return user;
}

function findSession(data: AppData, sessionId: string): ClassSession {
  const session = data.classSessions.find((item) => item.id === sessionId);
  if (!session) throw new Error(`Missing session ${sessionId}`);
  return session;
}

function sumScores(scores: Array<{ score: number }>): number {
  return Math.round(scores.reduce((sum, entry) => sum + entry.score, 0) * 100) / 100;
}
