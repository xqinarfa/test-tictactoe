import type {
  SnakesActiveTurnBuff,
  SnakesCardDef,
  SnakesCardEvent,
  SnakesCardId,
  SnakesPlayerCard,
  SnakesPlayerState,
} from '../types/game';

export const SNAKES_CARDS_PER_PLAYER = 2;
export const WIND_STORM_STEPS = 4;
export const QUAKE_MIN_SQUARE = 2;
export const QUAKE_MAX_SQUARE = 95;

export const SNAKES_CARDS: Readonly<Record<SnakesCardId, SnakesCardDef>> = {
  // BUFF
  double_dice: {
    id: 'double_dice',
    name: 'Dadu Ganda 2×',
    shortDesc: 'Angka dadu giliran ini dikali 2.',
    category: 'buff',
    needsTarget: false,
  },
  snake_shield: {
    id: 'snake_shield',
    name: 'Perisai Ular',
    shortDesc: 'Kebal 1× gigitan ular atau tendangan.',
    category: 'buff',
    needsTarget: false,
  },
  high_roll: {
    id: 'high_roll',
    name: 'Dadu Gacor',
    shortDesc: 'Hasil dadu dijamin 4, 5, atau 6.',
    category: 'buff',
    needsTarget: false,
  },
  // ATTACK
  reverse_roll: {
    id: 'reverse_roll',
    name: 'Langkah Mundur',
    shortDesc: 'Target berjalan mundur saat lempar dadu.',
    category: 'attack',
    needsTarget: true,
  },
  swap_position: {
    id: 'swap_position',
    name: 'Tukar Posisi',
    shortDesc: 'Tukar petak langsung dengan 1 lawan.',
    category: 'attack',
    needsTarget: true,
  },
  freeze_turn: {
    id: 'freeze_turn',
    name: 'Bekukan Giliran',
    shortDesc: 'Lewati 1× giliran berikutnya target.',
    category: 'attack',
    needsTarget: true,
  },
  // AREA
  board_quake: {
    id: 'board_quake',
    name: 'Gempa Papan',
    shortDesc: 'Guncang papan & acak semua posisi.',
    category: 'area',
    needsTarget: false,
  },
  swap_snakes_ladders: {
    id: 'swap_snakes_ladders',
    name: 'Dunia Terbalik',
    shortDesc: 'Tukar tangga ↔ ular selama 1 putaran.',
    category: 'area',
    needsTarget: false,
  },
  wind_storm: {
    id: 'wind_storm',
    name: 'Angin Ribut',
    shortDesc: 'Semua bidak mundur 4 petak.',
    category: 'area',
    needsTarget: false,
  },
};

export const SNAKES_CARD_IDS: readonly SnakesCardId[] = Object.keys(
  SNAKES_CARDS,
) as SnakesCardId[];

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Deals 2 unique random cards per player for a fresh session (no duplicates across players up to 4 players). */
export function dealSessionCards(
  playerIds: readonly string[],
  rng: () => number = Math.random,
): Record<string, SnakesPlayerCard[]> {
  let pool = shuffle(SNAKES_CARD_IDS, rng);
  let cursor = 0;
  const result: Record<string, SnakesPlayerCard[]> = {};

  for (const id of playerIds) {
    const hand: SnakesPlayerCard[] = [];
    for (let k = 0; k < SNAKES_CARDS_PER_PLAYER; k++) {
      if (cursor >= pool.length) {
        pool = shuffle(SNAKES_CARD_IDS, rng);
        cursor = 0;
      }
      hand.push({ id: pool[cursor], used: false });
      cursor += 1;
    }
    result[id] = hand;
  }
  return result;
}

export function attachDealtCards(
  players: readonly SnakesPlayerState[],
  rng: () => number = Math.random,
): SnakesPlayerState[] {
  const dealt = dealSessionCards(
    players.map((p) => p.id),
    rng,
  );
  return players.map((p) => ({
    ...p,
    cards: dealt[p.id] ?? [],
    shielded: false,
    reversedNextRoll: false,
    frozenTurns: 0,
  }));
}

export function rollDiceWithBuff(
  buff: SnakesActiveTurnBuff,
  rng: () => number = Math.random,
): number {
  if (buff === 'high_roll') {
    return Math.floor(rng() * 3) + 4; // 4, 5, or 6
  }
  return Math.floor(rng() * 6) + 1;
}

export function getValidCardTargets(
  players: readonly SnakesPlayerState[],
  actorId: string,
): SnakesPlayerState[] {
  return players.filter((p) => p.id !== actorId && p.connected);
}

export type ApplyPowerCardResult =
  | {
      ok: true;
      players: SnakesPlayerState[];
      activeTurnBuff: SnakesActiveTurnBuff;
      swappedBoardTurnsLeft: number;
      event: SnakesCardEvent;
    }
  | {
      ok: false;
      reason: string;
    };

