import { describe, expect, it } from "vitest";
import { nextCentipedeTurn, scoreMatch } from "../../src/domain/scoring";
import type { ChoiceSubmission, GameId, Match, PlayerRole } from "../../src/shared/types";

function match(
  gameId: GameId,
  participantIds: string[],
  roles: Record<string, PlayerRole>,
  choices: Record<string, Partial<ChoiceSubmission>>,
  actionLog: Array<Partial<ChoiceSubmission>> = [],
): Match {
  return {
    id: `${gameId}-match`,
    roundId: "round-1",
    participantIds,
    roleByUserId: roles,
    status: "pending",
    choices: Object.fromEntries(
      Object.entries(choices).map(([userId, choice]) => [userId, { userId, submittedAt: "2026-08-06T00:00:00.000Z", ...choice }]),
    ),
    actionLog: actionLog.map((choice, index) => ({
      userId: String(choice.userId),
      submittedAt: "2026-08-06T00:00:00.000Z",
      node: index + 1,
      ...choice,
    })),
  };
}

describe("scoring", () => {
  it("scores prisoner's dilemma with rewards and temptation bounded to the requested range", () => {
    const result = scoreMatch("pd-known", match(
      "pd-known",
      ["alice", "bob"],
      { alice: "player1", bob: "player2" },
      { alice: { choice: "Cooperate" }, bob: { choice: "Defect" } },
    ));

    expect(result?.scores).toEqual({ alice: -5, bob: 10 });
  });

  it("scores matching pennies as a zero-sum role game", () => {
    const heads = scoreMatch("matching-pennies", match(
      "matching-pennies",
      ["alice", "bob"],
      { alice: "first", bob: "second" },
      { alice: { choice: "Heads" }, bob: { choice: "Heads" } },
    ));
    const split = scoreMatch("matching-pennies", match(
      "matching-pennies",
      ["alice", "bob"],
      { alice: "first", bob: "second" },
      { alice: { choice: "Heads" }, bob: { choice: "Tails" } },
    ));

    expect(heads?.scores).toEqual({ alice: 10, bob: -10 });
    expect(split?.scores).toEqual({ alice: -10, bob: 10 });
  });

  it("scores ultimatum acceptance and rejection", () => {
    const accepted = scoreMatch("ultimatum-known", match(
      "ultimatum-known",
      ["alice", "bob"],
      { alice: "proposer", bob: "responder" },
      { alice: { offer: 4 }, bob: { response: "accept" } },
    ));
    const rejected = scoreMatch("ultimatum-known", match(
      "ultimatum-known",
      ["alice", "bob"],
      { alice: "proposer", bob: "responder" },
      { alice: { offer: 4 }, bob: { response: "reject" } },
    ));

    expect(accepted?.scores).toEqual({ alice: 6, bob: 4 });
    expect(rejected?.scores).toEqual({ alice: 0, bob: 0 });
  });

  it("scores centipede turns and terminal pass correctly", () => {
    const opened = match("centipede", ["alice", "bob"], { alice: "first", bob: "second" }, {});
    expect(nextCentipedeTurn(opened)).toEqual({ userId: "alice", node: 1 });

    const terminal = scoreMatch("centipede", match(
      "centipede",
      ["alice", "bob"],
      { alice: "first", bob: "second" },
      {},
      [
        { userId: "alice", action: "pass", node: 1 },
        { userId: "bob", action: "pass", node: 2 },
        { userId: "alice", action: "pass", node: 3 },
        { userId: "bob", action: "pass", node: 4 },
      ],
    ));

    expect(terminal?.scores).toEqual({ alice: 8, bob: 8 });
  });
});
