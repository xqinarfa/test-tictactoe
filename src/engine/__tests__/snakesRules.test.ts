import { describe, expect, it } from 'vitest';
import {
  SNAKES_BOARD_SIZE,
  SNAKES_LADDERS,
  SNAKES_SAFE_SQUARE,
  SNAKES_SNAKES,
  computeRoundBadges,
  computeStepPath,
  formatCountdown,
  resolveSnakesTurn,
  resolveTimeoutWinner,
  squareToGrid,
} from '../snakesRules';
import type { SnakesPlayerState } from '../../types/game';

function makePlayer(
  id: string,
  position: number,
  color: SnakesPlayerState['color'] = 'blue',
  nickname = id,
): SnakesPlayerState {
  return {
    id,
    nickname,
    color,
    position,
    isBot: false,
    connected: true,
    joinedAt: 0,
  };
}

describe('Snakes & Ladders Rules', () => {
  it('rejects a turn without players before reading the actor', () => {
    expect(() => resolveSnakesTurn({
      players: [], turnIndex: 0, dice: 2, bonusRollUsed: false, rollId: 1,
    })).toThrow(RangeError);
  });

  it('keeps the shield for a bonus roll but expires it after a frozen opponent is skipped', () => {
    const bonus = resolveSnakesTurn({
      players: [
        { ...makePlayer('A', 1), shielded: true },
        { ...makePlayer('B', 40), frozenTurns: 1 },
      ],
      turnIndex: 0, dice: 6, bonusRollUsed: false, rollId: 1,
    });
    expect(bonus.players[0].shielded).toBe(true);
    const next = resolveSnakesTurn({
      players: bonus.players, turnIndex: 0, dice: 2, bonusRollUsed: true, rollId: 2,
    });
    expect(next.event.skippedPlayers).toEqual(['B']);
    expect(next.nextTurnIndex).toBe(0);
    expect(next.players[0].shielded).toBe(false);
  });

  it('keeps disconnected players ranked but ineligible to win on timeout', () => {
    const offline = { ...makePlayer('B', 90), connected: false };
    const result = resolveTimeoutWinner([makePlayer('A', 50), offline, makePlayer('C', 60)]);
    expect(result.winnerId).toBe('C');
    expect(result.rankings.map(p => p.playerId)).toEqual(['C', 'B', 'A']);
    expect(resolveTimeoutWinner([offline]).winnerId).toBeNull();
  });

  it('has a valid curated map with distinct endpoints and no 1/100 starts', () => {
    const used = new Set<number>();

    for (const [fromStr, to] of Object.entries(SNAKES_LADDERS)) {
      const from = Number(fromStr);
      expect(from).toBeGreaterThan(1);
      expect(to).toBeGreaterThan(from);
      expect(to).toBeLessThan(SNAKES_BOARD_SIZE);
      expect(used.has(from)).toBe(false);
      expect(used.has(to)).toBe(false);
      used.add(from);
      used.add(to);
    }

    for (const [fromStr, to] of Object.entries(SNAKES_SNAKES)) {
      const from = Number(fromStr);
      expect(from).toBeLessThan(SNAKES_BOARD_SIZE);
      expect(to).toBeLessThan(from);
      expect(to).toBeGreaterThan(1);
      expect(used.has(from)).toBe(false);
      expect(used.has(to)).toBe(false);
      used.add(from);
      used.add(to);
    }
  });

  it('maps boustrophedon zig-zag coordinates accurately', () => {
    expect(squareToGrid(1)).toEqual({ row: 0, col: 0 });
    expect(squareToGrid(10)).toEqual({ row: 0, col: 9 });
    expect(squareToGrid(11)).toEqual({ row: 1, col: 9 });
    expect(squareToGrid(20)).toEqual({ row: 1, col: 0 });
    expect(squareToGrid(91)).toEqual({ row: 9, col: 9 });
    expect(squareToGrid(100)).toEqual({ row: 9, col: 0 });
  });

  it('bounces backward when overshooting 100', () => {
    const res = computeStepPath(98, 4);
    expect(res.bounced).toBe(true);
    expect(res.path).toEqual([99, 100, 99, 98]);
    expect(res.afterStepsPos).toBe(98);

    const from99 = computeStepPath(99, 5);
    expect(from99.bounced).toBe(true);
    expect(from99.path).toEqual([100, 99, 98, 97, 96]);
    expect(from99.afterStepsPos).toBe(96);
    expect(SNAKES_SNAKES[95]).toBeUndefined();

    const exact = computeStepPath(97, 3);
    expect(exact.bounced).toBe(false);
    expect(exact.path).toEqual([98, 99, 100]);
    expect(exact.afterStepsPos).toBe(100);
  });

  it('applies ladders and snakes accurately', () => {
    const ladderPlayers = [makePlayer('A', 1), makePlayer('B', 5, 'red')];
    const ladderRes = resolveSnakesTurn({
      players: ladderPlayers,
      turnIndex: 0,
      dice: 2,
      bonusRollUsed: false,
      rollId: 1,
    });
    expect(ladderRes.event.afterStepsPos).toBe(3);
    expect(ladderRes.event.jump).toEqual({ kind: 'ladder', from: 3, to: 22 });
    expect(ladderRes.players[0].position).toBe(22);

    const snakePlayers = [makePlayer('A', 94), makePlayer('B', 5, 'red')];
    const snakeRes = resolveSnakesTurn({
      players: snakePlayers,
      turnIndex: 0,
      dice: 4,
      bonusRollUsed: false,
      rollId: 2,
    });
    expect(snakeRes.event.afterStepsPos).toBe(98);
    expect(snakeRes.event.jump).toEqual({ kind: 'snake', from: 98, to: 28 });
    expect(snakeRes.players[0].position).toBe(28);
  });

  it('kicks opponents back to square 1 when landing exactly (including after jump), never when passing or on square 1', () => {
    // Landing directly on B at 6 (passing C at 4)
    const directRes = resolveSnakesTurn({
      players: [
        makePlayer('A', 2),
        makePlayer('B', 6, 'red', 'Budi'),
        makePlayer('C', 4, 'emerald', 'Susi'),
      ],
      turnIndex: 0,
      dice: 4,
      bonusRollUsed: false,
      rollId: 1,
    });
    expect(directRes.players[0].position).toBe(6);
    expect(directRes.players[1].position).toBe(SNAKES_SAFE_SQUARE); // kicked
    expect(directRes.players[2].position).toBe(4); // only passed, not kicked
    expect(directRes.event.kicked).toEqual([
      { id: 'B', nickname: 'Budi', fromPos: 6 },
    ]);
    expect(directRes.event.extraTurn).toBe(false);

    // Kicking after climbing ladder 3 -> 22
    const afterJumpRes = resolveSnakesTurn({
      players: [makePlayer('A', 1), makePlayer('B', 22, 'red', 'Budi')],
      turnIndex: 0,
      dice: 2,
      bonusRollUsed: false,
      rollId: 2,
    });
    expect(afterJumpRes.players[0].position).toBe(22);
    expect(afterJumpRes.players[1].position).toBe(SNAKES_SAFE_SQUARE);
    expect(afterJumpRes.event.kicked).toHaveLength(1);

    // Safe square 1 never kicks
    const safeStartRes = resolveSnakesTurn({
      players: [makePlayer('A', 1), makePlayer('B', 1, 'red')],
      turnIndex: 0,
      dice: 0,
      bonusRollUsed: false,
      rollId: 3,
    });
    expect(safeStartRes.event.kicked).toHaveLength(0);
  });

  it('grants at most 1 bonus roll on rolling 6', () => {
    const players = [makePlayer('A', 10), makePlayer('B', 12, 'red')];
    const firstSix = resolveSnakesTurn({
      players,
      turnIndex: 0,
      dice: 6,
      bonusRollUsed: false,
      rollId: 1,
    });
    expect(firstSix.event.extraTurn).toBe(true);
    expect(firstSix.nextTurnIndex).toBe(0);
    expect(firstSix.nextBonusRollUsed).toBe(true);

    const secondSix = resolveSnakesTurn({
      players: firstSix.players,
      turnIndex: 0,
      dice: 6,
      bonusRollUsed: firstSix.nextBonusRollUsed,
      rollId: 2,
    });
    expect(secondSix.event.extraTurn).toBe(false);
    expect(secondSix.nextTurnIndex).toBe(1);
    expect(secondSix.nextBonusRollUsed).toBe(false);
  });

  it('ends game immediately when hitting exact 100 and ranks winner #1', () => {
    const players = [makePlayer('A', 97), makePlayer('B', 80, 'red')];
    const winRes = resolveSnakesTurn({
      players,
      turnIndex: 0,
      dice: 3,
      bonusRollUsed: false,
      rollId: 1,
    });
    expect(winRes.event.won).toBe(true);
    expect(winRes.winnerId).toBe('A');
    expect(winRes.rankings[0].playerId).toBe('A');
    expect(winRes.rankings[0].rank).toBe(1);
    expect(winRes.rankings[1].playerId).toBe('B');
    expect(winRes.rankings[1].rank).toBe(2);
  });

  it('tracks kicks, ladders, and snakes stats and resolves timeout winner & badges', () => {
    const kickedTurn = resolveSnakesTurn({
      players: [makePlayer('A', 2, 'blue', 'Ani'), makePlayer('B', 6, 'red', 'Budi')],
      turnIndex: 0,
      dice: 4,
      bonusRollUsed: false,
      rollId: 1,
    });
    expect(kickedTurn.players[0].kicksCount).toBe(1);

    const ladderTurn = resolveSnakesTurn({
      players: kickedTurn.players,
      turnIndex: 1,
      dice: 2,
      bonusRollUsed: false,
      rollId: 2,
    });
    expect(ladderTurn.players[1].laddersCount).toBe(1);

    // Timeout tie at safe square 1 resolves by kicksCount then laddersCount
    const timeout = resolveTimeoutWinner([
      { ...makePlayer('A', 1, 'blue', 'Ani'), kicksCount: 2, laddersCount: 1 },
      { ...makePlayer('B', 1, 'red', 'Budi'), kicksCount: 1, laddersCount: 3 },
    ]);
    expect(timeout.winnerId).toBe('A');

    const badges = computeRoundBadges(
      [
        { ...makePlayer('A', 40, 'blue', 'Ani'), kicksCount: 2, laddersCount: 1, snakesCount: 0 },
        { ...makePlayer('B', 20, 'red', 'Budi'), kicksCount: 0, laddersCount: 3, snakesCount: 2 },
      ],
      'A',
      'timeout',
    );
    expect(badges.find((b) => b.id === 'champion')?.label).toBe('Juara Waktu');
    expect(badges.find((b) => b.id === 'kicker')?.nickname).toBe('Ani');
    expect(badges.find((b) => b.id === 'climber')?.nickname).toBe('Budi');
    expect(badges.find((b) => b.id === 'snakebite')?.nickname).toBe('Budi');

    expect(formatCountdown(420)).toBe('07:00');
    expect(formatCountdown(59)).toBe('00:59');
    expect(formatCountdown(0)).toBe('00:00');
  });
});