export function applyPowerCard(params: {
  players: readonly SnakesPlayerState[];
  turnIndex: number;
  cardId: SnakesCardId;
  targetPlayerId?: string | null;
  activeTurnBuff: SnakesActiveTurnBuff;
  cardUsedThisTurn: boolean;
  bonusRollUsed: boolean;
  swappedBoardTurnsLeft: number;
  eventId: number;
  rng?: () => number;
}): ApplyPowerCardResult {
  const {
    players,
    turnIndex,
    cardId,
    targetPlayerId,
    activeTurnBuff,
    cardUsedThisTurn,
    bonusRollUsed,
    swappedBoardTurnsLeft,
    eventId,
    rng = Math.random,
  } = params;

  if (cardUsedThisTurn) {
    return { ok: false, reason: 'Maksimal 1 kartu per giliran.' };
  }
  if (bonusRollUsed) {
    return { ok: false, reason: 'Kartu tidak bisa dipakai saat bonus dadu 6.' };
  }

  const safeIndex = Math.max(0, Math.min(players.length - 1, turnIndex));
  const actor = players[safeIndex];
  if (!actor) {
    return { ok: false, reason: 'Pemain tidak ditemukan.' };
  }

  const cardDef = SNAKES_CARDS[cardId];
  if (!cardDef) {
    return { ok: false, reason: 'Kartu tidak valid.' };
  }

  const hand = actor.cards ?? [];
  const cardIdx = hand.findIndex((c) => c.id === cardId && !c.used);
  if (cardIdx === -1) {
    return { ok: false, reason: 'Kartu tidak tersedia atau sudah terpakai.' };
  }

  // Resolve target for attack cards
  let target: SnakesPlayerState | null = null;
  if (cardDef.needsTarget) {
    const validTargets = getValidCardTargets(players, actor.id);
    if (validTargets.length === 0) {
      return { ok: false, reason: 'Tidak ada target lawan yang tersedia.' };
    }
    if (targetPlayerId) {
      target = validTargets.find((p) => p.id === targetPlayerId) ?? null;
      if (!target) {
        return { ok: false, reason: 'Target lawan tidak valid.' };
      }
    } else if (validTargets.length === 1) {
      target = validTargets[0];
    } else {
      return { ok: false, reason: 'Pilih 1 target lawan terlebih dahulu.' };
    }
  }

  // Clone players and mark actor's card as used
  let nextPlayers: SnakesPlayerState[] = players.map((p) => {
    if (p.id !== actor.id) return { ...p };
    return {
      ...p,
      cards: (p.cards ?? []).map((c, idx) =>
        idx === cardIdx ? { ...c, used: true } : { ...c },
      ),
    };
  });

  let nextBuff: SnakesActiveTurnBuff = activeTurnBuff;
  let nextSwappedTurns = swappedBoardTurnsLeft;
  let newPositions: Record<string, number> | null = null;
  let swappedTurnsOut: number | null = null;
  let summary = '';

  switch (cardId) {
    case 'double_dice': {
      nextBuff = 'double_dice';
      summary = `${actor.nickname} pakai Dadu Ganda 2×!`;
      break;
    }
    case 'snake_shield': {
      nextPlayers = nextPlayers.map((p) =>
        p.id === actor.id ? { ...p, shielded: true } : p,
      );
      summary = `${actor.nickname} mengaktifkan Perisai Ular!`;
      break;
    }
    case 'high_roll': {
      nextBuff = 'high_roll';
      summary = `${actor.nickname} pakai Dadu Gacor (4–6)!`;
      break;
    }
    case 'reverse_roll': {
      nextPlayers = nextPlayers.map((p) =>
        p.id === target!.id ? { ...p, reversedNextRoll: true } : p,
      );
      summary = `${actor.nickname} mengutuk ${target!.nickname}: giliran berikutnya mundur!`;
      break;
    }
    case 'swap_position': {
      const actorPos = actor.position;
      const targetPos = target!.position;
      nextPlayers = nextPlayers.map((p) => {
        if (p.id === actor.id) return { ...p, position: targetPos };
        if (p.id === target!.id) return { ...p, position: actorPos };
        return p;
      });
      newPositions = {
        [actor.id]: targetPos,
        [target!.id]: actorPos,
      };
      summary = `${actor.nickname} tukar posisi dengan ${target!.nickname} (${actorPos} ↔ ${targetPos})!`;
      break;
    }
    case 'freeze_turn': {
      nextPlayers = nextPlayers.map((p) =>
        p.id === target!.id
          ? { ...p, frozenTurns: (p.frozenTurns ?? 0) + 1 }
          : p,
      );
      summary = `${actor.nickname} membekukan giliran ${target!.nickname}!`;
      break;
    }
    case 'board_quake': {
      const pool: number[] = [];
      for (let sq = QUAKE_MIN_SQUARE; sq <= QUAKE_MAX_SQUARE; sq++) {
        pool.push(sq);
      }
      const shuffledSquares = shuffle(pool, rng);
      const posMap: Record<string, number> = {};
      nextPlayers = nextPlayers.map((p, idx) => {
        const nextPos = shuffledSquares[idx % shuffledSquares.length];
        posMap[p.id] = nextPos;
        return { ...p, position: nextPos };
      });
      newPositions = posMap;
      summary = `${actor.nickname} memicu Gempa Papan! Semua posisi diacak!`;
      break;
    }
    case 'swap_snakes_ladders': {
      const activeCount = Math.max(
        1,
        nextPlayers.filter((p) => p.connected).length,
      );
      nextSwappedTurns = activeCount;
      swappedTurnsOut = activeCount;
      summary = `${actor.nickname} mengaktifkan Dunia Terbalik! Tangga ↔ Ular selama ${activeCount} giliran!`;
      break;
    }
    case 'wind_storm': {
      const posMap: Record<string, number> = {};
      nextPlayers = nextPlayers.map((p) => {
        const nextPos = Math.max(1, p.position - WIND_STORM_STEPS);
        posMap[p.id] = nextPos;
        return { ...p, position: nextPos };
      });
      newPositions = posMap;
      summary = `${actor.nickname} memicu Angin Ribut! Semua bidak mundur ${WIND_STORM_STEPS} petak!`;
      break;
    }
  }

  return {
    ok: true,
    players: nextPlayers,
    activeTurnBuff: nextBuff,
    swappedBoardTurnsLeft: nextSwappedTurns,
    event: {
      eventId,
      actorId: actor.id,
      actorName: actor.nickname,
      cardId,
      cardName: cardDef.name,
      category: cardDef.category,
      targetId: target?.id ?? null,
      targetName: target?.nickname ?? null,
      newPositions,
      swappedTurnsLeft: swappedTurnsOut,
      summary,
    },
  };
}

