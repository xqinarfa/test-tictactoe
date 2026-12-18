import { describe, expect, it } from 'vitest';
import {
  checkWinner,
  countPieces,
  getAllLegalMoves,
  getValidSlidesForCell,
  isSamePieceMove,
  isUndoMove,
} from '../rules';
import type { Board } from '../../types/game';

describe('Core Game Rules', () => {
  it('allows 8-direction queen-like slides when unobstructed', () => {
    const board: Board = [
      'X', null, null,
      null, null, null,
      null, null, null,
    ];
    const slides = getValidSlidesForCell(0, board).sort((a, b) => a - b);
    // From top-left (0): right (1,2), down (3,6), diagonal (4,8)
    expect(slides).toEqual([1, 2, 3, 4, 6, 8]);
  });

  it('blocks sliding past occupied squares (no jumping)', () => {
    const board: Board = [
      null, null, 'X',
      null, null, 'O',
      null, null, null,
    ];
    const slides = getValidSlidesForCell(2, board).sort((a, b) => a - b);
    // Index 5 is occupied by O, so index 8 is blocked. Left (1,0) and diag (4,6) are open.
    expect(slides).toEqual([0, 1, 4, 6]);
  });

  it('switches from placement to sliding phase at 3 pieces', () => {
    const placementBoard: Board = [
      'X', null, 'X',
      null, 'O', null,
      null, null, null,
    ];
    expect(countPieces('X', placementBoard)).toBe(2);
    const placeMoves = getAllLegalMoves('X', placementBoard);
    expect(placeMoves.every((m) => m.type === 'place')).toBe(true);
    expect(placeMoves).toHaveLength(6);

    const slidingBoard: Board = [
      'X', null, 'X',
      null, 'O', null,
      'X', null, null,
    ];
    expect(countPieces('X', slidingBoard)).toBe(3);
    const slideMoves = getAllLegalMoves('X', slidingBoard);
    expect(slideMoves.every((m) => m.type === 'slide')).toBe(true);
  });

  it('detects horizontal, vertical, and diagonal wins', () => {
    expect(
      checkWinner('X', ['X', 'X', 'X', null, 'O', null, 'O', null, null]),
    ).toEqual([0, 1, 2]);
    expect(
      checkWinner('O', ['X', 'O', null, 'X', 'O', null, null, 'O', 'X']),
    ).toEqual([1, 4, 7]);
    expect(
      checkWinner('X', ['X', 'O', null, null, 'X', 'O', null, null, 'X']),
    ).toEqual([0, 4, 8]);
    expect(
      checkWinner('X', ['X', 'O', 'X', null, 'O', null, null, null, null]),
    ).toBeNull();
  });

  it('detects undo and same-piece slide moves', () => {
    const prev = { type: 'slide' as const, from: 8, to: 5 };
    const undo = { type: 'slide' as const, from: 5, to: 8 };
    const samePieceOther = { type: 'slide' as const, from: 5, to: 2 };
    const otherPiece = { type: 'slide' as const, from: 0, to: 1 };

    expect(isUndoMove(undo, prev)).toBe(true);
    expect(isUndoMove(samePieceOther, prev)).toBe(false);
    expect(isSamePieceMove(samePieceOther, prev)).toBe(true);
    expect(isSamePieceMove(otherPiece, prev)).toBe(false);
  });
});
