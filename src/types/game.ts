export type ActiveGame = 'tictactoe' | 'abc' | 'snakes';

export type SnakesMode = 'bot' | 'local' | 'online';
export type SnakesPhase = 'lobby' | 'playing' | 'gameover';
export type SnakesColorKey = 'blue' | 'red' | 'emerald' | 'amber';
export type SnakesEndReason = 'finish' | 'timeout';

export type SnakesCardCategory = 'buff' | 'attack' | 'area';
export type SnakesCardId =
  | 'double_dice'
  | 'snake_shield'
  | 'high_roll'
  | 'reverse_roll'
  | 'swap_position'
  | 'freeze_turn'
  | 'board_quake'
  | 'swap_snakes_ladders'
  | 'wind_storm';

export type SnakesActiveTurnBuff = 'double_dice' | 'high_roll' | null;

export interface SnakesCardDef {
  id: SnakesCardId;
  name: string;
  shortDesc: string;
  category: SnakesCardCategory;
  needsTarget: boolean;
}

export interface SnakesPlayerCard {
  id: SnakesCardId;
  used: boolean;
}

export interface SnakesCardEvent {
  eventId: number;
  actorId: string;
  actorName: string;
  cardId: SnakesCardId;
  cardName: string;
  category: SnakesCardCategory;
  targetId: string | null;
  targetName: string | null;
  newPositions: Record<string, number> | null;
  swappedTurnsLeft: number | null;
  summary: string;
}

export interface SnakesBadge {
  id: 'champion' | 'kicker' | 'climber' | 'snakebite';
  label: string;
  playerId: string;
  nickname: string;
  value: number;
}

export interface SnakesPlayerState {
  id: string;
  nickname: string;
  color: SnakesColorKey;
  position: number;
  isBot: boolean;
  connected: boolean;
  joinedAt: number;
  kicksCount?: number;
  laddersCount?: number;
  snakesCount?: number;
  cards?: SnakesPlayerCard[];
  shielded?: boolean;
  reversedNextRoll?: boolean;
  frozenTurns?: number;
}

export interface SnakesJumpInfo {
  kind: 'ladder' | 'snake';
  from: number;
  to: number;
}

export interface SnakesKickedInfo {
  id: string;
  nickname: string;
  fromPos: number;
}

export interface SnakesMoveEvent {
  rollId: number;
  actorId: string;
  actorName: string;
  dice: number;
  effectiveSteps?: number;
  movedBackward?: boolean;
  buffApplied?: SnakesActiveTurnBuff;
  shieldBlockedSnake?: boolean;
  shieldBlockedKicks?: string[];
  skippedPlayers?: string[];
  fromPos: number;
  path: number[];
  afterStepsPos: number;
  bounced: boolean;
  jump: SnakesJumpInfo | null;
  finalPos: number;
  kicked: SnakesKickedInfo[];
  extraTurn: boolean;
  won: boolean;
  nextTurnIndex: number;
}

export interface SnakesRankingEntry {
  playerId: string;
  nickname: string;
  color: SnakesColorKey;
  position: number;
  rank: number;
  isBot: boolean;
}

export interface SnakesRoomSnapshot {
  roomCode: string;
  hostId: string;
  phase: SnakesPhase;
  players: SnakesPlayerState[];
  turnIndex: number;
  bonusRollUsed: boolean;
  activeTurnBuff?: SnakesActiveTurnBuff;
  cardUsedThisTurn?: boolean;
  swappedBoardTurnsLeft?: number;
  lastCardEvent?: SnakesCardEvent | null;
  endsAt: number | null;
  endReason: SnakesEndReason | null;
  lastEvent: SnakesMoveEvent | null;
  winnerId: string | null;
  rankings: SnakesRankingEntry[];
}

export type Player = 'X' | 'O';
export type CellValue = Player | null;
export type Board = CellValue[];

export type GameMode = 'ai' | 'pvp' | 'online';
export type AiDifficulty = 'easy' | 'medium' | 'gm';
export type OnlineStatusTone = 'neutral' | 'amber' | 'emerald' | 'rose';

export type AbcCategoryId =
  | 'buah'
  | 'hewan'
  | 'negara'
  | 'kota'
  | 'makanan'
  | 'benda';

export type AbcCategoryMode = 'random' | AbcCategoryId;
export type AbcPhase = 'lobby' | 'fingers' | 'answering' | 'reveal' | 'gameover';
export type AbcAnswerOutcome = 'correct' | 'wrong' | 'empty';

export interface AbcPlayerState {
  id: string;
  nickname: string;
  lives: number;
  connected: boolean;
  joinedAt: number;
  fingerChoice: number | null;
  answer: string | null;
  lastRoundOutcome: AbcAnswerOutcome | null;
}

export interface AbcRoomSnapshot {
  roomCode: string;
  hostId: string;
  phase: AbcPhase;
  selectedCategoryMode: AbcCategoryMode;
  roundNumber: number;
  currentCategory: AbcCategoryId;
  anchorLetter: string;
  targetLetter: string | null;
  totalFingers: number | null;
  usedLetters: string[];
  phaseEndsAt: number | null;
  winnerIds: string[];
  players: AbcPlayerState[];
}

export interface PlayerStats {
  points: number;
  wins: number;
  losses: number;
  currentStreak: number;
  bestStreak: number;
}

export interface LeaderboardEntry extends PlayerStats {
  playerId: string;
  nickname: string;
  updatedAt: number;
}

export interface OnlineRoundResult {
  roundId: number;
  winner: Player;
  delta: number;
  isRematch: boolean;
  isRevenge: boolean;
}

export interface OnlineRoomSnapshot {
  roomCode: string;
  opponentConnected: boolean;
  players: {
    X: boolean;
    O: boolean;
  };
  nicknames: {
    X: string;
    O: string;
  };
  board: Board;
  currentPlayer: Player;
  scores: { X: number; O: number };
  gameOver: boolean;
  winningLine: number[];
  lastPlacedOrMovedIndex: number | null;
  roundId: number;
  lastWinner: Player | null;
  lastResult: OnlineRoundResult | null;
}

export interface PlaceMove {
  type: 'place';
  from: null;
  to: number;
}

export interface SlideMove {
  type: 'slide';
  from: number;
  to: number;
}

export type Move = PlaceMove | SlideMove;

export interface AiMoveContext {
  board: Board;
  difficulty: AiDifficulty;
  positionCounts: [string, number][];
  lastGmMove: Move | null;
  gmMoveHistory: string[];
  playerJustUndid: boolean;
}

export interface AiDecision {
  move: Move | null;
  isBreakingLoop: boolean;
  toastMessage: string | null;
  moveSig: string | null;
}

export interface EvalResult {
  winner: Player | null;
  /** Score from X's perspective (positive = X advantage, negative = O advantage) */
  scoreForX: number;
}

export type WorkerRequest =
  | {
      id: number;
      type: 'COMPUTE_MOVE';
      payload: AiMoveContext;
    }
  | {
      id: number;
      type: 'EVALUATE';
      payload: {
        board: Board;
        currentPlayer: Player;
      };
    }
  | {
      id: number;
      type: 'RESET_TT';
    };

export type WorkerResponse =
  | {
      id: number;
      type: 'MOVE_RESULT';
      payload: AiDecision;
    }
  | {
      id: number;
      type: 'EVAL_RESULT';
      payload: EvalResult;
    }
  | {
      id: number;
      type: 'TT_RESET';
    }
  | {
      id: number;
      type: 'ERROR';
      error: string;
    };
