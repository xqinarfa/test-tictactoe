import { useState } from 'react';
import type { OnlineStatusTone, Player } from '../types/game';

interface OnlinePanelProps {
  roomCode: string | null;
  role: Player | null;
  opponentConnected: boolean;
  statusLabel: string;
  statusTone: OnlineStatusTone;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onCopyCode: () => void;
}

const TONE_CLASSES: Record<OnlineStatusTone, string> = {
  neutral: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300',
  amber: 'bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300',
  emerald:
    'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300',
  rose: 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300',
};

export function OnlinePanel({
  roomCode,
  role,
  opponentConnected,
  statusLabel,
  statusTone,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onCopyCode,
}: OnlinePanelProps) {
  const [inputCode, setInputCode] = useState('');

  const handleJoin = () => {
    onJoinRoom(inputCode);
  };

  return (
    <section
      className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3"
      aria-label="Panel Multiplayer Online Firebase"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Online Room (Firebase)
        </span>
        <span
          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${TONE_CLASSES[statusTone]}`}
        >
          {statusLabel}
        </span>
      </div>

      {!roomCode ? (
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onCreateRoom}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 active:scale-[0.99] text-white text-sm font-semibold transition-all shadow-sm"
          >
            + Buat Room (Jadi X)
          </button>
          <div className="flex gap-2">
            <label htmlFor="online-code-input" className="sr-only">
              Kode Room 4 Huruf
            </label>
            <input
              id="online-code-input"
              type="text"
              maxLength={4}
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleJoin();
              }}
              placeholder="Kode 4 Huruf (cth: ABCD)"
              className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm font-mono uppercase tracking-widest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 dark:focus-visible:ring-indigo-400"
            />
            <button
              type="button"
              onClick={handleJoin}
              className="min-h-[44px] py-2 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 active:scale-95 text-white text-sm font-semibold transition-all"
            >
              Gabung (O)
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5">
            <div>
              <p className="text-[11px] text-slate-400 font-semibold uppercase">
                Kode Room
              </p>
              <p className="text-lg font-extrabold font-mono tracking-widest text-slate-900 dark:text-slate-100">
                {roomCode}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={
                  role === 'X'
                    ? 'text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300'
                    : 'text-xs font-bold px-2.5 py-1 rounded-lg bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300'
                }
              >
                Kamu: {role}
              </span>
              <button
                type="button"
                onClick={onCopyCode}
                className="text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-all"
              >
                Salin
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <span
              className={
                opponentConnected
                  ? 'text-xs font-semibold text-emerald-600 dark:text-emerald-400'
                  : 'text-xs font-semibold text-amber-600 dark:text-amber-400'
              }
            >
              {opponentConnected
                ? 'Lawan terhubung, siap bermain!'
                : 'Menunggu lawan bergabung ke room...'}
            </span>
            <button
              type="button"
              onClick={onLeaveRoom}
              className="text-xs font-semibold text-rose-600 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300 underline"
            >
              Keluar Room
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