export interface BotCardDecision {
  cardId: SnakesCardId;
  targetPlayerId?: string;
}

/** Lightweight heuristic so bots play Power-Up Cards at meaningful moments. */
export function chooseBotCardAction(params: {
  players: readonly SnakesPlayerState[];
  turnIndex: number;
  cardUsedThisTurn: boolean;
  bonusRollUsed: boolean;
  swappedBoardTurnsLeft: number;
  rng?: () => number;
}): BotCardDecision | null {
  const {
    players,
    turnIndex,
    cardUsedThisTurn,
    bonusRollUsed,
    swappedBoardTurnsLeft,
    rng = Math.random,
  } = params;

  if (cardUsedThisTurn || bonusRollUsed) return null;
  const actor = players[turnIndex];
  if (!actor) return null;

  const unused = (actor.cards ?? []).filter((c) => !c.used);
  if (unused.length === 0) return null;

  const opponents = getValidCardTargets(players, actor.id).sort(
    (a, b) => b.position - a.position,
  );
  const leader = opponents[0] ?? null;

  // Give a small natural pacing delay so bots don't always dump both cards in turns 1-2
  if (actor.position <= 10 && (!leader || leader.position <= 20)) {
    return null;
  }

  const candidates: BotCardDecision[] = [];

  for (const card of unused) {
    switch (card.id) {
      case 'swap_position':
        if (leader && leader.position - actor.position >= 14) {
          candidates.push({ cardId: 'swap_position', targetPlayerId: leader.id });
        }
        break;
      case 'freeze_turn':
        if (leader && leader.position >= 45 && !(leader.frozenTurns && leader.frozenTurns > 0)) {
          candidates.push({ cardId: 'freeze_turn', targetPlayerId: leader.id });
        }
        break;
      case 'reverse_roll':
        if (leader && leader.position >= 16 && !leader.reversedNextRoll) {
          candidates.push({ cardId: 'reverse_roll', targetPlayerId: leader.id });
        }
        break;
      case 'double_dice':
        if (actor.position <= 84 && !actor.reversedNextRoll) {
          candidates.push({ cardId: 'double_dice' });
        }
        break;
      case 'high_roll':
        if (actor.position <= 94 && !actor.reversedNextRoll) {
          candidates.push({ cardId: 'high_roll' });
        }
        break;
      case 'snake_shield':
        if (actor.position >= 40 && !actor.shielded) {
          candidates.push({ cardId: 'snake_shield' });
        }
        break;
      case 'board_quake':
        if (leader && leader.position - actor.position >= 22) {
          candidates.push({ cardId: 'board_quake' });
        }
        break;
      case 'swap_snakes_ladders':
        if (
          swappedBoardTurnsLeft === 0 &&
          (actor.position >= 28 || (leader && leader.position >= 65))
        ) {
          candidates.push({ cardId: 'swap_snakes_ladders' });
        }
        break;
      case 'wind_storm':
        if (leader && leader.position >= 30 && leader.position - actor.position >= 6) {
          candidates.push({ cardId: 'wind_storm' });
        }
        break;
    }
  }

  if (candidates.length === 0) return null;
  // ~55% chance to trigger when a good opportunity exists
  if (rng() > 0.55) return null;

  return candidates[Math.floor(rng() * candidates.length)];
}
