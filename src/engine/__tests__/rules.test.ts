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
  it('allows only 1-step adjacent 8-direction slides (no 2-step moves)', () => {
    const board: Board = [
      'X', null, null,
      null, null, null,
      null, null, null,
    ];
    const slidesFromTopLeft = getValidSlidesForCell(0, board).sort((a, b) => a - b);
    // From top-left (0): only adjacent 1-step squares (1, 3, 4)
    expect(slidesFromTopLeft).toEqual([1, 3, 4]);

    const boardSquare7: Board = [
      null, null, null,
      null, null, null,
      'X', null, null,
    ];
    const slidesFromSquare7 = getValidSlidesForCell(6, boardSquare7).sort((a, b) => a - b);
    // Square 7 (index 6) can reach 4 (index 3), 5 (index 4), 8 (index 7), NOT 9 (index 8)
    expect(slidesFromSquare7).toEqual([3, 4, 7]);
    expect(slidesFromSquare7).not.toContain(8);
  });

  it('blocks sliding onto occupied adjacent squares', () => {
    const board: Board = [
      null, null, 'X',
      null, 'O', 'O',
      null, null, null,
    ];
    const slides = getValidSlidesForCell(2, board).sort((a, b) => a - b);
    // Index 4 and 5 are occupied by O, so only index 1 is open
    expect(slides).toEqual([1]);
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
