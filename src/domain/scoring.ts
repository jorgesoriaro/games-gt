import { randomUUID } from "node:crypto";
import { getGame } from "./games";
import type {
  ChoiceSubmission,
  FocalMerge,
  FocalResponse,
  GameId,
  Match,
  PromptKey,
  ScoreEntry,
} from "../shared/types";
import { buildFocalGroups } from "./focal";

export type ScoreResult = {
  scores: Record<string, number>;
  note: string;
};

export function clampScore(value: number): number {
  return Math.max(-10, Math.min(10, Math.round(value * 100) / 100));
}

export function scoreMatch(gameId: GameId, match: Match): ScoreResult | null {
  const game = getGame(gameId);
  if (game.mode === "class") {
    return null;
  }
  if (match.teacherClosed) {
    return {
      scores: Object.fromEntries(match.participantIds.map((id) => [id, match.scores?.[id] ?? 0])),
      note: "Teacher closed incomplete match.",
    };
  }
  if (game.decisionKind === "ultimatum") {
    return scoreUltimatum(match);
  }
  if (game.decisionKind === "centipede") {
    return scoreCentipede(match);
  }
  return scoreSimultaneous(gameId, match);
}

export function aggregateRoundScores(results: Array<{ match: Match; result: ScoreResult }>): Record<string, number> {
  const buckets = new Map<string, number[]>();
  for (const { match, result } of results) {
    for (const userId of match.participantIds) {
      const score = result.scores[userId] ?? 0;
      const bucket = buckets.get(userId) ?? [];
      bucket.push(score);
      buckets.set(userId, bucket);
    }
  }

  return Object.fromEntries(
    [...buckets.entries()].map(([userId, values]) => [
      userId,
      clampScore(values.reduce((sum, value) => sum + value, 0) / values.length),
    ]),
  );
}

export function scoreClassCoordination(choices: Record<string, ChoiceSubmission>, participantIds: string[]): ScoreResult {
  const counts = countBy(participantIds.map((id) => choices[id]?.choice ?? ""));
  const denominator = Math.max(1, participantIds.length - 1);
  const scores = Object.fromEntries(
    participantIds.map((userId) => {
      const choice = choices[userId]?.choice ?? "";
      const peers = Math.max(0, (counts.get(choice) ?? 0) - 1);
      return [userId, clampScore((peers / denominator) * 10)];
    }),
  );
  return { scores, note: "Coordination points scale with the number of classmates choosing the same option." };
}

export function scoreFocalPoints(
  responses: FocalResponse[],
  merges: FocalMerge[],
  nicknames: Record<string, string>,
): ScoreResult {
  const groups = buildFocalGroups(responses, merges, nicknames);
  const scores: Record<string, number> = {};
  for (const prompt of ["song", "place"] satisfies PromptKey[]) {
    for (const group of groups[prompt]) {
      const points = Math.min(5, Math.max(0, group.count - 1));
      for (const original of group.originals) {
        scores[original.userId] = (scores[original.userId] ?? 0) + points;
      }
    }
  }
  return {
    scores: Object.fromEntries(Object.entries(scores).map(([userId, score]) => [userId, clampScore(score)])),
    note: "Focal-point scores come from final teacher-merged answer groups.",
  };
}

export function makeScoreEntries(
  sessionId: string,
  roundId: string,
  matchId: string | undefined,
  result: ScoreResult,
  reason: string,
  now: string,
): ScoreEntry[] {
  return Object.entries(result.scores).map(([userId, score]) => ({
    id: randomUUID(),
    sessionId,
    roundId,
    matchId,
    userId,
    score,
    reason,
    teacherClosed: reason.includes("teacher"),
    adjustedByTeacher: reason.includes("adjusted"),
    createdAt: now,
  }));
}

function scoreSimultaneous(gameId: GameId, match: Match): ScoreResult | null {
  const [a, b] = match.participantIds;
  const aChoice = match.choices[a]?.choice;
  const bChoice = match.choices[b]?.choice;
  if (!aChoice || !bChoice) {
    return null;
  }

  const payoff = payoffForChoices(gameId, aChoice, bChoice, match.roleByUserId[a], match.roleByUserId[b]);
  return {
    scores: { [a]: payoff[0], [b]: payoff[1] },
    note: `${aChoice} / ${bChoice}`,
  };
}

