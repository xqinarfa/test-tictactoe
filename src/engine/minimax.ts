import type {
  AiDecision,
  AiMoveContext,
  Board,
  EvalResult,
  Move,
  Player,
} from '../types/game';
import {
  WIN_LINES,
  applyMove,
  checkWinner,
  countPieces,
  getAllLegalMoves,
  getMoveSignature,
  getPositionKey,
  isSamePieceMove,
  isUndoMove,
} from './rules';
import { TranspositionTable, type TTFlag } from './transposition';
import { computeZobristHash } from './zobrist';

export const MATE_SCORE = 1000;
const MATE_THRESHOLD = 900;
const PLY_PENALTY = 10;

function toTTScore(score: number, ply: number): number {
  if (score >= MATE_THRESHOLD) return score + ply * PLY_PENALTY;
  if (score <= -MATE_THRESHOLD) return score - ply * PLY_PENALTY;
  return score;
}

function fromTTScore(score: number, ply: number): number {
  if (score >= MATE_THRESHOLD) return score - ply * PLY_PENALTY;
  if (score <= -MATE_THRESHOLD) return score + ply * PLY_PENALTY;
  return score;
}

function movesEqual(a: Move, b: Move | null): boolean {
  if (!b) return false;
  return a.type === b.type && a.from === b.from && a.to === b.to;
}

/**
 * Fungsi Evaluasi Heuristik Papan (sudut pandang O positif, X negatif).
 */
export function evaluateBoardHeuristic(board: Board): number {
  if (checkWinner('O', board)) return MATE_SCORE;
  if (checkWinner('X', board)) return -MATE_SCORE;

  let score = 0;

  // Nilai kontrol garis potensial (2 bidak + 1 kosong)
  for (const line of WIN_LINES) {
    let oCount = 0;
    let xCount = 0;
    for (const idx of line) {
      if (board[idx] === 'O') oCount++;
      else if (board[idx] === 'X') xCount++;
    }
    if (oCount === 2 && xCount === 0) score += 22;
    else if (xCount === 2 && oCount === 0) score -= 24;
    else if (oCount === 1 && xCount === 0) score += 4;
    else if (xCount === 1 && oCount === 0) score -= 4;
  }

  // Kontrol pusat sangat penting di Sliding Tic-Tac-Toe
  if (board[4] === 'O') score += 16;
  else if (board[4] === 'X') score -= 16;

  // Kontrol sudut
  const corners = [0, 2, 6, 8];
  for (const c of corners) {
    if (board[c] === 'O') score += 5;
    else if (board[c] === 'X') score -= 5;
  }

  // Mobilitas (jumlah langkah legal tersedia)
  const oMoves = getAllLegalMoves('O', board).length;
  const xMoves = getAllLegalMoves('X', board).length;
  score += (oMoves - xMoves) * 2.5;

  return score;
}

function orderMoves(moves: Move[], ttBestMove: Move | null): Move[] {
  if (!ttBestMove && moves.length <= 1) return moves;

  return [...moves].sort((a, b) => {
    if (movesEqual(a, ttBestMove)) return -1;
    if (movesEqual(b, ttBestMove)) return 1;
    // Prefer center square (4) and corners (0, 2, 6, 8) for better alpha-beta pruning
    const scorePos = (idx: number) =>
      idx === 4 ? 2 : idx === 0 || idx === 2 || idx === 6 || idx === 8 ? 1 : 0;
    return scorePos(b.to) - scorePos(a.to);
  });
}

/**
 * Algoritma Minimax dengan Alpha-Beta Pruning & Transposition Table (Zobrist Hashing).
 * isMaximizing = true untuk O (AI), false untuk X (Pemain).
 */
