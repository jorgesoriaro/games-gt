import type { GameDefinition, GameId } from "../shared/types";

export const GAME_CATALOG: GameDefinition[] = [
  {
    id: "pd-known",
    title: "Prisoner's Dilemma - Known Pair",
    concept: "Dominant strategy and mutual temptation",
    explanation:
      "Each student chooses cooperate or defect. Defecting can pay more individually, but mutual defection leaves both worse off than mutual cooperation.",
    mode: "pair",
    decisionKind: "simultaneous",
    choices: ["Cooperate", "Defect"],
    minScore: -5,
    maxScore: 10,
    matrix: [
      { row: "Cooperate", col: "Cooperate", payoffs: [6, 6] },
      { row: "Cooperate", col: "Defect", payoffs: [-5, 10] },
      { row: "Defect", col: "Cooperate", payoffs: [10, -5] },
      { row: "Defect", col: "Defect", payoffs: [0, 0] },
    ],
  },
  {
    id: "pd-blind",
    title: "Prisoner's Dilemma - Blind Pair",
    concept: "Strategic choice under anonymity",
    explanation:
      "This is the Prisoner's Dilemma without knowing the opponent. The payoff matrix is the same, but the identity information changes.",
    mode: "pair",
    decisionKind: "simultaneous",
    blind: true,
    choices: ["Cooperate", "Defect"],
    minScore: -5,
    maxScore: 10,
    matrix: [
      { row: "Cooperate", col: "Cooperate", payoffs: [6, 6] },
      { row: "Cooperate", col: "Defect", payoffs: [-5, 10] },
      { row: "Defect", col: "Cooperate", payoffs: [10, -5] },
      { row: "Defect", col: "Defect", payoffs: [0, 0] },
    ],
  },
  {
    id: "bos-pair",
    title: "Battle of the Sexes - Pair",
    concept: "Coordination with different preferences",
    explanation:
      "Both students prefer coordinating, but each role prefers a different coordinated outcome. Miscoordination gives both 0.",
    mode: "pair",
    decisionKind: "simultaneous",
    choices: ["Opera", "Football"],
    minScore: 0,
    maxScore: 10,
    matrix: [
      { row: "Opera", col: "Opera", payoffs: [10, 5] },
      { row: "Opera", col: "Football", payoffs: [0, 0] },
      { row: "Football", col: "Opera", payoffs: [0, 0] },
      { row: "Football", col: "Football", payoffs: [5, 10] },
    ],
  },
  {
    id: "bos-same-sex",
    title: "Battle of the Sexes - Same Sex",
    concept: "Coordination inside same-category groups",
    explanation:
      "Students are paired with someone of the same selected sex category when possible. Coordination still matters more than getting the preferred option.",
    mode: "pair",
    decisionKind: "simultaneous",
    choices: ["Opera", "Football"],
    sexMode: "same-sex",
    minScore: 0,
    maxScore: 10,
    matrix: [
      { row: "Opera", col: "Opera", payoffs: [10, 5] },
      { row: "Opera", col: "Football", payoffs: [0, 0] },
      { row: "Football", col: "Opera", payoffs: [0, 0] },
      { row: "Football", col: "Football", payoffs: [5, 10] },
    ],
  },
  {
    id: "bos-boy-girl",
    title: "Battle of the Sexes - Boy vs Girl",
    concept: "Role-linked coordination",
    explanation:
      "Boys and girls are paired against one another when possible. The sex category is visible because the rule depends on it.",
    mode: "pair",
    decisionKind: "simultaneous",
    choices: ["Opera", "Football"],
    sexMode: "boy-girl",
    minScore: 0,
    maxScore: 10,
    matrix: [
      { row: "Opera", col: "Opera", payoffs: [5, 10] },
      { row: "Opera", col: "Football", payoffs: [0, 0] },
      { row: "Football", col: "Opera", payoffs: [0, 0] },
      { row: "Football", col: "Football", payoffs: [10, 5] },
    ],
  },
  {
    id: "ultimatum-known",
    title: "Ultimatum - Known Pair",
    concept: "Bargaining, fairness, and rejection power",
    explanation:
      "The proposer offers part of 10 points. The responder accepts, or rejects so both receive 0.",
    mode: "pair",
    decisionKind: "ultimatum",
    minScore: 0,
    maxScore: 10,
  },
  {
    id: "ultimatum-blind",
    title: "Ultimatum - Blind Pair",
    concept: "Bargaining without identity",
    explanation:
      "The Ultimatum Game is played without revealing the opponent nickname unless the teacher later enables blind reveal.",
    mode: "pair",
    decisionKind: "ultimatum",
    blind: true,
    minScore: 0,
    maxScore: 10,
  },
  {
    id: "centipede",
    title: "Centipede Game",
    concept: "Backward induction and trust over time",
    explanation:
      "Players alternate take or pass decisions. Passing grows the total payoff, but each player can stop the game for a private advantage.",
    mode: "pair",
    decisionKind: "centipede",
    minScore: 0,
    maxScore: 10,
    tree: [
      "A takes at node 1: A gets 4, B gets 1.",
      "B takes at node 2: A gets 2, B gets 6.",
      "A takes at node 3: A gets 8, B gets 3.",
      "B takes at node 4: A gets 4, B gets 10.",
      "B passes at node 4: A gets 8, B gets 8.",
    ],
  },
  {
    id: "chicken",
    title: "Chicken",
    concept: "Commitment and mutual risk",
    explanation:
      "Going straight can win big if the other swerves, but mutual aggression gives both the largest loss.",
    mode: "pair",
    decisionKind: "simultaneous",
    choices: ["Swerve", "Straight"],
    minScore: -10,
    maxScore: 10,
    matrix: [
      { row: "Swerve", col: "Swerve", payoffs: [3, 3] },
      { row: "Swerve", col: "Straight", payoffs: [0, 10] },
      { row: "Straight", col: "Swerve", payoffs: [10, 0] },
      { row: "Straight", col: "Straight", payoffs: [-10, -10] },
    ],
  },
  {
    id: "matching-pennies",
    title: "Matching Pennies",
    concept: "Zero-sum mixed strategy",
    explanation:
      "The first player wants the choices to match. The second player wants them not to match.",
    mode: "pair",
    decisionKind: "simultaneous",
    choices: ["Heads", "Tails"],
    minScore: -10,
    maxScore: 10,
    matrix: [
      { row: "Heads", col: "Heads", payoffs: [10, -10] },
      { row: "Heads", col: "Tails", payoffs: [-10, 10] },
      { row: "Tails", col: "Heads", payoffs: [-10, 10] },
      { row: "Tails", col: "Tails", payoffs: [10, -10] },
    ],
  },
  {
    id: "stag-hunt",
    title: "Stag Hunt",
    concept: "Risk-dominant and payoff-dominant equilibria",
    explanation:
      "Hunting stag pays best if both coordinate, while hunting hare is safer when you doubt the other player.",
    mode: "pair",
    decisionKind: "simultaneous",
    choices: ["Stag", "Hare"],
    minScore: 0,
    maxScore: 10,
    matrix: [
      { row: "Stag", col: "Stag", payoffs: [10, 10] },
      { row: "Stag", col: "Hare", payoffs: [0, 6] },
      { row: "Hare", col: "Stag", payoffs: [6, 0] },
      { row: "Hare", col: "Hare", payoffs: [4, 4] },
    ],
  },
  {
    id: "coordination",
    title: "Coordination Game",
    concept: "Common expectations",
    explanation:
      "Everyone chooses from the same option set. In class-wide mode, larger groups choosing the same option earn more points.",
    mode: "class",
    decisionKind: "coordination",
    options: ["A", "B", "C"],
    minScore: 0,
    maxScore: 10,
  },
  {
    id: "focal-points",
    title: "Focal Points",
    concept: "Schelling points",
    explanation:
      "Answer a song title and a place in this city. You earn more when classmates independently arrive at the same final merged answer group.",
    mode: "class",
    decisionKind: "focal",
    minScore: 0,
    maxScore: 10,
  },
];

export function getGame(gameId: GameId): GameDefinition {
  const game = GAME_CATALOG.find((item) => item.id === gameId);
  if (!game) {
    throw new Error(`Unknown game: ${gameId}`);
  }
  return game;
}

export function isBlindGame(gameId: GameId): boolean {
  return getGame(gameId).blind === true;
}

export function isKnownBeforeChoice(gameId: GameId): boolean {
  const game = getGame(gameId);
  return game.mode === "pair" && !game.blind;
}
