import { describe, expect, it } from 'vitest';
import {
  applyMatchResultToStats,
  calculateOnlinePointsDelta,
  createEmptyPlayerStats,
  formatOnlineResultToast,
} from '../scoring';

describe('calculateOnlinePointsDelta', () => {
  it('awards +25/-25 on the first match in a room', () => {
    expect(calculateOnlinePointsDelta(null, 'X')).toEqual({
      delta: 25,
      isRematch: false,
      isRevenge: false,
    });
  });

  it('awards +10/-10 when the previous winner wins a rematch', () => {
    expect(calculateOnlinePointsDelta('X', 'X')).toEqual({
      delta: 10,
      isRematch: true,
      isRevenge: false,
    });
  });

  it('awards +25/-25 when the previous loser wins a rematch (revenge)', () => {
    expect(calculateOnlinePointsDelta('X', 'O')).toEqual({
      delta: 25,
      isRematch: true,
      isRevenge: true,
    });
  });
});

describe('applyMatchResultToStats', () => {
  it('increments wins, points, and streak on win', () => {
    const next = applyMatchResultToStats(createEmptyPlayerStats(), true, 25);
    expect(next).toEqual({
      points: 25,
      wins: 1,
      losses: 0,
      currentStreak: 1,
      bestStreak: 1,
    });
  });

  it('clamps points at 0 when losing below zero', () => {
    const next = applyMatchResultToStats(
      { points: 10, wins: 1, losses: 0, currentStreak: 1, bestStreak: 1 },
      false,
      25,
    );
    expect(next).toEqual({
      points: 0,
      wins: 1,
      losses: 1,
      currentStreak: 0,
      bestStreak: 1,
    });
  });

  it('preserves bestStreak after a loss resets currentStreak', () => {
    const afterWin1 = applyMatchResultToStats(null, true, 25);
    const afterWin2 = applyMatchResultToStats(afterWin1, true, 10);
    const afterLoss = applyMatchResultToStats(afterWin2, false, 25);
    expect(afterLoss.currentStreak).toBe(0);
    expect(afterLoss.bestStreak).toBe(2);
    expect(afterLoss.points).toBe(10);
  });
});

describe('formatOnlineResultToast', () => {
  it('formats first win, rematch win, and revenge messages clearly', () => {
    expect(
      formatOnlineResultToast(
        { roundId: 1, winner: 'X', delta: 25, isRematch: false, isRevenge: false },
        'X',
      ),
    ).toContain('+25');
    expect(
      formatOnlineResultToast(
        { roundId: 2, winner: 'X', delta: 10, isRematch: true, isRevenge: false },
        'X',
      ),
    ).toContain('+10');
    expect(
      formatOnlineResultToast(
        { roundId: 3, winner: 'O', delta: 25, isRematch: true, isRevenge: true },
        'X',
      ),
    ).toContain('-25');
  });
});