export function minimax(
  board: Board,
  depth: number,
  alpha: number,
  beta: number,
  isMaximizing: boolean,
  pathSet: Set<string>,
  tt: TranspositionTable,
  ply = 0,
): number {
  if (checkWinner('O', board)) return MATE_SCORE - ply * PLY_PENALTY;
  if (checkWinner('X', board)) return -MATE_SCORE + ply * PLY_PENALTY;
  if (depth === 0) return evaluateBoardHeuristic(board);

  const turn: Player = isMaximizing ? 'O' : 'X';
  const posKey = getPositionKey(board, turn);

  // Deteksi siklus dalam cabang pencarian (berikan contempt kecil agar AI menghindari remis/loop)
  if (pathSet.has(posKey)) {
    return -15;
  }

  const origAlpha = alpha;
  const origBeta = beta;
  const hash = computeZobristHash(board, turn);
  const ttEntry = tt.get(hash);

  if (ttEntry && ttEntry.depth >= depth) {
    const ttScore = fromTTScore(ttEntry.score, ply);
    if (ttEntry.flag === 'EXACT') {
      return ttScore;
    }
    if (ttEntry.flag === 'LOWERBOUND' && ttScore > alpha) {
      alpha = ttScore;
    } else if (ttEntry.flag === 'UPPERBOUND' && ttScore < beta) {
      beta = ttScore;
    }
    if (alpha >= beta) {
      return ttScore;
    }
  }

  const rawMoves = getAllLegalMoves(turn, board);
  if (rawMoves.length === 0) {
    return isMaximizing ? -500 : 500;
  }

  const moves = orderMoves(rawMoves, ttEntry?.bestMove ?? null);
  pathSet.add(posKey);

  let bestMove: Move | null = null;
  let bestScore: number;

  if (isMaximizing) {
    bestScore = -Infinity;
    for (const move of moves) {
      const nextBoard = applyMove(board, move, 'O');
      const evalScore = minimax(
        nextBoard,
        depth - 1,
        alpha,
        beta,
        false,
        pathSet,
        tt,
        ply + 1,
      );
      if (evalScore > bestScore) {
        bestScore = evalScore;
        bestMove = move;
      }
      if (evalScore > alpha) alpha = evalScore;
      if (beta <= alpha) break;
    }
  } else {
    bestScore = Infinity;
    for (const move of moves) {
      const nextBoard = applyMove(board, move, 'X');
      const evalScore = minimax(
        nextBoard,
        depth - 1,
        alpha,
        beta,
        true,
        pathSet,
        tt,
        ply + 1,
      );
      if (evalScore < bestScore) {
        bestScore = evalScore;
        bestMove = move;
      }
      if (evalScore < beta) beta = evalScore;
      if (beta <= alpha) break;
    }
  }

  pathSet.delete(posKey);

  let flag: TTFlag = 'EXACT';
  if (bestScore <= origAlpha) {
    flag = 'UPPERBOUND';
  } else if (bestScore >= origBeta) {
    flag = 'LOWERBOUND';
  }

  tt.set({
    hash,
    depth,
    score: toTTScore(bestScore, ply),
    flag,
    bestMove,
  });

  return bestScore;
}

/**
 * Menghitung keputusan langkah terbaik AI sesuai tingkat kesulitan (Santai, Menengah, GM Mode).
 */
