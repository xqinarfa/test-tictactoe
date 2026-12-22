import { describe, expect, it } from 'vitest';
import {
  QUAKE_MAX_SQUARE,
  QUAKE_MIN_SQUARE,
  SNAKES_CARD_IDS,
  WIND_STORM_STEPS,
  applyPowerCard,
  chooseBotCardAction,
  dealSessionCards,
  rollDiceWithBuff,
} from '../snakesCards';
import {
  SNAKES_LADDERS,
  SNAKES_SAFE_SQUARE,
  SNAKES_SNAKES,
  findJump,
  getEffectiveBoardMaps,
  resolveSnakesTurn,
} from '../snakesRules';
import type { SnakesCardId, SnakesPlayerState } from '../../types/game';

function makePlayer(
  id: string,
  position: number,
  cards: SnakesCardId[] = [],
  overrides: Partial<SnakesPlayerState> = {},
): SnakesPlayerState {
  return {
    id,
    nickname: id,
    color: 'blue',
    position,
    isBot: false,
    connected: true,
    joinedAt: 0,
    cards: cards.map((c) => ({ id: c, used: false })),
    shielded: false,
    reversedNextRoll: false,
    frozenTurns: 0,
    ...overrides,
  };
}

describe('Snakes & Ladders Power-Up Cards', () => {
  it('deals 2 unique cards per player with no duplicates across a 4-player session', () => {
    expect(SNAKES_CARD_IDS).toHaveLength(9);
    const dealt = dealSessionCards(['p1', 'p2', 'p3', 'p4']);
    const seen = new Set<SnakesCardId>();

    for (const pid of ['p1', 'p2', 'p3', 'p4']) {
      expect(dealt[pid]).toHaveLength(2);
      for (const card of dealt[pid]) {
        expect(card.used).toBe(false);
        expect(seen.has(card.id)).toBe(false);
        seen.add(card.id);
      }
    }
    expect(seen.size).toBe(8);
  });

  it('prevents using more than 1 card per turn or during bonus roll', () => {
    const players = [
      makePlayer('A', 10, ['double_dice', 'high_roll']),
      makePlayer('B', 20, ['freeze_turn']),
    ];

    const secondTry = applyPowerCard({
      players,
      turnIndex: 0,
      cardId: 'high_roll',
      activeTurnBuff: 'double_dice',
      cardUsedThisTurn: true,
      bonusRollUsed: false,
      swappedBoardTurnsLeft: 0,
      eventId: 2,
    });
    expect(secondTry.ok).toBe(false);

    const bonusTry = applyPowerCard({
      players,
      turnIndex: 0,
      cardId: 'double_dice',
      activeTurnBuff: null,
      cardUsedThisTurn: false,
      bonusRollUsed: true,
      swappedBoardTurnsLeft: 0,
      eventId: 3,
    });
    expect(bonusTry.ok).toBe(false);
  });

  it('applies BUFF cards: double_dice, snake_shield, and high_roll', () => {
    // Dadu Ganda 2x (raw dice 6 still grants bonus roll)
    const pDouble = [makePlayer('A', 10, ['double_dice']), makePlayer('B', 5)];
    const actDouble = applyPowerCard({
      players: pDouble,
      turnIndex: 0,
      cardId: 'double_dice',
      activeTurnBuff: null,
      cardUsedThisTurn: false,
      bonusRollUsed: false,
      swappedBoardTurnsLeft: 0,
      eventId: 1,
    });
    expect(actDouble.ok).toBe(true);
    if (!actDouble.ok) return;
    expect(actDouble.activeTurnBuff).toBe('double_dice');
    expect(actDouble.players[0].cards?.[0].used).toBe(true);

    const rollDouble = resolveSnakesTurn({
      players: actDouble.players,
      turnIndex: 0,
      dice: 6,
      bonusRollUsed: false,
      rollId: 1,
      activeTurnBuff: actDouble.activeTurnBuff,
    });
    expect(rollDouble.event.effectiveSteps).toBe(12);
    expect(rollDouble.players[0].position).toBe(22);
    expect(rollDouble.event.extraTurn).toBe(true);
    expect(rollDouble.nextActiveTurnBuff).toBeNull();
    expect(rollDouble.nextCardUsedThisTurn).toBe(true);

    // Dadu Gacor guarantees 4..6
    expect(rollDiceWithBuff('high_roll', () => 0)).toBe(4);
    expect(rollDiceWithBuff('high_roll', () => 0.99)).toBe(6);

    // Perisai Ular blocks 1 snake bite and 1 kick
    const pShield = [makePlayer('A', 94, ['snake_shield']), makePlayer('B', 90)];
    const actShield = applyPowerCard({
      players: pShield,
      turnIndex: 0,
      cardId: 'snake_shield',
      activeTurnBuff: null,
      cardUsedThisTurn: false,
      bonusRollUsed: false,
      swappedBoardTurnsLeft: 0,
      eventId: 2,
    });
    expect(actShield.ok).toBe(true);
    if (!actShield.ok) return;

    const snakeBlocked = resolveSnakesTurn({
      players: actShield.players,
      turnIndex: 0,
      dice: 4, // lands on snake head 98 -> 28
      bonusRollUsed: false,
      rollId: 2,
    });
    expect(snakeBlocked.event.shieldBlockedSnake).toBe(true);
    expect(snakeBlocked.players[0].position).toBe(98);
    expect(snakeBlocked.players[0].shielded).toBe(false);

    // Shield blocks kick from opponent
    const kickBlocked = resolveSnakesTurn({
      players: [
        makePlayer('A', 10),
        makePlayer('B', 14, [], { shielded: true }),
      ],
      turnIndex: 0,
      dice: 4,
      bonusRollUsed: false,
      rollId: 3,
    });
    expect(kickBlocked.event.kicked).toHaveLength(0);
    expect(kickBlocked.event.shieldBlockedKicks).toEqual(['B']);
    expect(kickBlocked.players[1].position).toBe(14);
    expect(kickBlocked.players[1].shielded).toBe(false);
  });

  it('expires an unused shield when the shielded player starts their next turn', () => {
    const res = resolveSnakesTurn({
      players: [
        makePlayer('A', 10),
        makePlayer('B', 20, [], { shielded: true }),
      ],
      turnIndex: 0,
      dice: 2,
      bonusRollUsed: false,
      rollId: 1,
    });
    expect(res.nextTurnIndex).toBe(1);
    expect(res.players[1].shielded).toBe(false);
  });

  it('applies ATTACK cards: reverse_roll, swap_position, and freeze_turn', () => {
    const players = [
      makePlayer('A', 10, ['reverse_roll']),
      makePlayer('B', 20, ['swap_position']),
      makePlayer('C', 30, ['freeze_turn']),
    ];

    // Requires explicit target when >1 opponents
    const missingTarget = applyPowerCard({
      players,
      turnIndex: 0,
      cardId: 'reverse_roll',
      targetPlayerId: null,
      activeTurnBuff: null,
      cardUsedThisTurn: false,
      bonusRollUsed: false,
      swappedBoardTurnsLeft: 0,
      eventId: 1,
    });
    expect(missingTarget.ok).toBe(false);

    // reverse_roll makes target walk backward on their next roll (clamped at 1)
    const rev = applyPowerCard({
      players,
      turnIndex: 0,
      cardId: 'reverse_roll',
      targetPlayerId: 'B',
      activeTurnBuff: null,
      cardUsedThisTurn: false,
      bonusRollUsed: false,
      swappedBoardTurnsLeft: 0,
      eventId: 2,
    });
    expect(rev.ok).toBe(true);
    if (!rev.ok) return;
    expect(rev.players[1].reversedNextRoll).toBe(true);

    const revRoll = resolveSnakesTurn({
      players: rev.players,
      turnIndex: 1,
      dice: 5,
      bonusRollUsed: false,
      rollId: 2,
    });
    expect(revRoll.event.movedBackward).toBe(true);
    expect(revRoll.players[1].position).toBe(15);
    expect(revRoll.players[1].reversedNextRoll).toBe(false);

    // Clamp at square 1
    const clampRoll = resolveSnakesTurn({
      players: [makePlayer('A', 3, [], { reversedNextRoll: true }), makePlayer('B', 10)],
      turnIndex: 0,
      dice: 6,
      bonusRollUsed: false,
      rollId: 3,
    });
    expect(clampRoll.players[0].position).toBe(SNAKES_SAFE_SQUARE);
    expect(clampRoll.event.path).toEqual([2, 1]);

    // swap_position swaps coordinates directly
    const swap = applyPowerCard({
      players,
      turnIndex: 1,
      cardId: 'swap_position',
      targetPlayerId: 'C',
      activeTurnBuff: null,
      cardUsedThisTurn: false,
      bonusRollUsed: false,
      swappedBoardTurnsLeft: 0,
      eventId: 3,
    });
    expect(swap.ok).toBe(true);
    if (!swap.ok) return;
    expect(swap.players[1].position).toBe(30);
    expect(swap.players[2].position).toBe(20);

    // freeze_turn skips target's next turn
    const freeze = applyPowerCard({
      players,
      turnIndex: 2,
      cardId: 'freeze_turn',
      targetPlayerId: 'A',
      activeTurnBuff: null,
      cardUsedThisTurn: false,
      bonusRollUsed: false,
      swappedBoardTurnsLeft: 0,
      eventId: 4,
    });
    expect(freeze.ok).toBe(true);
    if (!freeze.ok) return;
    const afterFreeze = resolveSnakesTurn({
      players: freeze.players,
      turnIndex: 2,
      dice: 1,
      bonusRollUsed: false,
      rollId: 4,
    });
    expect(afterFreeze.event.skippedPlayers).toEqual(['A']);
    expect(afterFreeze.nextTurnIndex).toBe(1);
    expect(afterFreeze.players[0].frozenTurns).toBe(0);
  });

  it('applies AREA cards: board_quake, swap_snakes_ladders (1 full round), and wind_storm', () => {
    const players = [
      makePlayer('A', 2, ['board_quake']),
      makePlayer('B', 40, ['swap_snakes_ladders']),
      makePlayer('C', 75, ['wind_storm']),
    ];

    // board_quake assigns distinct squares in [2..95]
    const quake = applyPowerCard({
      players,
      turnIndex: 0,
      cardId: 'board_quake',
      activeTurnBuff: null,
      cardUsedThisTurn: false,
      bonusRollUsed: false,
      swappedBoardTurnsLeft: 0,
      eventId: 1,
    });
    expect(quake.ok).toBe(true);
    if (!quake.ok) return;
    const quakePos = quake.players.map((p) => p.position);
    expect(new Set(quakePos).size).toBe(3);
    for (const pos of quakePos) {
      expect(pos).toBeGreaterThanOrEqual(QUAKE_MIN_SQUARE);
      expect(pos).toBeLessThanOrEqual(QUAKE_MAX_SQUARE);
    }

    // swap_snakes_ladders swaps ladders <-> snakes for N turns (3 players = 3 turns)
    const swapBoard = applyPowerCard({
      players,
      turnIndex: 1,
      cardId: 'swap_snakes_ladders',
      activeTurnBuff: null,
      cardUsedThisTurn: false,
      bonusRollUsed: false,
      swappedBoardTurnsLeft: 0,
      eventId: 2,
    });
    expect(swapBoard.ok).toBe(true);
    if (!swapBoard.ok) return;
    expect(swapBoard.swappedBoardTurnsLeft).toBe(3);

    const swappedMaps = getEffectiveBoardMaps(true);
    expect(Object.keys(swappedMaps.snakes)).toHaveLength(
      Object.keys(SNAKES_LADDERS).length,
    );
    expect(Object.keys(swappedMaps.ladders)).toHaveLength(
      Object.keys(SNAKES_SNAKES).length,
    );
    // Original ladder 3->22 is now snake 22->3; original snake 98->28 is now ladder 28->98
    expect(findJump(22, true)).toEqual({ kind: 'snake', from: 22, to: 3 });
    expect(findJump(28, true)).toEqual({ kind: 'ladder', from: 28, to: 98 });

    // Decrements by 1 on a normal turn
    const turnDuringSwap = resolveSnakesTurn({
      players: [makePlayer('A', 25), makePlayer('B', 40), makePlayer('C', 75)],
      turnIndex: 0,
      dice: 3, // lands on 28 -> climbs swapped ladder to 98!
      bonusRollUsed: false,
      rollId: 10,
      swappedBoardTurnsLeft: 3,
    });
    expect(turnDuringSwap.event.jump).toEqual({ kind: 'ladder', from: 28, to: 98 });
    expect(turnDuringSwap.nextSwappedBoardTurnsLeft).toBe(2);

    // wind_storm pushes everyone back 4 squares clamped at 1
    const storm = applyPowerCard({
      players,
      turnIndex: 2,
      cardId: 'wind_storm',
      activeTurnBuff: null,
      cardUsedThisTurn: false,
      bonusRollUsed: false,
      swappedBoardTurnsLeft: 0,
      eventId: 3,
    });
    expect(storm.ok).toBe(true);
    if (!storm.ok) return;
    expect(storm.players[0].position).toBe(1);
    expect(storm.players[1].position).toBe(40 - WIND_STORM_STEPS);
    expect(storm.players[2].position).toBe(75 - WIND_STORM_STEPS);
  });

  it('allows bots to pick smart Power-Up Card actions when opportunities arise', () => {
    const decision = chooseBotCardAction({
      players: [
        makePlayer('bot', 20, ['swap_position'], { isBot: true }),
        makePlayer('leader', 65),
      ],
      turnIndex: 0,
      cardUsedThisTurn: false,
      bonusRollUsed: false,
      swappedBoardTurnsLeft: 0,
      rng: () => 0.1,
    });
    expect(decision).toEqual({
      cardId: 'swap_position',
      targetPlayerId: 'leader',
    });
  });
});
