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
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaderboard-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal-card w-full max-w-sm rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2
              id="leaderboard-modal-title"
              className="text-lg font-extrabold tracking-[-0.02em]"
              style={{ color: 'var(--ink)' }}
            >
              Progres & Peringkat
            </h2>
            <p className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
              Khusus Duel Online Firebase
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="btn-ghost-hover inline-flex items-center justify-center w-9 h-9 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--x)]"
            style={{
              backgroundColor: 'var(--surface-sunk)',
              color: 'var(--ink-muted)',
            }}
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
          className="desk-tray relative p-1 rounded-2xl"
          role="tablist"
          aria-label="Tab Statistik"
        >
          <div className="relative grid grid-cols-2">
            <span
              aria-hidden="true"
              className="seg-pill pointer-events-none absolute inset-y-0 left-0 w-1/2 rounded-xl"
              style={{
                transform: `translateX(${activeTab === 'progress' ? 0 : 100}%)`,
              }}
            />
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'progress'}
              onClick={() => setActiveTab('progress')}
              className="relative z-10 min-h-[40px] py-1.5 px-2 rounded-xl text-xs font-bold"
              style={{
                color: activeTab === 'progress' ? 'var(--ink)' : 'var(--ink-muted)',
              }}
            >
              Progres Kamu
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'leaderboard'}
              onClick={() => setActiveTab('leaderboard')}
              className="relative z-10 min-h-[40px] py-1.5 px-2 rounded-xl text-xs font-bold"
              style={{
                color:
                  activeTab === 'leaderboard' ? 'var(--ink)' : 'var(--ink-muted)',
              }}
            >
              Top 10 Global
            </button>
          </div>
        </div>

        {activeTab === 'progress' ? (
          <div className="space-y-3">
            <div
              className="rounded-2xl p-4 flex items-center justify-between gap-2"
              style={{ backgroundColor: 'var(--surface-sunk)' }}
            >
              <div className="min-w-0">
                <p
                  className="text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Total Poin
                </p>
                <p
                  className="truncate text-sm font-extrabold mt-0.5"
                  style={{ color: 'var(--ink)' }}
                >
                  {nickname.trim() || 'Belum isi nickname'}
                </p>
              </div>
              <span
                className="font-mono-data shrink-0 text-3xl font-bold"
                style={{ color: 'var(--x)' }}
              >
                {playerStats.points}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div
                className="rounded-2xl p-3"
                style={{ border: '1.5px solid var(--line-subtle)' }}
              >
                <p
                  className="text-[11px] font-bold"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Menang
                </p>
                <p
                  className="font-mono-data text-2xl font-bold mt-0.5"
                  style={{ color: 'var(--valid)' }}
                >
                  {playerStats.wins}
                </p>
              </div>
              <div
                className="rounded-2xl p-3"
                style={{ border: '1.5px solid var(--line-subtle)' }}
              >
                <p
                  className="text-[11px] font-bold"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Kalah
                </p>
                <p
                  className="font-mono-data text-2xl font-bold mt-0.5"
                  style={{ color: 'var(--o)' }}
                >
                  {playerStats.losses}
                </p>
              </div>
              <div
                className="rounded-2xl p-3"
                style={{ border: '1.5px solid var(--line-subtle)' }}
              >
                <p
                  className="text-[11px] font-bold"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Win Streak
                </p>
                <p
                  className="font-mono-data text-2xl font-bold mt-0.5"
                  style={{ color: 'var(--amber)' }}
                >
                  {playerStats.currentStreak}
                </p>
              </div>
              <div
                className="rounded-2xl p-3"
                style={{ border: '1.5px solid var(--line-subtle)' }}
              >
                <p
                  className="text-[11px] font-bold"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Terbaik ({winRate}% WR)
                </p>
                <p
                  className="font-mono-data text-2xl font-bold mt-0.5"
                  style={{ color: 'var(--ink)' }}
                >
                  {playerStats.bestStreak}
                </p>
              </div>
            </div>

            <div
              className="rounded-xl px-3.5 py-2.5 text-[11px] font-medium space-y-1"
              style={{
                backgroundColor: 'var(--x-soft)',
                color: 'var(--ink)',
              }}
            >
              <p className="font-bold">Aturan Poin Duel Online:</p>
              <p className="font-mono-data">
                Game pertama: +25 / -25
              </p>
              <p className="font-mono-data">
                Rematch sama: +10 / -10
              </p>
              <p className="font-mono-data">
                Balas dendam: +25 / -25
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span
                className="text-[11px] font-semibold"
                style={{ color: 'var(--ink-muted)' }}
              >
                Urutan poin tertinggi
              </span>
              <button
                type="button"
                onClick={onRefresh}
                disabled={isLoading}
                className="text-[11px] font-bold hover:underline disabled:opacity-50"
                style={{ color: 'var(--x)' }}
              >
                {isLoading ? 'Memuat...' : 'Segarkan'}
              </button>
            </div>

            {error ? (
              <div
                className="rounded-xl p-3 text-xs font-semibold text-center"
                style={{ backgroundColor: 'var(--o-soft)', color: 'var(--o)' }}
              >
                {error}
              </div>
            ) : isLoading && leaderboard.length === 0 ? (
              <div
                className="py-8 text-center text-xs font-medium"
                style={{ color: 'var(--ink-muted)' }}
              >
                Memuat papan peringkat...
              </div>
            ) : leaderboard.length === 0 ? (
              <div
                className="rounded-2xl p-5 text-center space-y-1"
                style={{ backgroundColor: 'var(--surface-sunk)' }}
              >
                <p
                  className="text-xs font-bold"
                  style={{ color: 'var(--ink)' }}
                >
                  Belum ada data peringkat
                </p>
                <p
                  className="text-[11px]"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Selesaikan duel Online pertama untuk muncul di sini.
                </p>
              </div>
            ) : (
              <ul className="max-h-72 overflow-y-auto space-y-1.5 pr-0.5">
                {leaderboard.map((entry, idx) => {
                  const isMe = entry.playerId === playerId;
                  const rankBg =
                    idx === 0
                      ? 'var(--amber-soft)'
                      : 'var(--surface-sunk)';
                  const rankColor =
                    idx === 0 ? 'var(--amber-ink)' : 'var(--ink-muted)';

                  return (
                    <li
                      key={entry.playerId}
                      className="flex items-center justify-between gap-2 rounded-xl px-3 py-2"
                      style={{
                        backgroundColor: isMe
                          ? 'var(--x-soft)'
                          : 'var(--surface-cell)',
                        border: isMe
                          ? '1.5px solid var(--x)'
                          : '1.5px solid transparent',
                      }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="font-mono-data shrink-0 w-6 h-6 rounded-lg text-[11px] font-bold inline-flex items-center justify-center"
                          style={{ backgroundColor: rankBg, color: rankColor }}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p
                            className="truncate text-xs font-bold"
                            style={{ color: 'var(--ink)' }}
                          >
                            {entry.nickname}
                            {isMe && (
                              <span
                                className="ml-1 text-[10px] font-bold"
                                style={{ color: 'var(--x)' }}
                              >
                                (Kamu)
                              </span>
                            )}
                          </p>
                          <p
                            className="font-mono-data text-[10px]"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            {entry.wins}M · {entry.losses}K · Streak {entry.bestStreak}
                          </p>
                        </div>
                      </div>
                      <span
                        className="font-mono-data shrink-0 text-sm font-bold"
                        style={{ color: 'var(--x)' }}
                      >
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
