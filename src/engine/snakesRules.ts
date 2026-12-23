import type {
  SnakesActiveTurnBuff,
  SnakesBadge,
  SnakesColorKey,
  SnakesEndReason,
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
export const SNAKES_MATCH_DURATION_MS = 7 * 60 * 1000;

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
  93: 73,
  87: 45,
  64: 19,
  49: 11,
  47: 26,
  32: 10,
};

function invertMap(
  source: Readonly<Record<number, number>>,
): Readonly<Record<number, number>> {
  const out: Record<number, number> = {};
  for (const [from, to] of Object.entries(source)) {
    out[to] = Number(from);
  }
  return out;
}

/** Inverted maps used during "Dunia Terbalik" (ladders become snakes, snakes become ladders). */
export const SWAPPED_SNAKES_FROM_LADDERS: Readonly<Record<number, number>> =
  invertMap(SNAKES_LADDERS);
export const SWAPPED_LADDERS_FROM_SNAKES: Readonly<Record<number, number>> =
  invertMap(SNAKES_SNAKES);

export function getEffectiveBoardMaps(isSwapped: boolean): {
  ladders: Readonly<Record<number, number>>;
  snakes: Readonly<Record<number, number>>;
} {
  if (isSwapped) {
    return {
      ladders: SWAPPED_LADDERS_FROM_SNAKES,
      snakes: SWAPPED_SNAKES_FROM_LADDERS,
    };
  }
  return {
    ladders: SNAKES_LADDERS,
    snakes: SNAKES_SNAKES,
  };
}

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

/** Computes step-by-step path with exact-100 bounce-back rule and optional backward direction (clamped at 1). */
export function computeStepPath(
  fromPos: number,
  steps: number,
  direction: 1 | -1 = 1,
): { path: number[]; afterStepsPos: number; bounced: boolean } {
  const path: number[] = [];
  let pos = fromPos;
  let dir: 1 | -1 = direction;
  let bounced = false;

  for (let step = 0; step < steps; step++) {
    if (dir === 1) {
      if (pos + 1 > SNAKES_BOARD_SIZE) {
        dir = -1;
        bounced = true;
      }
      pos += dir;
      path.push(pos);
    } else {
      if (pos - 1 < SNAKES_SAFE_SQUARE) {
        pos = SNAKES_SAFE_SQUARE;
        break;
      }
      pos -= 1;
      path.push(pos);
    }
  }

  return { path, afterStepsPos: pos, bounced };
}

export function findJump(
  square: number,
  isSwapped = false,
): SnakesJumpInfo | null {
  const { ladders, snakes } = getEffectiveBoardMaps(isSwapped);
  if (Object.prototype.hasOwnProperty.call(ladders, square)) {
    return { kind: 'ladder', from: square, to: ladders[square] };
  }
  if (Object.prototype.hasOwnProperty.call(snakes, square)) {
    return { kind: 'snake', from: square, to: snakes[square] };
  }
  return null;
}

