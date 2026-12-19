export type Player = 'X' | 'O';
export type CellValue = Player | null;
export type Board = CellValue[];

export type GameMode = 'ai' | 'pvp' | 'online';
export type AiDifficulty = 'easy' | 'medium' | 'gm';
export type OnlineStatusTone = 'neutral' | 'amber' | 'emerald' | 'rose';

export interface PlayerStats {
  points: number;
  wins: number;
  losses: number;
  currentStreak: number;
  bestStreak: number;
}

export interface LeaderboardEntry extends PlayerStats {
  playerId: string;
  nickname: string;
  updatedAt: number;
}

export interface OnlineRoundResult {
  roundId: number;
  winner: Player;
  delta: number;
  isRematch: boolean;
  isRevenge: boolean;
}

export interface OnlineRoomSnapshot {
  roomCode: string;
  opponentConnected: boolean;
  players: {
    X: boolean;
    O: boolean;
  };
  nicknames: {
    X: string;
    O: string;
  };
  board: Board;
  currentPlayer: Player;
  scores: { X: number; O: number };
  gameOver: boolean;
  winningLine: number[];
  lastPlacedOrMovedIndex: number | null;
  roundId: number;
  lastWinner: Player | null;
  lastResult: OnlineRoundResult | null;
}

export interface PlaceMove {
  type: 'place';
  from: null;
  to: number;
}

export interface SlideMove {
  type: 'slide';
  from: number;
  to: number;
}

export type Move = PlaceMove | SlideMove;

export interface AiMoveContext {
  board: Board;
  difficulty: AiDifficulty;
  positionCounts: [string, number][];
  lastGmMove: Move | null;
  gmMoveHistory: string[];
  playerJustUndid: boolean;
}

export interface AiDecision {
  move: Move | null;
  isBreakingLoop: boolean;
  toastMessage: string | null;
  moveSig: string | null;
}

export interface EvalResult {
  winner: Player | null;
  /** Score from X's perspective (positive = X advantage, negative = O advantage) */
  scoreForX: number;
}

export type WorkerRequest =
  | {
      id: number;
      type: 'COMPUTE_MOVE';
      payload: AiMoveContext;
    }
  | {
      id: number;
      type: 'EVALUATE';
      payload: {
        board: Board;
        currentPlayer: Player;
      };
    }
  | {
      id: number;
      type: 'RESET_TT';
    };

export type WorkerResponse =
  | {
      id: number;
      type: 'MOVE_RESULT';
      payload: AiDecision;
    }
  | {
      id: number;
      type: 'EVAL_RESULT';
      payload: EvalResult;
    }
  | {
      id: number;
      type: 'TT_RESET';
    }
  | {
      id: number;
      type: 'ERROR';
      error: string;
    };
