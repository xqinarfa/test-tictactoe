import type { Board, Move, Player } from '../types/game';

/** Daftar kombinasi 3 indeks garis kemenangan pada papan 3x3 */
export const WIN_LINES: readonly [number, number, number][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8], // Horizontal
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8], // Vertikal
  [0, 4, 8],
  [2, 4, 6], // Diagonal
];

/** 8 arah gerak lurus & diagonal (seperti Ratu di catur) */
export const DIRECTIONS: readonly [number, number][] = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

export const MAX_PIECES_PER_PLAYER = 3;

/**
 * Memeriksa apakah pemain tertentu berhasil membentuk garis kemenangan (3 sejajar).
 * Mengembalikan tuple 3 indeks garis pemenang jika menang, atau null jika belum.
 */
export function checkWinner(player: Player, board: Board): [number, number, number] | null {
  for (const line of WIN_LINES) {
    if (
      board[line[0]] === player &&
      board[line[1]] === player &&
      board[line[2]] === player
    ) {
      return line;
    }
  }
  return null;
}

/**
 * Membuat kunci unik untuk merepresentasikan kondisi papan dan giliran aktif
 * (digunakan untuk pelacakan Anti-Repetition & deteksi siklus pada Minimax).
 */
export function getPositionKey(board: Board, turn: Player): string {
  let key = '';
  for (let i = 0; i < 9; i++) {
    key += board[i] ?? '_';
  }
  return `${key}:${turn}`;
}

/**
 * Menghitung jumlah bidak milik pemain tertentu di papan.
 */
export function countPieces(player: Player, board: Board): number {
  let count = 0;
  for (let i = 0; i < 9; i++) {
    if (board[i] === player) count++;
  }
  return count;
}

/**
 * Mengambil daftar tujuan geser valid untuk bidak di indeks tertentu.
 * Bidak bebas bergerak 8 arah (1 atau 2 kotak) selama jalurnya kosong
 * dan tidak melompati bidak lain yang sudah terisi.
 */
export function getValidSlidesForCell(fromIndex: number, board: Board): number[] {
  const validTargets: number[] = [];
  const startRow = Math.floor(fromIndex / 3);
  const startCol = fromIndex % 3;

  for (const [dr, dc] of DIRECTIONS) {
    let r = startRow + dr;
    let c = startCol + dc;

    while (r >= 0 && r < 3 && c >= 0 && c < 3) {
      const targetIdx = r * 3 + c;
      if (board[targetIdx] !== null) {
        // Jalur terhalang bidak lain, berhenti agar tidak melompati
        break;
      }
      validTargets.push(targetIdx);
      r += dr;
      c += dc;
    }
  }
  return validTargets;
}

/**
 * Mengambil semua langkah legal (penempatan atau geser) untuk pemain tertentu.
 */
export function getAllLegalMoves(player: Player, board: Board): Move[] {
  const moves: Move[] = [];
  const pieceCount = countPieces(player, board);

  if (pieceCount < MAX_PIECES_PER_PLAYER) {
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        moves.push({ type: 'place', from: null, to: i });
      }
    }
  } else {
    for (let i = 0; i < 9; i++) {
      if (board[i] === player) {
        const targets = getValidSlidesForCell(i, board);
        for (const target of targets) {
          moves.push({ type: 'slide', from: i, to: target });
        }
      }
    }
  }
  return moves;
}

/**
 * Menghasilkan salinan papan baru setelah langkah diterapkan (immutably).
 */
export function applyMove(board: Board, move: Move, player: Player): Board {
  const next = [...board];
  if (move.type === 'place') {
    next[move.to] = player;
  } else {
    next[move.from] = null;
    next[move.to] = player;
  }
  return next;
}

export function getMoveSignature(move: Move): string {
  return `${move.from}->${move.to}`;
}

export function isUndoMove(move: Move, lastMove: Move | null): boolean {
  return Boolean(
    lastMove &&
      move.type === 'slide' &&
      lastMove.type === 'slide' &&
      move.from === lastMove.to &&
      move.to === lastMove.from,
  );
}

export function isSamePieceMove(move: Move, lastMove: Move | null): boolean {
  return Boolean(
    lastMove &&
      move.type === 'slide' &&
      lastMove.type === 'slide' &&
      move.from === lastMove.to,
  );
}