export function computeAiDecision(
  context: AiMoveContext,
  tt: TranspositionTable,
): AiDecision {
  const {
    board,
    difficulty,
    positionCounts: positionCountsEntries,
    lastGmMove,
    gmMoveHistory,
    playerJustUndid,
  } = context;

  const moves = getAllLegalMoves('O', board);
  if (moves.length === 0) {
    return {
      move: null,
      isBreakingLoop: false,
      toastMessage: 'AI tidak memiliki langkah legal!',
      moveSig: null,
    };
  }

  // 1. Mode Santai (Easy)
  if (difficulty === 'easy') {
    if (Math.random() < 0.4) {
      for (const move of moves) {
        const sim = applyMove(board, move, 'O');
        if (checkWinner('O', sim)) {
          return {
            move,
            isBreakingLoop: false,
            toastMessage: null,
            moveSig: getMoveSignature(move),
          };
        }
      }
    }
    const randomMove = moves[Math.floor(Math.random() * moves.length)];
    return {
      move: randomMove,
      isBreakingLoop: false,
      toastMessage: null,
      moveSig: getMoveSignature(randomMove),
    };
  }

  // 2. Mode Menengah (Medium)
  if (difficulty === 'medium') {
    for (const move of moves) {
      const sim = applyMove(board, move, 'O');
      if (checkWinner('O', sim)) {
        return {
          move,
          isBreakingLoop: false,
          toastMessage: null,
          moveSig: getMoveSignature(move),
        };
      }
    }

    let bestScore = -Infinity;
    let bestMoves: Move[] = [];
    for (const move of moves) {
      const sim = applyMove(board, move, 'O');
      const score =
        minimax(sim, 2, -Infinity, Infinity, false, new Set(), tt, 1) +
        Math.random() * 12;
      if (score > bestScore) {
        bestScore = score;
        bestMoves = [move];
      } else if (Math.abs(score - bestScore) < 1) {
        bestMoves.push(move);
      }
    }
    const chosen = bestMoves[Math.floor(Math.random() * bestMoves.length)];
    return {
      move: chosen,
      isBreakingLoop: false,
      toastMessage: null,
      moveSig: getMoveSignature(chosen),
    };
  }

  // 3. GM Mode (Hikaru / Gukesh): Deep Minimax + Transposition Table + Hard Anti-Undo + Risk-Taking
  for (const move of moves) {
    const sim = applyMove(board, move, 'O');
    if (checkWinner('O', sim)) {
      return {
        move,
        isBreakingLoop: false,
        toastMessage: null,
        moveSig: getMoveSignature(move),
      };
    }
  }

  const positionCounts = new Map<string, number>(positionCountsEntries);
  const searchDepth = countPieces('O', board) < 3 ? 6 : 8;
  const rootPosKey = getPositionKey(board, 'O');

  interface EvaluatedMove {
    move: Move;
    moveSig: string;
    rawScore: number;
    adjustedScore: number;
    repeatCount: number;
    isUndoMove: boolean;
    samePieceAsLast: boolean;
    isRecentGmMove: boolean;
    givesInstantLoss: boolean;
  }

  const evaluatedMoves: EvaluatedMove[] = [];

  for (const move of moves) {
    const sim = applyMove(board, move, 'O');
    const nextKey = getPositionKey(sim, 'X');
    const repeatCount = positionCounts.get(nextKey) || 0;

    const pathSet = new Set<string>([rootPosKey]);
    const rawScore = minimax(
      sim,
      searchDepth,
      -Infinity,
      Infinity,
      false,
      pathSet,
      tt,
      1,
    );

    const undoMove = isUndoMove(move, lastGmMove);
    const samePieceAsLast = isSamePieceMove(move, lastGmMove);
    const moveSig = getMoveSignature(move);
    const isRecentGmMove = gmMoveHistory.includes(moveSig);

    const opponentMoves = getAllLegalMoves('X', sim);
    const givesInstantLoss = opponentMoves.some((om) =>
      Boolean(checkWinner('X', applyMove(sim, om, 'X'))),
    );

    let adjustedScore = rawScore;
    if (undoMove) adjustedScore -= 900;
    if (isRecentGmMove) adjustedScore -= 250;
    if (samePieceAsLast) adjustedScore -= playerJustUndid ? 220 : 60;
    if (repeatCount === 1) adjustedScore -= 300;
    else if (repeatCount >= 2) adjustedScore -= 800;

    adjustedScore += Math.random() * 4;

    evaluatedMoves.push({
      move,
      moveSig,
      rawScore,
      adjustedScore,
      repeatCount,
      isUndoMove: undoMove,
      samePieceAsLast,
      isRecentGmMove,
      givesInstantLoss,
    });
  }

  const nonSuicidalMoves = evaluatedMoves.filter((e) => !e.givesInstantLoss);
  const pool = nonSuicidalMoves.length > 0 ? nonSuicidalMoves : evaluatedMoves;

  // HARD BAN UNDO: Selama masih ada langkah lain yang tidak langsung mati di 1 langkah, jangan pernah undo!
  const noUndoMoves = pool.filter((e) => !e.isUndoMove);

  let candidatePool = pool;
  if (noUndoMoves.length > 0) {
    const diffPieceFresh = noUndoMoves.filter(
      (e) => !e.samePieceAsLast && e.repeatCount === 0 && !e.isRecentGmMove,
    );
    const diffPieceAny = noUndoMoves.filter((e) => !e.samePieceAsLast);
    const freshNoUndo = noUndoMoves.filter(
      (e) => e.repeatCount === 0 && !e.isRecentGmMove,
    );

    if (diffPieceFresh.length > 0) {
      candidatePool = diffPieceFresh;
    } else if (playerJustUndid && diffPieceAny.length > 0) {
      candidatePool = diffPieceAny;
    } else if (freshNoUndo.length > 0) {
      candidatePool = freshNoUndo;
    } else {
      candidatePool = noUndoMoves;
    }
  }

  candidatePool.sort((a, b) => b.adjustedScore - a.adjustedScore);
  const chosenEntry = candidatePool[0];

  const bestRaw = [...pool].sort((a, b) => b.rawScore - a.rawScore)[0];
  let isBreakingLoop = false;
  let toastMessage: string | null = null;

  if (playerJustUndid && !chosenEntry.isUndoMove && !chosenEntry.samePieceAsLast) {
    isBreakingLoop = true;
    toastMessage =
      'GM membaca pola undo-mu! Menggeser bidak lain untuk memecah tempo.';
  } else if (bestRaw.isUndoMove || bestRaw.repeatCount > 0) {
    isBreakingLoop = true;
    toastMessage =
      'GM menolak mengulang! Berani ambil risiko & cari jalur baru.';
  }

  return {
    move: chosenEntry.move,
    isBreakingLoop,
    toastMessage,
    moveSig: chosenEntry.moveSig,
  };
}

/**
 * Menghitung evaluasi posisi papan dari sudut pandang X (positif = X unggul).
 */
export function computeEvaluation(
  board: Board,
  currentPlayer: Player,
  tt: TranspositionTable,
): EvalResult {
  if (checkWinner('X', board)) {
    return { winner: 'X', scoreForX: MATE_SCORE };
  }
  if (checkWinner('O', board)) {
    return { winner: 'O', scoreForX: -MATE_SCORE };
  }

  const isOMax = currentPlayer === 'O';
  const scoreForO = minimax(
    board,
    5,
    -Infinity,
    Infinity,
    isOMax,
    new Set(),
    tt,
    0,
  );

  return {
    winner: null,
    scoreForX: -scoreForO,
  };
}