function payoffForChoices(
  gameId: GameId,
  aChoice: string,
  bChoice: string,
  aRole: string,
  bRole: string,
): [number, number] {
  if (gameId === "pd-known" || gameId === "pd-blind") {
    if (aChoice === "Cooperate" && bChoice === "Cooperate") return [6, 6];
    if (aChoice === "Cooperate" && bChoice === "Defect") return [-5, 10];
    if (aChoice === "Defect" && bChoice === "Cooperate") return [10, -5];
    return [0, 0];
  }

  if (gameId.startsWith("bos-")) {
    if (aChoice !== bChoice) return [0, 0];
    return [battlePayoff(aChoice, aRole), battlePayoff(bChoice, bRole)];
  }

  if (gameId === "chicken") {
    if (aChoice === "Swerve" && bChoice === "Swerve") return [3, 3];
    if (aChoice === "Swerve" && bChoice === "Straight") return [0, 10];
    if (aChoice === "Straight" && bChoice === "Swerve") return [10, 0];
    return [-10, -10];
  }

  if (gameId === "matching-pennies") {
    const match = aChoice === bChoice;
    const aFirst = aRole === "first";
    const firstScore = match ? 10 : -10;
    const secondScore = match ? -10 : 10;
    return aFirst ? [firstScore, secondScore] : [secondScore, firstScore];
  }

  if (gameId === "stag-hunt") {
    if (aChoice === "Stag" && bChoice === "Stag") return [10, 10];
    if (aChoice === "Stag" && bChoice === "Hare") return [0, 6];
    if (aChoice === "Hare" && bChoice === "Stag") return [6, 0];
    return [4, 4];
  }

  if (gameId === "coordination") {
    return aChoice === bChoice ? [10, 10] : [0, 0];
  }

  throw new Error(`Unsupported simultaneous game: ${gameId}`);
}

function battlePayoff(choice: string, role: string): number {
  if (role === "boy") {
    return choice === "Football" ? 10 : 5;
  }
  if (role === "girl") {
    return choice === "Opera" ? 10 : 5;
  }
  if (role === "prefersA") {
    return choice === "Opera" ? 10 : 5;
  }
  if (role === "prefersB") {
    return choice === "Football" ? 10 : 5;
  }
  return 5;
}

function scoreUltimatum(match: Match): ScoreResult | null {
  const proposer = findRole(match, "proposer");
  const responder = findRole(match, "responder");
  if (!proposer || !responder) return null;
  const offer = match.choices[proposer]?.offer;
  const response = match.choices[responder]?.response;
  if (typeof offer !== "number" || !response) return null;
  if (response === "reject") {
    return { scores: { [proposer]: 0, [responder]: 0 }, note: `Offer ${offer} rejected.` };
  }
  return {
    scores: { [proposer]: clampScore(10 - offer), [responder]: clampScore(offer) },
    note: `Offer ${offer} accepted.`,
  };
}

function scoreCentipede(match: Match): ScoreResult | null {
  const first = findRole(match, "first");
  const second = findRole(match, "second");
  if (!first || !second) return null;

  const ordered = [...match.actionLog].sort((a, b) => (a.node ?? 0) - (b.node ?? 0));
  if (ordered.length === 0) return null;

  const terminal = ordered.find((action) => action.action === "take") ?? ordered[ordered.length - 1];
  if (terminal.action !== "take" && terminal.node !== 4) return null;

  const table: Record<number, [number, number]> = {
    1: [4, 1],
    2: [2, 6],
    3: [8, 3],
    4: terminal.action === "take" ? [4, 10] : [8, 8],
  };
  const payoffs = table[terminal.node ?? 0];
  if (!payoffs) return null;
  return {
    scores: { [first]: payoffs[0], [second]: payoffs[1] },
    note: terminal.action === "take" ? `Taken at node ${terminal.node}.` : "Both players passed to the end.",
  };
}

export function nextCentipedeTurn(match: Match): { userId: string; node: number } | null {
  const first = findRole(match, "first");
  const second = findRole(match, "second");
  if (!first || !second) return null;
  const nextNode = match.actionLog.length + 1;
  if (nextNode > 4 || match.actionLog.some((action) => action.action === "take")) return null;
  return { userId: nextNode % 2 === 1 ? first : second, node: nextNode };
}

function findRole(match: Match, role: string): string | undefined {
  return Object.entries(match.roleByUserId).find(([, value]) => value === role)?.[0];
}

function countBy(values: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}
