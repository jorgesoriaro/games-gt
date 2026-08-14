import { describe, expect, it } from "vitest";
import { GAME_CATALOG } from "../../src/domain/games";
import type { GameId } from "../../src/shared/types";

describe("game catalog", () => {
  it("contains every classroom game requested with bounded payoffs", () => {
    const expected: GameId[] = [
      "pd-known",
      "pd-blind",
      "bos-pair",
      "bos-same-sex",
      "bos-boy-girl",
      "ultimatum-known",
      "ultimatum-blind",
      "centipede",
      "chicken",
      "matching-pennies",
      "stag-hunt",
      "coordination",
      "focal-points",
    ];

    expect(GAME_CATALOG.map((game) => game.id)).toEqual(expect.arrayContaining(expected));
    for (const game of GAME_CATALOG) {
      expect(game.minScore).toBeGreaterThanOrEqual(-10);
      expect(game.maxScore).toBeLessThanOrEqual(10);
      expect(game.explanation.length).toBeGreaterThan(20);
    }
  });

  it("publishes full payoff matrices using the same labels as player choices", () => {
    for (const game of GAME_CATALOG.filter((item) => item.decisionKind === "simultaneous" && item.choices)) {
      expect(game.matrix, `${game.id} should publish a payoff matrix`).toBeDefined();
      const expectedCells = new Set(game.choices!.flatMap((row) => game.choices!.map((col) => `${row}::${col}`)));
      const actualCells = new Set(game.matrix!.map((cell) => `${cell.row}::${cell.col}`));

      expect(actualCells).toEqual(expectedCells);
      for (const cell of game.matrix!) {
        expect(game.choices).toContain(cell.row);
        expect(game.choices).toContain(cell.col);
        expect(cell.payoffs[0]).toBeGreaterThanOrEqual(game.minScore);
        expect(cell.payoffs[0]).toBeLessThanOrEqual(game.maxScore);
        expect(cell.payoffs[1]).toBeGreaterThanOrEqual(game.minScore);
        expect(cell.payoffs[1]).toBeLessThanOrEqual(game.maxScore);
      }
    }
  });
});
