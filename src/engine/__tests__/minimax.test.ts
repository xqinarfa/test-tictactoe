import { describe, expect, it } from 'vitest';
import { computeAiDecision, minimax } from '../minimax';
import { TranspositionTable } from '../transposition';
import { computeZobristHash } from '../zobrist';
import type { Board } from '../../types/game';

describe('Zobrist Hashing, Transposition Table & GM Minimax', () => {
  it('computes distinct Zobrist hashes for different turns and boards', () => {
    const board: Board = [
      'X', null, 'O',
      null, 'X', null,
      null, null, null,
    ];
    const hashX = computeZobristHash(board, 'X');
    const hashO = computeZobristHash(board, 'O');
    expect(hashX).not.toBe(hashO);
    expect(computeZobristHash([...board], 'X')).toBe(hashX);
  });

  it('respects depth replacement and capacity eviction in TranspositionTable', () => {
    const tt = new TranspositionTable(2);
    tt.set({ hash: 1n, depth: 3, score: 10, flag: 'EXACT', bestMove: null });
    // Lower depth should not overwrite higher depth
    tt.set({ hash: 1n, depth: 1, score: 99, flag: 'EXACT', bestMove: null });
    expect(tt.get(1n)?.score).toBe(10);

    // Higher depth should overwrite
    tt.set({ hash: 1n, depth: 5, score: 25, flag: 'EXACT', bestMove: null });
    expect(tt.get(1n)?.score).toBe(25);

    tt.set({ hash: 2n, depth: 2, score: 5, flag: 'EXACT', bestMove: null });
    tt.set({ hash: 3n, depth: 2, score: 7, flag: 'EXACT', bestMove: null });
    expect(tt.size).toBe(2);
    expect(tt.get(1n)).toBeUndefined();
  });

  it('takes immediate Mate-in-1 in GM Mode', () => {
    const tt = new TranspositionTable();
    const board: Board = [
      'O', 'O', null,
      'X', 'X', null,
      null, null, null,
    ];
    const decision = computeAiDecision(
      {
        board,
        difficulty: 'gm',
        positionCounts: [],
        lastGmMove: null,
        gmMoveHistory: [],
        playerJustUndid: false,
      },
      tt,
    );
    expect(decision.move).toEqual({ type: 'place', from: null, to: 2 });
  });

  it('blocks opponent Mate-in-1 threat in GM Mode', () => {
    const tt = new TranspositionTable();
    const board: Board = [
      'X', 'X', null,
      null, 'O', null,
      null, null, null,
    ];
    const decision = computeAiDecision(
      {
        board,
        difficulty: 'gm',
        positionCounts: [],
        lastGmMove: null,
        gmMoveHistory: [],
        playerJustUndid: false,
      },
      tt,
    );
    expect(decision.move).toEqual({ type: 'place', from: null, to: 2 });
  });

  it('hard-bans undo in GM Mode when non-suicidal alternatives exist', () => {
    const tt = new TranspositionTable();
    // Suppose X has 3 pieces (0, 1, 7) and O has (3, 5, 8). Last GM move was 6 -> 3.
    const nonWinBoard: Board = [
      'X', 'X', null,
      'O', null, 'O',
      null, 'X', 'O',
    ];
    const decision = computeAiDecision(
      {
        board: nonWinBoard,
        difficulty: 'gm',
        positionCounts: [],
        lastGmMove: { type: 'slide', from: 6, to: 3 },
        gmMoveHistory: ['6->3'],
        playerJustUndid: true,
      },
      tt,
    );
    expect(decision.move).not.toBeNull();
    expect(decision.move).not.toEqual({ type: 'slide', from: 3, to: 6 });
  });

  it('populates TranspositionTable during depth-6 minimax search', () => {
    const tt = new TranspositionTable();
    const board: Board = [
      'X', null, null,
      null, 'O', null,
      null, null, null,
    ];
    const score = minimax(board, 6, -Infinity, Infinity, false, new Set(), tt, 0);
    expect(typeof score).toBe('number');
    expect(tt.size).toBeGreaterThan(10);
  });
});
