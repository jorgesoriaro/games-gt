import { describe, expect, it } from "vitest";
import { getGame } from "../../src/domain/games";
import { buildMatches, createSeededRandom } from "../../src/domain/matching";
import type { Participant, Sex, User } from "../../src/shared/types";

function participant(userId: string): Participant {
  return { id: `p-${userId}`, sessionId: "session-1", userId, joinedAt: "2026-08-06T00:00:00.000Z" };
}

function student(id: string, sex: Sex): Pick<User, "id" | "sex"> {
  return { id, sex };
}

describe("matching", () => {
  it("reuses one same-sex student when an odd same-sex group cannot split exactly", () => {
    const users = [student("g1", "girl"), student("g2", "girl"), student("g3", "girl")];
    const matches = buildMatches(users.map((user) => participant(user.id)), users, getGame("bos-same-sex"), createSeededRandom(1));

    expect(matches).toHaveLength(2);
    expect(new Set(matches.flatMap((match) => match.participantIds)).size).toBe(3);
    expect(matches.every((match) => match.reusedUserId !== undefined)).toBe(true);
    expect(new Set(matches.map((match) => match.reusedUserId)).size).toBe(1);
  });

  it("pairs boy-vs-girl rounds by selected category and marks reused opponents", () => {
    const users = [
      student("g1", "girl"),
      student("g2", "girl"),
      student("g3", "girl"),
      student("b1", "boy"),
    ];
    const matches = buildMatches(users.map((user) => participant(user.id)), users, getGame("bos-boy-girl"), createSeededRandom(2));

    expect(matches).toHaveLength(3);
    expect(matches.filter((match) => match.reusedUserId === "b1")).toHaveLength(2);
    for (const match of matches) {
      expect(match.participantIds.map((id) => users.find((user) => user.id === id)?.sex).sort()).toEqual(["boy", "girl"]);
      expect(match.roleByUserId.b1).toBe("boy");
      const girlId = match.participantIds.find((id) => id !== "b1");
      expect(match.roleByUserId[girlId!]).toBe("girl");
    }
  });
});
