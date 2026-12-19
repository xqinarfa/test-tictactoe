import { useEffect, useState } from 'react';
import type { LeaderboardEntry, PlayerStats } from '../types/game';

interface LeaderboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerId: string;
  nickname: string;
  playerStats: PlayerStats;
  leaderboard: LeaderboardEntry[];
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
}

type ModalTab = 'progress' | 'leaderboard';

export function LeaderboardModal({
  isOpen,
  onClose,
  playerId,
  nickname,
  playerStats,
  leaderboard,
  isLoading,
  error,
  onRefresh,
}: LeaderboardModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>('progress');

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const totalMatches = playerStats.wins + playerStats.losses;
  const winRate =
    totalMatches > 0 ? Math.round((playerStats.wins / totalMatches) * 100) : 0;

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaderboard-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal-card w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2
              id="leaderboard-modal-title"
              className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Progres & Leaderboard
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Khusus Duel Online Firebase
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="hover-surface inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 dark:focus-visible:ring-indigo-400"
          >
            <svg
              className="w-4 h-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        {/* Segmented Tab */}
        <div
          className="relative bg-slate-200/75 dark:bg-slate-800/80 p-1 rounded-xl"
          role="tablist"
          aria-label="Tab Statistik"
        >
          <div className="relative grid grid-cols-2">
            <span
              aria-hidden="true"
              className="seg-pill pointer-events-none absolute inset-y-0 left-0 w-1/2 rounded-lg bg-white dark:bg-slate-700 shadow-sm"
              style={{
                transform: `translateX(${activeTab === 'progress' ? 0 : 100}%)`,
              }}
            />
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'progress'}
              onClick={() => setActiveTab('progress')}
              className={`relative z-10 min-h-[40px] py-1.5 px-2 rounded-lg text-xs font-semibold ${
                activeTab === 'progress'
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Progres Kamu
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'leaderboard'}
              onClick={() => setActiveTab('leaderboard')}
              className={`relative z-10 min-h-[40px] py-1.5 px-2 rounded-lg text-xs font-semibold ${
                activeTab === 'leaderboard'
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Top 10 Global
            </button>
          </div>
        </div>

        {activeTab === 'progress' ? (
          <div className="space-y-3">
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-4 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Poin Saat Ini
                </p>
                <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                  {nickname.trim() || 'Belum isi nickname'}
                </p>
              </div>
              <span className="shrink-0 text-3xl font-extrabold tabular-nums text-indigo-600 dark:text-indigo-400">
                {playerStats.points}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3">
                <p className="text-[11px] font-semibold uppercase text-slate-400">
                  Menang
                </p>
                <p className="text-xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                  {playerStats.wins}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3">
                <p className="text-[11px] font-semibold uppercase text-slate-400">
                  Kalah
                </p>
                <p className="text-xl font-extrabold tabular-nums text-rose-500 dark:text-rose-400 mt-0.5">
                  {playerStats.losses}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3">
                <p className="text-[11px] font-semibold uppercase text-slate-400">
                  Win Streak
                </p>
                <p className="text-xl font-extrabold tabular-nums text-amber-500 dark:text-amber-400 mt-0.5">
                  {playerStats.currentStreak}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3">
                <p className="text-[11px] font-semibold uppercase text-slate-400">
                  Streak Terbaik
                </p>
                <p className="text-xl font-extrabold tabular-nums text-slate-800 dark:text-slate-100 mt-0.5">
                  {playerStats.bestStreak}
                  <span className="ml-1.5 text-[11px] font-semibold text-slate-400">
                    ({winRate}% WR)
                  </span>
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/60 px-3 py-2 text-[11px] text-indigo-800 dark:text-indigo-200 space-y-0.5">
              <p className="font-bold">Aturan Poin Duel Online:</p>
              <p>• Game pertama: menang +25, kalah -25</p>
              <p>• Rematch (pemenang sama): menang +10, kalah -10</p>
              <p>• Balas dendam (revenge): menang +25, kalah -25</p>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Peringkat berdasarkan poin tertinggi
              </span>
              <button
                type="button"
                onClick={onRefresh}
                disabled={isLoading}
                className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50"
              >
                {isLoading ? 'Memuat...' : 'Segarkan'}
              </button>
            </div>

            {error ? (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 p-3 text-xs text-rose-700 dark:text-rose-300 text-center">
                {error}
              </div>
            ) : isLoading && leaderboard.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                Memuat papan peringkat...
              </div>
            ) : leaderboard.length === 0 ? (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-5 text-center space-y-1">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Belum ada data peringkat
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Selesaikan duel Online pertama untuk muncul di sini!
                </p>
              </div>
            ) : (
              <ul className="max-h-72 overflow-y-auto space-y-1.5 pr-0.5">
                {leaderboard.map((entry, idx) => {
                  const isMe = entry.playerId === playerId;
                  const rankBadge =
                    idx === 0
                      ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300'
                      : idx === 1
                        ? 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                        : idx === 2
                          ? 'bg-orange-100 dark:bg-orange-950/70 text-orange-700 dark:text-orange-300'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400';

                  return (
                    <li
                      key={entry.playerId}
                      className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 border ${
                        isMe
                          ? 'bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700'
                          : 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200/80 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`shrink-0 w-6 h-6 rounded-lg text-[11px] font-extrabold tabular-nums inline-flex items-center justify-center ${rankBadge}`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                            {entry.nickname}
                            {isMe && (
                              <span className="ml-1 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                                (Kamu)
                              </span>
                            )}
                          </p>
                          <p className="text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
                            {entry.wins}M • {entry.losses}K • Streak {entry.bestStreak}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-sm font-extrabold tabular-nums text-indigo-600 dark:text-indigo-400">
                        {entry.points}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
