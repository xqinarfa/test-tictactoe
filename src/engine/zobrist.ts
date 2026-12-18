import type { Board, Player } from '../types/game';

/**
 * Deterministic 64-bit SplitMix64 PRNG for generating Zobrist keys.
 */
function createSplitMix64(seed: bigint): () => bigint {
  let state = seed;
  const MASK_64 = (1n << 64n) - 1n;
  return () => {
    state = (state + 0x9e3779b97f4a7c15n) & MASK_64;
    let z = state;
    z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & MASK_64;
    z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & MASK_64;
    return (z ^ (z >> 31n)) & MASK_64;
  };
}

const nextRand64 = createSplitMix64(0x1337c0de98765432n);

/** Zobrist keys: [cellIndex 0..8][piece 0='X', 1='O'] */
const PIECE_KEYS: readonly [bigint, bigint][] = Array.from({ length: 9 }, () => [
  nextRand64(),
  nextRand64(),
]);

/** Zobrist key XORed when it is O's turn */
const TURN_O_KEY: bigint = nextRand64();

/**
 * Computes a 64-bit Zobrist hash for a board state and active turn.
 */
export function computeZobristHash(board: Board, turn: Player): bigint {
  let hash = 0n;
  for (let i = 0; i < 9; i++) {
    const cell = board[i];
    if (cell === 'X') {
      hash ^= PIECE_KEYS[i][0];
    } else if (cell === 'O') {
      hash ^= PIECE_KEYS[i][1];
    }
  }
  if (turn === 'O') {
    hash ^= TURN_O_KEY;
  }
  return hash;
}
