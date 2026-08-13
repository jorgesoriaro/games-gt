import { describe, expect, it } from "vitest";
import { participantViews, projectRound, sessionScoreboard } from "../../src/domain/privacy";
import type { AppData, ClassSession, Match, Round, User } from "../../src/shared/types";

const createdAt = "2026-08-06T00:00:00.000Z";

function user(id: string, role: User["role"], realName: string, extra: Partial<User> = {}): User {
  return {
    id,
    role,
    nickname: id,
    realName,
    passwordHash: "hash",
    createdAt,
    ...extra,
  };
}

describe("privacy projections", () => {
  it("hides real names, sex, and blind opponent identity from students until reveal", () => {
    const teacher = user("teacher", "teacher", "Prof. Smith");
    const alice = user("alice", "student", "Alice Real", { sex: "girl" });
    const bob = user("bob", "student", "Bob Real", { sex: "boy" });
    const session: ClassSession = {
      id: "session-1",
      teacherId: teacher.id,
      name: "Class",
      joinCode: "ABC12345",
      joinCodeVersion: 1,
      active: true,
      blindReveal: false,
      createdAt,
      updatedAt: createdAt,
    };
    const round: Round = { id: "round-1", sessionId: session.id, gameId: "pd-blind", status: "open", createdAt };
    const match: Match = {
      id: "match-1",
      roundId: round.id,
      participantIds: [alice.id, bob.id],
      roleByUserId: { alice: "player1", bob: "player2" },
      status: "pending",
      choices: {},
      actionLog: [],
    };
    const data: AppData = {
      users: [teacher, alice, bob],
      authSessions: [],
      classSessions: [session],
      participants: [
        { id: "pa", sessionId: session.id, userId: alice.id, joinedAt: createdAt },
        { id: "pb", sessionId: session.id, userId: bob.id, joinedAt: createdAt },
      ],
      rounds: [round],
      matches: [match],
      scoreEntries: [],
      focalResponses: [],
      focalMerges: [],
      resetCodes: [],
    };

    expect(participantViews(data, session.id, alice)[0]).not.toHaveProperty("realName");
    expect(sessionScoreboard(data, session.id, alice)[0]).not.toHaveProperty("sex");
    expect(projectRound(data, round, alice).matches[0].opponentNickname).toBeUndefined();

    session.blindReveal = true;
    expect(projectRound(data, round, alice).matches[0].opponentNickname).toBe("bob");
    expect(participantViews(data, session.id, teacher)[0]).toHaveProperty("realName", "Alice Real");
  });
});
