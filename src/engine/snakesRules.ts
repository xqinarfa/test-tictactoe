import type {
  SnakesColorKey,
  SnakesJumpInfo,
  SnakesKickedInfo,
  SnakesMoveEvent,
  SnakesPlayerState,
  SnakesRankingEntry,
} from '../types/game';

export const SNAKES_BOARD_SIZE = 100;
export const SNAKES_GRID_DIM = 10;
export const SNAKES_SAFE_SQUARE = 1;
export const SNAKES_MIN_PLAYERS = 2;
export const SNAKES_MAX_PLAYERS = 4;

export const SNAKES_BOT_NAMES = ['Bot Budi', 'Bot Susi', 'Bot Ucup'] as const;
export const SNAKES_PLAYER_COLORS: readonly SnakesColorKey[] = [
  'blue',
  'red',
  'emerald',
  'amber',
];

/** Curated balanced ladders (bottom -> top); all endpoints distinct and safe. */
export const SNAKES_LADDERS: Readonly<Record<number, number>> = {
  3: 22,
  8: 30,
  21: 42,
  36: 57,
  50: 67,
  62: 81,
  71: 91,
  80: 99,
};

/** Curated balanced snakes (head -> tail), including dramatic 98 -> 28. */
export const SNAKES_SNAKES: Readonly<Record<number, number>> = {
  98: 28,
  95: 56,
  93: 73,
  87: 45,
  64: 19,
  49: 11,
  47: 26,
  32: 10,
};

export interface GridCoord {
  /** 0 = bottom row (1..10), 9 = top row (91..100) */
  row: number;
  /** 0 = left col, 9 = right col */
  col: number;
}

/** Converts square number (1..100) to boustrophedon zig-zag coordinates. */
export function squareToGrid(square: number): GridCoord {
  const clamped = Math.max(1, Math.min(SNAKES_BOARD_SIZE, Math.round(square)));
  const zeroBased = clamped - 1;
  const row = Math.floor(zeroBased / SNAKES_GRID_DIM);
  const offset = zeroBased % SNAKES_GRID_DIM;
  const col = row % 2 === 0 ? offset : SNAKES_GRID_DIM - 1 - offset;
  return { row, col };
}

/** Converts board square (1..100) to SVG/CSS percent center (top-left origin). */
export function squareToPercent(square: number): { x: number; y: number } {
  const { row, col } = squareToGrid(square);
  const cellPct = 100 / SNAKES_GRID_DIM;
  return {
    x: col * cellPct + cellPct / 2,
    y: (SNAKES_GRID_DIM - 1 - row) * cellPct + cellPct / 2,
  };
}

export function getBoardSquaresTopToBottom(): number[] {
  const squares: number[] = [];
  for (let visualRow = SNAKES_GRID_DIM - 1; visualRow >= 0; visualRow--) {
    for (let col = 0; col < SNAKES_GRID_DIM; col++) {
      const offset = visualRow % 2 === 0 ? col : SNAKES_GRID_DIM - 1 - col;
      squares.push(visualRow * SNAKES_GRID_DIM + offset + 1);
    }
  }
  return squares;
}

export function rollFairDice(rng: () => number = Math.random): number {
  return Math.floor(rng() * 6) + 1;
}

/** Computes step-by-step path with exact-100 bounce-back rule. */
export function computeStepPath(
  fromPos: number,
  dice: number,
): { path: number[]; afterStepsPos: number; bounced: boolean } {
  const path: number[] = [];
  let pos = fromPos;
  let dir = 1;
  let bounced = false;

  for (let step = 0; step < dice; step++) {
    if (pos + dir > SNAKES_BOARD_SIZE) {
      dir = -1;
      bounced = true;
    }
    pos += dir;
    path.push(pos);
  }

  return { path, afterStepsPos: pos, bounced };
}

export function findJump(square: number): SnakesJumpInfo | null {
  if (Object.prototype.hasOwnProperty.call(SNAKES_LADDERS, square)) {
    return { kind: 'ladder', from: square, to: SNAKES_LADDERS[square] };
  }
  if (Object.prototype.hasOwnProperty.call(SNAKES_SNAKES, square)) {
    return { kind: 'snake', from: square, to: SNAKES_SNAKES[square] };
  }
  return null;
}

export function computeRankings(
  players: readonly SnakesPlayerState[],
  winnerId: string | null = null,
): SnakesRankingEntry[] {
  const sorted = [...players].sort((a, b) => {
    if (winnerId && a.id === winnerId) return -1;
    if (winnerId && b.id === winnerId) return 1;
    if (b.position !== a.position) return b.position - a.position;
    return a.joinedAt - b.joinedAt;
  });

  return sorted.map((p, idx) => ({
    playerId: p.id,
    nickname: p.nickname,
    color: p.color,
    position: p.position,
    rank: idx + 1,
    isBot: p.isBot,
  }));
}

export function findNextTurnIndex(
  players: readonly SnakesPlayerState[],
  currentIndex: number,
): number {
  const len = players.length;
  if (len === 0) return 0;
  for (let offset = 1; offset <= len; offset++) {
    const candidate = (currentIndex + offset) % len;
    if (players[candidate].connected) {
      return candidate;
    }
  }
  return currentIndex % len;
}

export interface ResolveTurnResult {
  players: SnakesPlayerState[];
  event: SnakesMoveEvent;
  winnerId: string | null;
  nextTurnIndex: number;
  nextBonusRollUsed: boolean;
  rankings: SnakesRankingEntry[];
}

export function resolveSnakesTurn(params: {
  players: readonly SnakesPlayerState[];
  turnIndex: number;
  dice: number;
  bonusRollUsed: boolean;
  rollId: number;
}): ResolveTurnResult {
  const { players, turnIndex, dice, bonusRollUsed, rollId } = params;
  const safeIndex = Math.max(0, Math.min(players.length - 1, turnIndex));
  const actor = players[safeIndex];
  const fromPos = actor.position;

  const { path, afterStepsPos, bounced } = computeStepPath(fromPos, dice);
  const jump = findJump(afterStepsPos);
  const finalPos = jump ? jump.to : afterStepsPos;

  const kicked: SnakesKickedInfo[] = [];
  const nextPlayers = players.map((p) => {
    if (p.id === actor.id) {
      return { ...p, position: finalPos };
    }
    if (finalPos > SNAKES_SAFE_SQUARE && p.position === finalPos) {
      kicked.push({ id: p.id, nickname: p.nickname, fromPos: p.position });
      return { ...p, position: SNAKES_SAFE_SQUARE };
    }
    return { ...p };
  });

  const won = finalPos === SNAKES_BOARD_SIZE;
  const extraTurn = dice === 6 && !bonusRollUsed && !won;
  const nextTurnIndex = won
    ? safeIndex
    : extraTurn
      ? safeIndex
      : findNextTurnIndex(nextPlayers, safeIndex);
  const nextBonusRollUsed = won ? false : extraTurn;
  const winnerId = won ? actor.id : null;

  const event: SnakesMoveEvent = {
    rollId,
    actorId: actor.id,
    actorName: actor.nickname,
    dice,
    fromPos,
    path,
    afterStepsPos,
    bounced,
    jump,
    finalPos,
    kicked,
    extraTurn,
    won,
    nextTurnIndex,
  };

  return {
    players: nextPlayers,
    event,
    winnerId,
    nextTurnIndex,
    nextBonusRollUsed,
    rankings: computeRankings(nextPlayers, winnerId),
  };
}
