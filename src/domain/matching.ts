import type { GameDefinition, Participant, PlayerRole, Sex, User } from "../shared/types";

export type MatchSeed = {
  participantIds: string[];
  roleByUserId: Record<string, PlayerRole>;
  reusedUserId?: string;
};

export type MatchableStudent = Pick<User, "id" | "sex">;

export type RandomSource = () => number;

export function createSeededRandom(seed: number): RandomSource {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

export function buildMatches(
  participants: Participant[],
  users: MatchableStudent[],
  game: GameDefinition,
  rng: RandomSource = Math.random,
): MatchSeed[] {
  if (game.mode === "class") {
    return [];
  }

  const byUserId = new Map(users.map((user) => [user.id, user]));
  const eligible = participants.filter((participant) => byUserId.has(participant.userId));

  if (game.sexMode === "same-sex") {
    return [
      ...pairWithReuse(eligible.filter((item) => byUserId.get(item.userId)?.sex === "boy"), game, rng),
      ...pairWithReuse(eligible.filter((item) => byUserId.get(item.userId)?.sex === "girl"), game, rng),
    ];
  }

  if (game.sexMode === "boy-girl") {
    return pairAcrossSexes(eligible, byUserId, game, rng);
  }

  return pairWithReuse(eligible, game, rng);
}

function pairWithReuse(participants: Participant[], game: GameDefinition, rng: RandomSource): MatchSeed[] {
  const shuffled = shuffle(participants, rng);
  const seeds: MatchSeed[] = [];
  if (shuffled.length < 2) {
    return seeds;
  }

  let index = 0;
  const evenLimit = shuffled.length % 2 === 0 ? shuffled.length : shuffled.length - 3;
  while (index < evenLimit) {
    seeds.push(makePair(shuffled[index], shuffled[index + 1], game, rng));
    index += 2;
  }

  if (shuffled.length % 2 === 1) {
    const [a, reused, c] = shuffled.slice(-3);
    seeds.push(makePair(a, reused, game, rng, reused.userId));
    seeds.push(makePair(c, reused, game, rng, reused.userId));
  }

  return seeds;
}

function pairAcrossSexes(
  participants: Participant[],
  usersById: Map<string, MatchableStudent>,
  game: GameDefinition,
  rng: RandomSource,
): MatchSeed[] {
  const boys = shuffle(
    participants.filter((participant) => usersById.get(participant.userId)?.sex === "boy"),
    rng,
  );
  const girls = shuffle(
    participants.filter((participant) => usersById.get(participant.userId)?.sex === "girl"),
    rng,
  );
  if (boys.length === 0 || girls.length === 0) {
    return [];
  }

  const larger = boys.length >= girls.length ? boys : girls;
  const smaller = boys.length >= girls.length ? girls : boys;
  const seeds: MatchSeed[] = [];

  for (let i = 0; i < larger.length; i += 1) {
    const opponent = smaller[i % smaller.length];
    const reusedUserId = i >= smaller.length ? opponent.userId : undefined;
    const seed = makePair(larger[i], opponent, game, rng, reusedUserId);
    seed.roleByUserId = Object.fromEntries(
      seed.participantIds.map((userId) => [userId, usersById.get(userId)?.sex === "girl" ? "girl" : "boy"]),
    ) as Record<string, PlayerRole>;
    seeds.push(seed);
  }

  return seeds;
}

function makePair(
  left: Participant,
  right: Participant,
  game: GameDefinition,
  rng: RandomSource,
  reusedUserId?: string,
): MatchSeed {
  const participantIds = [left.userId, right.userId];
  const roleByUserId = rolesForPair(participantIds, game, rng);
  return { participantIds, roleByUserId, reusedUserId };
}

function rolesForPair(userIds: string[], game: GameDefinition, rng: RandomSource): Record<string, PlayerRole> {
  const [a, b] = rng() < 0.5 ? userIds : [userIds[1], userIds[0]];
  if (game.id === "ultimatum-known" || game.id === "ultimatum-blind") {
    return { [a]: "proposer", [b]: "responder" };
  }
  if (game.id === "centipede") {
    return { [a]: "first", [b]: "second" };
  }
  if (game.id === "matching-pennies") {
    return { [a]: "first", [b]: "second" };
  }
  if (game.id === "bos-boy-girl") {
    return { [userIds[0]]: "boy", [userIds[1]]: "girl" };
  }
  if (game.id.startsWith("bos-")) {
    return { [a]: "prefersA", [b]: "prefersB" };
  }
  return { [a]: "player1", [b]: "player2" };
}

function shuffle<T>(items: T[], rng: RandomSource): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function assertValidSex(value: unknown): asserts value is Sex {
  if (value !== "boy" && value !== "girl") {
    throw new Error("Student sex category must be boy or girl.");
  }
}
