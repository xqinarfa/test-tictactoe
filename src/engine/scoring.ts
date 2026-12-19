import type { OnlineRoundResult, Player, PlayerStats } from '../types/game';

export const FIRST_MATCH_POINTS = 25;
export const REMATCH_DEFEND_POINTS = 10;
export const REVENGE_WIN_POINTS = 25;

/**
 * Menghitung perolehan poin duel Online:
 * - Game pertama (lastWinner === null): +25 / -25
 * - Rematch dengan pemenang sama: +10 / -10 (anti-farming)
 * - Rematch dengan pemenang berbalik (revenge): +25 / -25
 */
export function calculateOnlinePointsDelta(
  lastWinner: Player | null,
  winner: Player,
): { delta: number; isRematch: boolean; isRevenge: boolean } {
  if (lastWinner === null) {
    return {
      delta: FIRST_MATCH_POINTS,
      isRematch: false,
      isRevenge: false,
    };
  }

  if (lastWinner === winner) {
    return {
      delta: REMATCH_DEFEND_POINTS,
      isRematch: true,
      isRevenge: false,
    };
  }

  return {
    delta: REVENGE_WIN_POINTS,
    isRematch: true,
    isRevenge: true,
  };
}

export function createEmptyPlayerStats(): PlayerStats {
  return {
    points: 0,
    wins: 0,
    losses: 0,
    currentStreak: 0,
    bestStreak: 0,
  };
}

export function applyMatchResultToStats(
  current: PlayerStats | null | undefined,
  won: boolean,
  delta: number,
): PlayerStats {
  const base = current ?? createEmptyPlayerStats();
  const signedDelta = won ? Math.abs(delta) : -Math.abs(delta);
  const nextStreak = won ? base.currentStreak + 1 : 0;

  return {
    points: Math.max(0, base.points + signedDelta),
    wins: base.wins + (won ? 1 : 0),
    losses: base.losses + (won ? 0 : 1),
    currentStreak: nextStreak,
    bestStreak: Math.max(base.bestStreak, nextStreak),
  };
}

export function formatOnlineResultToast(
  result: OnlineRoundResult,
  myRole: Player,
): string {
  const won = result.winner === myRole;
  if (won) {
    if (result.isRevenge) {
      return `🔥 Balas dendam berhasil! +${result.delta} poin`;
    }
    if (result.isRematch) {
      return `✨ Menang rematch! +${result.delta} poin`;
    }
    return `🏆 Menang! +${result.delta} poin`;
  }

  if (result.isRevenge) {
    return `😵 Kena balas dendam! -${result.delta} poin`;
  }
  if (result.isRematch) {
    return `Kalah rematch: -${result.delta} poin`;
  }
  return `Kalah: -${result.delta} poin`;
}
