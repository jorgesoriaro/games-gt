export type Role = "student" | "teacher" | "superadmin";

export type Sex = "boy" | "girl";

export type GameId =
  | "pd-known"
  | "pd-blind"
  | "bos-pair"
  | "bos-same-sex"
  | "bos-boy-girl"
  | "ultimatum-known"
  | "ultimatum-blind"
  | "centipede"
  | "chicken"
  | "matching-pennies"
  | "stag-hunt"
  | "coordination"
  | "focal-points";

export type GameMode = "pair" | "class";
export type DecisionKind = "simultaneous" | "ultimatum" | "centipede" | "coordination" | "focal";
export type MatchStatus = "pending" | "locked" | "teacher_closed";
export type RoundStatus = "open" | "closed";
export type PromptKey = "song" | "place";

export type User = {
  id: string;
  role: Role;
  nickname: string;
  realName: string;
  sex?: Sex;
  passwordHash: string;
  disabled?: boolean;
  mustChangePassword?: boolean;
  createdAt: string;
};

export type AuthSession = {
  id: string;
  userId: string;
  csrfToken: string;
  createdAt: string;
  expiresAt: string;
};

export type ClassSession = {
  id: string;
  teacherId: string;
  name: string;
  joinCode: string;
  joinCodeVersion: number;
  active: boolean;
  blindReveal: boolean;
  excludedFromRankings?: boolean;
  deletedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type Participant = {
  id: string;
  sessionId: string;
  userId: string;
  joinedAt: string;
};

export type PlayerRole =
  | "player1"
  | "player2"
  | "prefersA"
  | "prefersB"
  | "boy"
  | "girl"
  | "proposer"
  | "responder"
  | "first"
  | "second";

export type ChoiceSubmission = {
  userId: string;
  submittedAt: string;
  choice?: string;
  offer?: number;
  response?: "accept" | "reject";
  action?: "take" | "pass";
  node?: number;
  song?: string;
  place?: string;
};

export type Round = {
  id: string;
  sessionId: string;
  gameId: GameId;
  status: RoundStatus;
  options?: string[];
  cityLabel?: string;
  createdAt: string;
  closedAt?: string;
};

export type Match = {
  id: string;
  roundId: string;
  participantIds: string[];
  roleByUserId: Record<string, PlayerRole>;
  status: MatchStatus;
  choices: Record<string, ChoiceSubmission>;
  actionLog: ChoiceSubmission[];
  scores?: Record<string, number>;
  teacherClosed?: boolean;
  missingUserIds?: string[];
  reusedUserId?: string;
  lockedAt?: string;
  resultNote?: string;
};

export type ScoreEntry = {
  id: string;
  sessionId: string;
  roundId: string;
  matchId?: string;
  userId: string;
  score: number;
  reason: string;
  teacherClosed?: boolean;
  adjustedByTeacher?: boolean;
  createdAt: string;
};

export type FocalResponse = {
  id: string;
  roundId: string;
  userId: string;
  song: string;
  place: string;
  submittedAt: string;
};

export type FocalMerge = {
  id: string;
  roundId: string;
  prompt: PromptKey;
  sourceKeys: string[];
  label: string;
  createdAt: string;
};

export type ResetCode = {
  id: string;
  userId: string;
  codeHash: string;
  issuedByUserId: string;
  expiresAt: string;
  usedAt?: string;
  createdAt: string;
};

export type AppData = {
  users: User[];
  authSessions: AuthSession[];
  classSessions: ClassSession[];
  participants: Participant[];
  rounds: Round[];
  matches: Match[];
  scoreEntries: ScoreEntry[];
  focalResponses: FocalResponse[];
  focalMerges: FocalMerge[];
  resetCodes: ResetCode[];
};

export type PublicUser = Pick<User, "id" | "nickname" | "role"> & {
  sex?: Sex;
};

export type PrivateUser = Pick<User, "id" | "nickname" | "realName" | "role" | "sex" | "disabled" | "mustChangePassword">;

export type ScoreRow = {
  userId: string;
  nickname: string;
  realName?: string;
  sex?: Sex;
  sessionTotal: number;
  allTimeTotal?: number;
};

export type ParticipantView = {
  userId: string;
  nickname: string;
  realName?: string;
  sex?: Sex;
  joinedAt: string;
};

export type MatchView = {
  id: string;
  roundId: string;
  status: MatchStatus;
  opponentNickname?: string;
  opponentSex?: Sex;
  role?: PlayerRole;
  choices: Record<string, ChoiceSubmission>;
  scores?: Record<string, number>;
  resultNote?: string;
  missingUserIds?: string[];
};

export type RoundView = {
  round: Round;
  matches: MatchView[];
  focal?: FocalReviewView;
};

export type FocalGroup = {
  key: string;
  prompt: PromptKey;
  label: string;
  normalized: string;
  count: number;
  originals: Array<{ userId: string; nickname: string; text: string }>;
  mergedFrom: string[];
};

export type FocalReviewView = {
  responses: FocalResponse[];
  groups: Record<PromptKey, FocalGroup[]>;
  confirmed: boolean;
};

export type GameDefinition = {
  id: GameId;
  title: string;
  concept: string;
  explanation: string;
  mode: GameMode;
  decisionKind: DecisionKind;
  blind?: boolean;
  sexMode?: "same-sex" | "boy-girl";
  choices?: string[];
  options?: string[];
  minScore: number;
  maxScore: number;
  matrix?: Array<{ row: string; col: string; payoffs: [number, number] }>;
  tree?: string[];
};

export type ApiMe = {
  user: PrivateUser | null;
  csrfToken?: string;
};

export type SocketEvent =
  | "session:update"
  | "round:update"
  | "match:result"
  | "scoreboard:update";
