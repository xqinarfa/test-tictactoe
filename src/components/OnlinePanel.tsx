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

const TONE_STYLES: Record<OnlineStatusTone, { bg: string; color: string }> = {
  neutral: { bg: 'var(--surface-sunk)', color: 'var(--ink-muted)' },
  amber: { bg: 'var(--amber-soft)', color: 'var(--amber-ink)' },
  emerald: { bg: 'var(--valid-soft)', color: 'var(--valid)' },
  rose: { bg: 'var(--o-soft)', color: 'var(--o)' },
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
  const tone = TONE_STYLES[statusTone];

  return (
    <section
      className="panel-enter desk-card rounded-2xl p-4 space-y-3"
      aria-label="Panel Multiplayer Online Firebase"
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className="text-xs font-extrabold tracking-[-0.01em]"
          style={{ color: 'var(--ink)' }}
        >
          Ruang Duel Online
        </span>
        <span
          className="shrink-0 text-[11px] font-bold px-2.5 py-0.5 rounded-full"
          style={{ backgroundColor: tone.bg, color: tone.color }}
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
                className="text-xs font-semibold"
                style={{ color: 'var(--ink-muted)' }}
              >
                Nickname Kamu{' '}
                <span style={{ color: 'var(--o)' }} aria-hidden="true">
                  *
                </span>
              </label>
              <span
                className="font-mono-data text-[11px] font-medium"
                style={{ color: 'var(--ink-faint)' }}
              >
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
              className="w-full min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold focus-visible:outline-none focus-visible:ring-2"
              style={{
                backgroundColor: 'var(--surface-cell)',
                color: 'var(--ink)',
                border: `1.5px solid ${nicknameError ? 'var(--o)' : 'var(--line)'}`,
              }}
            />
            {nicknameError && (
              <p
                id="online-nickname-error"
                className="text-[11px] font-semibold"
                style={{ color: 'var(--o)' }}
              >
                {nicknameError}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleCreate}
            className="btn-accent-hover w-full min-h-[44px] py-2.5 px-4 rounded-xl text-sm font-bold"
            style={{ backgroundColor: 'var(--x)', color: 'var(--x-ink)' }}
          >
            + Buat Room Baru (Jadi X)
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
              placeholder="Kode (ABCD)"
              className="font-mono-data flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-xl text-sm font-bold uppercase tracking-[0.18em] focus-visible:outline-none focus-visible:ring-2"
              style={{
                backgroundColor: 'var(--surface-cell)',
                color: 'var(--ink)',
                border: '1.5px solid var(--line)',
              }}
            />
            <button
              type="button"
              onClick={handleJoin}
              className="btn-primary-hover shrink-0 min-h-[44px] py-2 px-4 rounded-xl text-sm font-bold"
              style={{ backgroundColor: 'var(--ink)', color: 'var(--surface)' }}
            >
              Gabung (O)
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div
            className="flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5"
            style={{ backgroundColor: 'var(--surface-sunk)' }}
          >
            <div className="min-w-0">
              <p
                className="text-[10px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--ink-faint)' }}
              >
                Kode Room
              </p>
              <p
                className="font-mono-data text-xl font-bold tracking-[0.2em]"
                style={{ color: 'var(--ink)' }}
              >
                {roomCode}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span
                className="text-xs font-bold px-2.5 py-1 rounded-lg"
                style={{
                  backgroundColor: role === 'X' ? 'var(--x-soft)' : 'var(--o-soft)',
                  color: role === 'X' ? 'var(--x)' : 'var(--o)',
                }}
              >
                Kamu: {role}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="btn-ghost-hover min-h-[44px] text-xs font-bold px-3.5 py-2 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--x)]"
                style={{
                  backgroundColor: 'var(--surface)',
                  color: 'var(--ink)',
                }}
              >
                {copied ? 'Tersalin' : 'Salin'}
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span
              className="text-xs font-semibold"
              style={{
                color: opponentConnected ? 'var(--valid)' : 'var(--amber-ink)',
              }}
            >
              {opponentConnected
                ? 'Lawan terhubung, siap bermain.'
                : 'Menunggu lawan bergabung...'}
            </span>
            <button
              type="button"
              onClick={onLeaveRoom}
              className="shrink-0 min-h-[44px] px-2 text-xs font-bold underline rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--o)]"
              style={{ color: 'var(--o)' }}
            >
              Keluar
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
