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
});
