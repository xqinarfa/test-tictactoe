import { useEffect, useRef, useState } from 'react';
import {
  NICKNAME_MAX_LENGTH,
  NICKNAME_MIN_LENGTH,
  validateNickname,
} from '../network/firebaseClient';
import type { OnlineStatusTone, Player } from '../types/game';

interface OnlinePanelProps {
  nickname: string;
  onNicknameChange: (value: string) => void;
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
  nickname,
  onNicknameChange,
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
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const nicknameInputRef = useRef<HTMLInputElement | null>(null);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const ensureValidNickname = (): boolean => {
    if (!validateNickname(nickname)) {
      setNicknameError(
        `Isi nickname dulu (${NICKNAME_MIN_LENGTH}–${NICKNAME_MAX_LENGTH} karakter).`,
      );
      nicknameInputRef.current?.focus();
      return false;
    }
    setNicknameError(null);
    return true;
  };

  const handleCreate = () => {
    if (!ensureValidNickname()) return;
    onCreateRoom();
  };

  const handleJoin = () => {
    if (!ensureValidNickname()) return;
    onJoinRoom(inputCode);
  };

  const handleCopy = () => {
    onCopyCode();
    setCopied(true);
    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = setTimeout(() => setCopied(false), 1600);
  };

  const trimmedLength = nickname.trim().length;

  return (
    <section
      className="panel-enter bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3"
      aria-label="Panel Multiplayer Online Firebase"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Online Room (Firebase)
        </span>
        <span
          className={`shrink-0 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${TONE_CLASSES[statusTone]}`}
        >
          {statusLabel}
        </span>
      </div>

      {!roomCode ? (
        <div className="space-y-2.5">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label
                htmlFor="online-nickname-input"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Nickname Kamu <span className="text-rose-500">*</span>
              </label>
              <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                {trimmedLength}/{NICKNAME_MAX_LENGTH}
              </span>
            </div>
            <input
              ref={nicknameInputRef}
              id="online-nickname-input"
              type="text"
              maxLength={NICKNAME_MAX_LENGTH}
              autoComplete="nickname"
              value={nickname}
              onChange={(e) => {
                onNicknameChange(e.target.value);
                if (nicknameError && validateNickname(e.target.value)) {
                  setNicknameError(null);
                }
              }}
              placeholder="Cth: Budi"
              aria-invalid={Boolean(nicknameError)}
              aria-describedby={nicknameError ? 'online-nickname-error' : undefined}
              className={`w-full min-h-[44px] px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 ${
                nicknameError
                  ? 'border-rose-400 dark:border-rose-500 focus-visible:ring-rose-500'
                  : 'border-slate-300 dark:border-slate-700 focus-visible:ring-slate-900 dark:focus-visible:ring-indigo-400'
              }`}
            />
            {nicknameError && (
              <p
                id="online-nickname-error"
                className="text-[11px] font-semibold text-rose-600 dark:text-rose-400"
              >
                {nicknameError}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleCreate}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white text-sm font-semibold shadow-sm"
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
              className="flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm font-mono uppercase tracking-widest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 dark:focus-visible:ring-indigo-400"
            />
            <button
              type="button"
              onClick={handleJoin}
              className="shrink-0 min-h-[44px] py-2 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-white text-sm font-semibold"
            >
              Gabung (O)
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-[11px] text-slate-400 font-semibold uppercase">
                Kode Room
              </p>
              <p className="text-lg font-extrabold font-mono tracking-widest text-slate-900 dark:text-slate-100">
                {roomCode}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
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
                onClick={handleCopy}
                className="hover-surface text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              >
                <span className="swap-content">{copied ? 'Tersalin' : 'Salin'}</span>
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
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
              className="shrink-0 text-xs font-semibold text-rose-600 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300 underline"
            >
              Keluar Room
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
