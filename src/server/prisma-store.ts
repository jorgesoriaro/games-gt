import { Prisma, PrismaClient } from "@prisma/client";
import type {
  AppData,
  AuthSession,
  ChoiceSubmission,
  ClassSession,
  FocalMerge,
  FocalResponse,
  Match,
  Participant,
  PlayerRole,
  PromptKey,
  ResetCode,
  Role,
  Round,
  RoundStatus,
  ScoreEntry,
  Sex,
  User,
} from "../shared/types";
import type { AppStore } from "./store";

type Dateish = string | Date;
type DbClient = PrismaClient | Prisma.TransactionClient;

export type PrismaRows = {
  users: Array<{
    id: string;
    role: string;
    nickname: string;
    realName: string;
    sex: string | null;
    passwordHash: string;
    disabled: boolean;
    mustChangePassword: boolean;
    createdAt: Dateish;
  }>;
  classSessions: Array<{
    id: string;
    teacherId: string;
    name: string;
    joinCode: string;
    joinCodeVersion: number;
    active: boolean;
    blindReveal: boolean;
    excludedFromRankings: boolean;
    deletedAt: Dateish | null;
    createdAt: Dateish;
    updatedAt: Dateish;
  }>;
  participants: Array<{
    id: string;
    sessionId: string;
    userId: string;
    joinedAt: Dateish;
  }>;
  rounds: Array<{
    id: string;
    sessionId: string;
    gameId: string;
    status: string;
    options: unknown;
    cityLabel: string | null;
    createdAt: Dateish;
    closedAt: Dateish | null;
  }>;
  matches: Array<{
    id: string;
    roundId: string;
    status: string;
    participantIds: unknown;
    roleByUserId: unknown;
    choices: unknown;
    actionLog: unknown;
    scores: unknown;
    teacherClosed: boolean;
    reusedUserId: string | null;
    missingUserIds: unknown;
    resultNote: string | null;
    lockedAt: Dateish | null;
  }>;
  scoreEntries: Array<{
    id: string;
    sessionId: string;
    roundId: string;
    matchId: string | null;
    userId: string;
    score: number;
    reason: string;
    teacherClosed: boolean;
    adjustedByTeacher: boolean;
    createdAt: Dateish;
  }>;
  focalResponses: Array<{
    id: string;
    roundId: string;
    userId: string;
    song: string;
    place: string;
    submittedAt: Dateish;
  }>;
  focalMerges: Array<{
    id: string;
    roundId: string;
    prompt: string;
    sourceKeys: unknown;
    label: string;
    createdAt: Dateish;
  }>;
  authSessions: Array<{
    id: string;
    userId: string;
    csrfToken: string;
    createdAt: Dateish;
    expiresAt: Dateish;
  }>;
  resetCodes: Array<{
    id: string;
    userId: string;
    codeHash: string;
    issuedByUserId: string;
    expiresAt: Dateish;
    usedAt: Dateish | null;
    createdAt: Dateish;
  }>;
};

export class PrismaStore implements AppStore {
  private queue = Promise.resolve();

  constructor(private readonly prisma = new PrismaClient()) {}

  static async load(databaseUrl?: string): Promise<PrismaStore> {
    const store = new PrismaStore(
      databaseUrl
        ? new PrismaClient({
            datasources: {
              db: { url: databaseUrl },
            },
          })
        : undefined,
    );
    await store.prisma.$connect();
    return store;
  }

  async read<T>(fn: (data: AppData) => T): Promise<T> {
    await this.queue;
    return fn(await loadAppData(this.prisma));
  }

