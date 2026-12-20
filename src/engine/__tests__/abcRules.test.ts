import { describe, expect, it } from 'vitest';
import type { AbcPlayerState } from '../../types/game';
import {
  evaluateAbcRound,
  getAvailableLetters,
  normalizeAnswer,
  resolveTargetLetter,
  validateAbcAnswer,
} from '../abcRules';

function makePlayer(overrides: Partial<AbcPlayerState>): AbcPlayerState {
  return {
    id: 'p1',
    nickname: 'Pemain',
    lives: 3,
    connected: true,
    joinedAt: 1,
    fingerChoice: null,
    answer: null,
    lastRoundOutcome: null,
    ...overrides,
  };
}

describe('normalizeAnswer', () => {
  it('lowercases, trims, strips punctuation, and collapses spaces', () => {
    expect(normalizeAnswer('  Nasi   Goreng!! ')).toBe('nasi goreng');
    expect(normalizeAnswer('Banda-Aceh')).toBe('banda aceh');
  });
});

describe('getAvailableLetters & resolveTargetLetter', () => {
  it('excludes impossible letters (e.g. X in buah) and avoids repeating used letters', () => {
    const letters = getAvailableLetters('buah');
    expect(letters).not.toContain('X');
    expect(letters).toContain('Z');

    const withoutA = getAvailableLetters('buah', ['A', 'B']);
    expect(withoutA).not.toContain('A');
    expect(withoutA).not.toContain('B');
  });

  it('can reach Z on round 1 with only 2 players thanks to anchor letter wrap-around', () => {
    const letters = getAvailableLetters('buah');
    const anchor = 'W';
    const anchorIdx = letters.indexOf(anchor);
    const zIdx = letters.indexOf('Z');
    const fingersNeeded = zIdx - anchorIdx + 1;
    expect(fingersNeeded).toBeLessThanOrEqual(20);
    expect(resolveTargetLetter(letters, anchor, fingersNeeded)).toBe('Z');
  });
});

describe('validateAbcAnswer', () => {
  it('accepts valid Indonesian dictionary answers matching target letter', () => {
    expect(validateAbcAnswer('buah', 'Z', 'Zaitun')).toBe('correct');
    expect(validateAbcAnswer('makanan', 'N', '  nasi  goreng ')).toBe('correct');
  });

  it('rejects wrong starting letter, gibberish, and empty answers', () => {
    expect(validateAbcAnswer('buah', 'A', 'Mangga')).toBe('wrong');
    expect(validateAbcAnswer('buah', 'B', 'Batu')).toBe('wrong');
    expect(validateAbcAnswer('buah', 'A', '   ')).toBe('empty');
    expect(validateAbcAnswer('buah', 'A', null)).toBe('empty');
  });
});

describe('evaluateAbcRound', () => {
  it('keeps duplicate valid answers safe and subtracts 1 life only on wrong or empty', () => {
    const players = [
      makePlayer({ id: 'p1', nickname: 'A', lives: 3, answer: 'Apel' }),
      makePlayer({ id: 'p2', nickname: 'B', lives: 3, answer: 'apel' }),
      makePlayer({ id: 'p3', nickname: 'C', lives: 2, answer: 'Asbak' }),
      makePlayer({ id: 'p4', nickname: 'D', lives: 1, answer: '' }),
    ];

    const res = evaluateAbcRound(players, 'buah', 'A');
    expect(res.results.p1).toMatchObject({ outcome: 'correct', nextLives: 3 });
    expect(res.results.p2).toMatchObject({ outcome: 'correct', nextLives: 3 });
    expect(res.results.p3).toMatchObject({ outcome: 'wrong', nextLives: 1 });
    expect(res.results.p4).toMatchObject({ outcome: 'empty', nextLives: 0 });
    expect(res.isGameOver).toBe(false);
    expect(res.aliveCountAfter).toBe(3);
  });

  it('declares Last Man Standing winner when only 1 player remains alive', () => {
    const players = [
      makePlayer({ id: 'p1', lives: 1, answer: 'Komodo' }),
      makePlayer({ id: 'p2', lives: 1, answer: 'Kursi' }),
    ];

    const res = evaluateAbcRound(players, 'hewan', 'K');
    expect(res.isGameOver).toBe(true);
    expect(res.winnerIds).toEqual(['p1']);
  });

  it('handles mutual elimination draw gracefully', () => {
    const players = [
      makePlayer({ id: 'p1', lives: 1, answer: '' }),
      makePlayer({ id: 'p2', lives: 1, answer: 'Ngawur' }),
    ];

    const res = evaluateAbcRound(players, 'buah', 'A');
    expect(res.isGameOver).toBe(true);
    expect(res.winnerIds).toEqual([]);
  });
});