export function formatCountdown(secondsLeft: number): string {
  const safe = Math.max(0, Math.floor(secondsLeft));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeRankings(
  players: readonly SnakesPlayerState[],
  winnerId: string | null = null,
): SnakesRankingEntry[] {
  const sorted = [...players].sort((a, b) => {
    if (winnerId && a.id === winnerId) return -1;
    if (winnerId && b.id === winnerId) return 1;
    if (b.position !== a.position) return b.position - a.position;
    const kickDiff = (b.kicksCount ?? 0) - (a.kicksCount ?? 0);
    if (kickDiff !== 0) return kickDiff;
    const ladderDiff = (b.laddersCount ?? 0) - (a.laddersCount ?? 0);
    if (ladderDiff !== 0) return ladderDiff;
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

export function resolveTimeoutWinner(players: readonly SnakesPlayerState[]): {
  winnerId: string | null;
  rankings: SnakesRankingEntry[];
} {
  const connected = players.filter((p) => p.connected);
  const rankings = computeRankings(connected);
  const winnerId = rankings[0]?.playerId ?? null;
  return {
    winnerId,
    rankings: connected.length === players.length ? rankings : computeRankings(players, winnerId),
  };
}

export function computeRoundBadges(
  players: readonly SnakesPlayerState[],
  winnerId: string | null,
  endReason: SnakesEndReason | null,
): SnakesBadge[] {
  const badges: SnakesBadge[] = [];
  const winner = players.find((p) => p.id === winnerId);
  if (winner) {
    badges.push({
      id: 'champion',
      label: endReason === 'timeout' ? 'Juara Waktu' : 'Juara 100',
      playerId: winner.id,
      nickname: winner.nickname,
      value: winner.position,
    });
  }

  const pickTop = (
    id: SnakesBadge['id'],
    label: string,
    getVal: (p: SnakesPlayerState) => number,
  ) => {
    let best: SnakesPlayerState | null = null;
    let bestVal = 0;
    for (const p of players) {
      const v = getVal(p);
      if (v > bestVal) {
        bestVal = v;
        best = p;
      }
    }
    if (best && bestVal >= 1) {
      badges.push({
        id,
        label,
        playerId: best.id,
        nickname: best.nickname,
        value: bestVal,
      });
    }
  };

  pickTop('kicker', 'Tukang Tendang', (p) => p.kicksCount ?? 0);
  pickTop('climber', 'Raja Tangga', (p) => p.laddersCount ?? 0);
  pickTop('snakebite', 'Korban Ular', (p) => p.snakesCount ?? 0);
  return badges;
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
  nextActiveTurnBuff: SnakesActiveTurnBuff;
  nextCardUsedThisTurn: boolean;
  nextSwappedBoardTurnsLeft: number;
  rankings: SnakesRankingEntry[];
}

export function resolveSnakesTurn(params: {
  players: readonly SnakesPlayerState[];
  turnIndex: number;
  dice: number;
  bonusRollUsed: boolean;
  rollId: number;
  activeTurnBuff?: SnakesActiveTurnBuff;
  swappedBoardTurnsLeft?: number;
}): ResolveTurnResult {
  const {
    players,
    turnIndex,
    dice,
    bonusRollUsed,
    rollId,
    activeTurnBuff = null,
    swappedBoardTurnsLeft = 0,
  } = params;

  if (players.length === 0) {
    throw new RangeError('Cannot resolve a turn without players');
  }
  const safeIndex = Math.max(0, Math.min(players.length - 1, turnIndex));
  const actor = players[safeIndex];
  const fromPos = actor.position;
  const isBoardSwapped = swappedBoardTurnsLeft > 0;

  const effectiveSteps = activeTurnBuff === 'double_dice' ? dice * 2 : dice;
  const movedBackward = Boolean(actor.reversedNextRoll);
  const direction: 1 | -1 = movedBackward ? -1 : 1;

  const { path, afterStepsPos, bounced } = computeStepPath(
    fromPos,
    effectiveSteps,
    direction,
  );
  const rawJump = findJump(afterStepsPos, isBoardSwapped);

  let actorShielded = Boolean(actor.shielded);
  let shieldBlockedSnake = false;
  let jump: SnakesJumpInfo | null = rawJump;

  if (rawJump?.kind === 'snake' && actorShielded) {
    shieldBlockedSnake = true;
    actorShielded = false;
    jump = null;
  }

  const finalPos = jump ? jump.to : afterStepsPos;

  const kicked: SnakesKickedInfo[] = [];
  const shieldBlockedKicks: string[] = [];

  const tempPlayers = players.map((p) => {
    if (p.id === actor.id) {
      return {
        ...p,
        position: finalPos,
        shielded: actorShielded,
        reversedNextRoll: false,
      };
    }
    if (finalPos > SNAKES_SAFE_SQUARE && p.position === finalPos) {
      if (p.shielded) {
        shieldBlockedKicks.push(p.nickname);
        return { ...p, shielded: false };
      }
      kicked.push({ id: p.id, nickname: p.nickname, fromPos: p.position });
      return { ...p, position: SNAKES_SAFE_SQUARE };
    }
    return { ...p };
  });

  let nextPlayers = tempPlayers.map((p) =>
    p.id === actor.id
      ? {
          ...p,
          kicksCount: (p.kicksCount ?? 0) + kicked.length,
          laddersCount: (p.laddersCount ?? 0) + (jump?.kind === 'ladder' ? 1 : 0),
          snakesCount: (p.snakesCount ?? 0) + (jump?.kind === 'snake' ? 1 : 0),
        }
      : p,
  );

  const won = finalPos === SNAKES_BOARD_SIZE;
  const extraTurn = dice === 6 && !bonusRollUsed && !won;

  const skippedPlayers: string[] = [];
  let nextTurnIndex = safeIndex;
  let nextSwappedBoardTurnsLeft = swappedBoardTurnsLeft;

  if (!won && !extraTurn) {
    const len = nextPlayers.length;
    let cursor = safeIndex;
    let found = false;

    for (let step = 0; step < len; step++) {
      const candidate = findNextTurnIndex(nextPlayers, cursor);
      const candidatePlayer = nextPlayers[candidate];
      if (!candidatePlayer) break;

      if (candidatePlayer.id !== actor.id && (candidatePlayer.frozenTurns ?? 0) > 0) {
        skippedPlayers.push(candidatePlayer.nickname);
        nextPlayers = nextPlayers.map((p, idx) =>
          idx === candidate
            ? { ...p, frozenTurns: Math.max(0, (p.frozenTurns ?? 0) - 1) }
            : p,
        );
        cursor = candidate;
        continue;
      }

      nextTurnIndex = candidate;
      found = true;
      break;
    }

    if (!found) {
      nextTurnIndex = findNextTurnIndex(nextPlayers, safeIndex);
    }

    // Expire previous unused shield when the protected player's next turn starts
    if (nextPlayers[nextTurnIndex]?.shielded) {
      nextPlayers = nextPlayers.map((p, idx) =>
        idx === nextTurnIndex ? { ...p, shielded: false } : p,
      );
    }

    if (swappedBoardTurnsLeft > 0) {
      nextSwappedBoardTurnsLeft = Math.max(0, swappedBoardTurnsLeft - 1);
    }
  }

  const nextBonusRollUsed = won ? false : extraTurn;
  const nextActiveTurnBuff: SnakesActiveTurnBuff = null;
  const nextCardUsedThisTurn = won ? false : extraTurn;
  const winnerId = won ? actor.id : null;

  const event: SnakesMoveEvent = {
    rollId,
    actorId: actor.id,
    actorName: actor.nickname,
    dice,
    effectiveSteps,
    movedBackward,
    buffApplied: activeTurnBuff,
    shieldBlockedSnake,
    shieldBlockedKicks,
    skippedPlayers,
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
    nextActiveTurnBuff,
    nextCardUsedThisTurn,
    nextSwappedBoardTurnsLeft,
    rankings: computeRankings(nextPlayers, winnerId),
  };
}
