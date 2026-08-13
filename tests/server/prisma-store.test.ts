import { describe, expect, it } from "vitest";
import { appDataToPrismaRows, prismaRowsToAppData } from "../../src/server/prisma-store";
import type { AppData } from "../../src/shared/types";

const now = "2026-08-13T09:00:00.000Z";

describe("Prisma store mapping", () => {
  it("round-trips app data without changing public contracts", () => {
    const data: AppData = {
      users: [
        {
          id: "teacher-1",
          role: "teacher",
          nickname: "teacher",
          realName: "Teacher One",
          passwordHash: "hash",
          disabled: false,
          mustChangePassword: false,
          createdAt: now,
        },
        {
          id: "student-1",
          role: "student",
          nickname: "alice",
          realName: "Alice Real",
          sex: "girl",
          passwordHash: "hash",
          disabled: false,
          mustChangePassword: false,
          createdAt: now,
        },
      ],
      authSessions: [
        { id: "auth-1", userId: "student-1", csrfToken: "csrf", createdAt: now, expiresAt: now },
      ],
      classSessions: [
        {
          id: "session-1",
          teacherId: "teacher-1",
          name: "Class",
          joinCode: "ABC12345",
          joinCodeVersion: 2,
          active: true,
          blindReveal: true,
          excludedFromRankings: false,
          createdAt: now,
          updatedAt: now,
        },
      ],
      participants: [
        { id: "participant-1", sessionId: "session-1", userId: "student-1", joinedAt: now },
      ],
      rounds: [
        { id: "round-1", sessionId: "session-1", gameId: "pd-blind", status: "closed", options: ["A", "B"], cityLabel: "Pamplona", createdAt: now, closedAt: now },
      ],
      matches: [
        {
          id: "match-1",
          roundId: "round-1",
          participantIds: ["student-1", "student-2"],
          roleByUserId: { "student-1": "player1", "student-2": "player2" },
          status: "teacher_closed",
          choices: { "student-1": { userId: "student-1", submittedAt: now, choice: "Cooperate" } },
          actionLog: [],
          scores: { "student-1": 0, "student-2": 0 },
          teacherClosed: true,
          missingUserIds: ["student-2"],
          reusedUserId: "student-1",
          lockedAt: now,
          resultNote: "Teacher closed incomplete match.",
        },
      ],
      scoreEntries: [
        {
          id: "score-1",
          sessionId: "session-1",
          roundId: "round-1",
          userId: "student-1",
          score: -5,
          reason: "round-close",
          teacherClosed: true,
          adjustedByTeacher: false,
          createdAt: now,
        },
      ],
      focalResponses: [
        { id: "focal-1", roundId: "round-1", userId: "student-1", song: "Imagine", place: "Main Square", submittedAt: now },
      ],
      focalMerges: [
        { id: "merge-1", roundId: "round-1", prompt: "song", sourceKeys: ["song:imagine"], label: "Imagine", createdAt: now },
      ],
      resetCodes: [
        {
          id: "reset-1",
          userId: "student-1",
          codeHash: "hash",
          issuedByUserId: "teacher-1",
          expiresAt: now,
          usedAt: now,
          createdAt: now,
        },
      ],
    };

    const rows = appDataToPrismaRows(data);
    const roundTripped = prismaRowsToAppData(rows);

    expect(roundTripped).toEqual(data);
    expect(rows.users[0].role).toBe("TEACHER");
    expect(rows.matches[0].teacherClosed).toBe(true);
  });
});