  async write<T>(fn: (data: AppData) => T | Promise<T>): Promise<T> {
    const next = this.queue.then(async () =>
      this.prisma.$transaction(
        async (tx: Prisma.TransactionClient) => {
          const data = await loadAppData(tx);
          const result = await fn(data);
          await replaceAppData(tx, data);
          return result;
        },
        {
          maxWait: Number(process.env.DB_TX_MAX_WAIT_MS ?? 5_000),
          timeout: Number(process.env.DB_TX_TIMEOUT_MS ?? 30_000),
        },
      ),
    );
    this.queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  async disconnect(): Promise<void> {
    await this.prisma.$disconnect();
  }
}

export async function loadAppData(client: DbClient): Promise<AppData> {
  const [
    users,
    classSessions,
    participants,
    rounds,
    matches,
    scoreEntries,
    focalResponses,
    focalMerges,
    authSessions,
    resetCodes,
  ] = await Promise.all([
    client.user.findMany({ orderBy: { createdAt: "asc" } }),
    client.classSession.findMany({ orderBy: { createdAt: "asc" } }),
    client.participant.findMany({ orderBy: { joinedAt: "asc" } }),
    client.round.findMany({ orderBy: { createdAt: "asc" } }),
    client.match.findMany({ orderBy: { id: "asc" } }),
    client.scoreEntry.findMany({ orderBy: { createdAt: "asc" } }),
    client.focalResponse.findMany({ orderBy: { submittedAt: "asc" } }),
    client.focalMerge.findMany({ orderBy: { createdAt: "asc" } }),
    client.authSession.findMany({ orderBy: { createdAt: "asc" } }),
    client.resetCode.findMany({ orderBy: { createdAt: "asc" } }),
  ]);

  return prismaRowsToAppData({
    users,
    classSessions,
    participants,
    rounds,
    matches,
    scoreEntries,
    focalResponses,
    focalMerges,
    authSessions,
    resetCodes,
  });
}

export async function replaceAppData(client: Prisma.TransactionClient, data: AppData): Promise<void> {
  const rows = appDataToPrismaRows(data);
  await client.resetCode.deleteMany();
  await client.authSession.deleteMany();
  await client.focalMerge.deleteMany();
  await client.focalResponse.deleteMany();
  await client.scoreEntry.deleteMany();
  await client.match.deleteMany();
  await client.round.deleteMany();
  await client.participant.deleteMany();
  await client.classSession.deleteMany();
  await client.user.deleteMany();

  if (rows.users.length) await client.user.createMany({ data: rows.users as never });
  if (rows.classSessions.length) await client.classSession.createMany({ data: rows.classSessions as never });
  if (rows.participants.length) await client.participant.createMany({ data: rows.participants as never });
  if (rows.rounds.length) await client.round.createMany({ data: rows.rounds as never });
  if (rows.matches.length) await client.match.createMany({ data: rows.matches as never });
  if (rows.scoreEntries.length) await client.scoreEntry.createMany({ data: rows.scoreEntries as never });
  if (rows.focalResponses.length) await client.focalResponse.createMany({ data: rows.focalResponses as never });
  if (rows.focalMerges.length) await client.focalMerge.createMany({ data: rows.focalMerges as never });
  if (rows.authSessions.length) await client.authSession.createMany({ data: rows.authSessions as never });
  if (rows.resetCodes.length) await client.resetCode.createMany({ data: rows.resetCodes as never });
}

export function appDataToPrismaRows(data: AppData): PrismaRows {
  return {
    users: data.users.map((user) => ({
      id: user.id,
      role: toDbRole(user.role),
      nickname: user.nickname,
      realName: user.realName,
      sex: user.sex ? toDbSex(user.sex) : null,
      passwordHash: user.passwordHash,
      disabled: user.disabled ?? false,
      mustChangePassword: user.mustChangePassword ?? false,
      createdAt: toDate(user.createdAt),
    })),
    classSessions: data.classSessions.map((session) => ({
      id: session.id,
      teacherId: session.teacherId,
      name: session.name,
      joinCode: session.joinCode,
      joinCodeVersion: session.joinCodeVersion,
      active: session.active,
      blindReveal: session.blindReveal,
      excludedFromRankings: session.excludedFromRankings ?? false,
      deletedAt: toNullableDate(session.deletedAt),
      createdAt: toDate(session.createdAt),
      updatedAt: toDate(session.updatedAt),
    })),
    participants: data.participants.map((participant) => ({
      id: participant.id,
      sessionId: participant.sessionId,
      userId: participant.userId,
      joinedAt: toDate(participant.joinedAt),
    })),
    rounds: data.rounds.map((round) => ({
      id: round.id,
      sessionId: round.sessionId,
      gameId: round.gameId,
      status: toDbRoundStatus(round.status),
      options: toJsonOrNull(round.options),
      cityLabel: round.cityLabel ?? null,
      createdAt: toDate(round.createdAt),
      closedAt: toNullableDate(round.closedAt),
    })),
    matches: data.matches.map((match) => ({
      id: match.id,
      roundId: match.roundId,
      status: toDbMatchStatus(match.status),
      participantIds: match.participantIds,
      roleByUserId: match.roleByUserId,
      choices: match.choices,
      actionLog: match.actionLog,
      scores: toJsonOrNull(match.scores),
      teacherClosed: match.teacherClosed ?? false,
      reusedUserId: match.reusedUserId ?? null,
      missingUserIds: toJsonOrNull(match.missingUserIds),
      resultNote: match.resultNote ?? null,
      lockedAt: toNullableDate(match.lockedAt),
    })),
    scoreEntries: data.scoreEntries.map((entry) => ({
      id: entry.id,
      sessionId: entry.sessionId,
      roundId: entry.roundId,
      matchId: entry.matchId ?? null,
      userId: entry.userId,
      score: entry.score,
      reason: entry.reason,
      teacherClosed: entry.teacherClosed ?? false,
      adjustedByTeacher: entry.adjustedByTeacher ?? false,
      createdAt: toDate(entry.createdAt),
    })),
    focalResponses: data.focalResponses.map((response) => ({
      id: response.id,
      roundId: response.roundId,
      userId: response.userId,
      song: response.song,
      place: response.place,
      submittedAt: toDate(response.submittedAt),
    })),
    focalMerges: data.focalMerges.map((merge) => ({
      id: merge.id,
      roundId: merge.roundId,
      prompt: merge.prompt,
      sourceKeys: merge.sourceKeys,
      label: merge.label,
      createdAt: toDate(merge.createdAt),
    })),
    authSessions: data.authSessions.map((session) => ({
      id: session.id,
      userId: session.userId,
      csrfToken: session.csrfToken,
      createdAt: toDate(session.createdAt),
      expiresAt: toDate(session.expiresAt),
    })),
    resetCodes: data.resetCodes.map((code) => ({
      id: code.id,
      userId: code.userId,
      codeHash: code.codeHash,
      issuedByUserId: code.issuedByUserId,
      expiresAt: toDate(code.expiresAt),
      usedAt: toNullableDate(code.usedAt),
      createdAt: toDate(code.createdAt),
    })),
  };
}

export function prismaRowsToAppData(rows: PrismaRows): AppData {
  return {
    users: rows.users.map((row) => withoutUndefined({
      id: row.id,
      role: fromDbRole(row.role),
      nickname: row.nickname,
      realName: row.realName,
      sex: row.sex ? fromDbSex(row.sex) : undefined,
      passwordHash: row.passwordHash,
      disabled: row.disabled,
      mustChangePassword: row.mustChangePassword,
      createdAt: toIso(row.createdAt),
    })),
    authSessions: rows.authSessions.map((row): AuthSession => ({
      id: row.id,
      userId: row.userId,
      csrfToken: row.csrfToken,
      createdAt: toIso(row.createdAt),
      expiresAt: toIso(row.expiresAt),
    })),
    classSessions: rows.classSessions.map((row) => withoutUndefined({
      id: row.id,
      teacherId: row.teacherId,
      name: row.name,
      joinCode: row.joinCode,
      joinCodeVersion: row.joinCodeVersion,
      active: row.active,
      blindReveal: row.blindReveal,
      excludedFromRankings: row.excludedFromRankings,
      deletedAt: row.deletedAt ? toIso(row.deletedAt) : undefined,
      createdAt: toIso(row.createdAt),
      updatedAt: toIso(row.updatedAt),
    })),
    participants: rows.participants.map((row): Participant => ({
      id: row.id,
      sessionId: row.sessionId,
      userId: row.userId,
      joinedAt: toIso(row.joinedAt),
    })),
    rounds: rows.rounds.map((row) => withoutUndefined({
      id: row.id,
      sessionId: row.sessionId,
      gameId: row.gameId as Round["gameId"],
      status: fromDbRoundStatus(row.status),
      options: fromJsonArray<string>(row.options),
      cityLabel: row.cityLabel ?? undefined,
      createdAt: toIso(row.createdAt),
      closedAt: row.closedAt ? toIso(row.closedAt) : undefined,
    })),
    matches: rows.matches.map((row) => withoutUndefined({
      id: row.id,
      roundId: row.roundId,
      participantIds: fromJsonArray<string>(row.participantIds) ?? [],
      roleByUserId: row.roleByUserId as Record<string, PlayerRole>,
      status: fromDbMatchStatus(row.status),
      choices: row.choices as Record<string, ChoiceSubmission>,
      actionLog: fromJsonArray<ChoiceSubmission>(row.actionLog) ?? [],
      scores: row.scores ? row.scores as Record<string, number> : undefined,
      teacherClosed: row.teacherClosed,
      missingUserIds: fromJsonArray<string>(row.missingUserIds),
      reusedUserId: row.reusedUserId ?? undefined,
      lockedAt: row.lockedAt ? toIso(row.lockedAt) : undefined,
      resultNote: row.resultNote ?? undefined,
    })),
    scoreEntries: rows.scoreEntries.map((row) => withoutUndefined({
      id: row.id,
      sessionId: row.sessionId,
      roundId: row.roundId,
      matchId: row.matchId ?? undefined,
      userId: row.userId,
      score: row.score,
      reason: row.reason,
      teacherClosed: row.teacherClosed,
      adjustedByTeacher: row.adjustedByTeacher,
      createdAt: toIso(row.createdAt),
    })),
    focalResponses: rows.focalResponses.map((row): FocalResponse => ({
      id: row.id,
      roundId: row.roundId,
      userId: row.userId,
      song: row.song,
      place: row.place,
      submittedAt: toIso(row.submittedAt),
    })),
    focalMerges: rows.focalMerges.map((row): FocalMerge => ({
      id: row.id,
      roundId: row.roundId,
      prompt: row.prompt as PromptKey,
      sourceKeys: fromJsonArray<string>(row.sourceKeys) ?? [],
      label: row.label,
      createdAt: toIso(row.createdAt),
    })),
    resetCodes: rows.resetCodes.map((row) => withoutUndefined({
      id: row.id,
      userId: row.userId,
      codeHash: row.codeHash,
      issuedByUserId: row.issuedByUserId,
      expiresAt: toIso(row.expiresAt),
      usedAt: row.usedAt ? toIso(row.usedAt) : undefined,
      createdAt: toIso(row.createdAt),
    })),
  };
}

function toDbRole(role: Role): string {
  return role === "superadmin" ? "SUPER_ADMIN" : role.toLocaleUpperCase("en");
}

function fromDbRole(role: string): Role {
  if (role === "SUPER_ADMIN") return "superadmin";
  return role.toLocaleLowerCase("en") as Role;
}

function toDbSex(sex: Sex): string {
  return sex.toLocaleUpperCase("en");
}

function fromDbSex(sex: string): Sex {
  return sex.toLocaleLowerCase("en") as Sex;
}

function toDbRoundStatus(status: RoundStatus): string {
  return status.toLocaleUpperCase("en");
}

function fromDbRoundStatus(status: string): RoundStatus {
  return status.toLocaleLowerCase("en") as RoundStatus;
}

function toDbMatchStatus(status: Match["status"]): string {
  if (status === "teacher_closed") return "TEACHER_CLOSED";
  return status.toLocaleUpperCase("en");
}

function fromDbMatchStatus(status: string): Match["status"] {
  if (status === "TEACHER_CLOSED") return "teacher_closed";
  return status.toLocaleLowerCase("en") as Match["status"];
}

function toDate(value: string): Date {
  return new Date(value);
}

function toNullableDate(value: string | undefined): Date | null {
  return value ? toDate(value) : null;
}

function toIso(value: Dateish): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function toJsonOrNull(value: unknown): unknown {
  return value === undefined ? Prisma.DbNull : value;
}

function fromJsonArray<T>(value: unknown): T[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  return value as T[];
}

function withoutUndefined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)) as T;
}
