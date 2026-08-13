import { describe, expect, it } from "vitest";
import { buildFocalGroups, normalizeAnswer } from "../../src/domain/focal";
import { scoreFocalPoints } from "../../src/domain/scoring";
import type { FocalMerge, FocalResponse } from "../../src/shared/types";

const submittedAt = "2026-08-06T00:00:00.000Z";

describe("focal points", () => {
  it("merges teacher-selected groups without changing original submitted text", () => {
    const responses: FocalResponse[] = [
      { id: "r1", roundId: "round-1", userId: "alice", song: "Imagine", place: "Main Square", submittedAt },
      { id: "r2", roundId: "round-1", userId: "bob", song: "imagine!", place: "main square", submittedAt },
      { id: "r3", roundId: "round-1", userId: "cara", song: "Hey Jude", place: "Plaza Mayor", submittedAt },
    ];
    const merges: FocalMerge[] = [
      {
        id: "m1",
        roundId: "round-1",
        prompt: "place",
        sourceKeys: [`place:${normalizeAnswer("Main Square")}`, `place:${normalizeAnswer("Plaza Mayor")}`],
        label: "Main Square",
        createdAt: submittedAt,
      },
    ];

    const groups = buildFocalGroups(responses, merges, { alice: "alice", bob: "bob", cara: "cara" });
    const score = scoreFocalPoints(responses, merges, { alice: "alice", bob: "bob", cara: "cara" });

    expect(groups.song[0].originals.map((item) => item.text)).toEqual(["Imagine", "imagine!"]);
    expect(groups.place[0].originals.map((item) => item.text)).toEqual(["Main Square", "main square", "Plaza Mayor"]);
    expect(score.scores).toEqual({ alice: 3, bob: 3, cara: 2 });
  });
});
