import { useEffect, useRef, useState } from 'react';
import { ABC_CATEGORIES, ABC_CATEGORY_MAP } from '../data/abcDictionary';
import {
  ABC_ANSWER_SECONDS,
  ABC_FINGERS_SECONDS,
  ABC_INITIAL_LIVES,
  ABC_MAX_PLAYERS,
  ABC_MIN_PLAYERS,
} from '../engine/abcRules';
import type { useAbcGame } from '../hooks/useAbcGame';
import {
  NICKNAME_MAX_LENGTH,
  NICKNAME_MIN_LENGTH,
  validateNickname,
} from '../network/firebaseClient';
import type {
  AbcCategoryMode,
  AbcPlayerState,
  OnlineStatusTone,
} from '../types/game';
import { animateToast } from '../ui/fx';

type AbcGameController = ReturnType<typeof useAbcGame>;

interface AbcGameProps {
  abc: AbcGameController;
  playerId: string;
  nickname: string;
  onNicknameChange: (value: string) => void;
}

const TONE_STYLES: Record<OnlineStatusTone, { bg: string; color: string }> = {
  neutral: { bg: 'var(--surface-sunk)', color: 'var(--ink-muted)' },
  amber: { bg: 'var(--amber-soft)', color: 'var(--amber-ink)' },
  emerald: { bg: 'var(--valid-soft)', color: 'var(--valid)' },
  rose: { bg: 'var(--o-soft)', color: 'var(--o)' },
};

const FINGER_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

function LifeHearts({ lives }: { lives: number }) {
  return (
    <span
      className="inline-flex items-center gap-1"
      aria-label={`${lives} dari ${ABC_INITIAL_LIVES} nyawa`}
    >
      {Array.from({ length: ABC_INITIAL_LIVES }, (_, idx) => {
        const alive = idx < lives;
        return (
          <svg
            key={idx}
            className="w-3.5 h-3.5"
            viewBox="0 0 24 24"
            fill={alive ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ color: alive ? 'var(--o)' : 'var(--rail)' }}
            aria-hidden="true"
          >
            <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
          </svg>
        );
      })}
    </span>
  );
}

function PlayerRoster({
  players,
  hostId,
  myId,
  phase,
}: {
  players: AbcPlayerState[];
  hostId: string;
  myId: string;
  phase: string;
}) {
  return (
    <section className="desk-card rounded-2xl p-4 space-y-3" aria-label="Daftar Pemain">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-extrabold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
          Pemain ({players.filter((p) => p.connected).length}/{ABC_MAX_PLAYERS})
        </h2>
        <span className="font-mono-data text-[11px] font-semibold" style={{ color: 'var(--ink-faint)' }}>
          3 Nyawa
        </span>
      </div>
      <ul className="space-y-2">
        {players.map((p) => {
          const isMe = p.id === myId;
          const isHost = p.id === hostId;
          const eliminated = p.lives <= 0;
          const submitted =
            phase === 'fingers'
              ? p.fingerChoice !== null
              : phase === 'answering'
                ? p.answer !== null
                : false;

          return (
            <li
              key={p.id}
              className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5"
              style={{
                backgroundColor: isMe ? 'var(--x-soft)' : 'var(--surface-cell)',
                border: isMe ? '1.5px solid var(--x)' : '1.5px solid transparent',
                opacity: eliminated || !p.connected ? 0.58 : 1,
              }}
            >
              <div className="min-w-0 flex items-center gap-2">
                <span
                  className="shrink-0 w-2 h-2 rounded-full"
                  style={{
                    backgroundColor: !p.connected
                      ? 'var(--ink-faint)'
                      : eliminated
                        ? 'var(--o)'
                        : 'var(--valid)',
                  }}
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold" style={{ color: 'var(--ink)' }}>
                    {p.nickname}
                    {isMe && (
                      <span className="ml-1 text-[10px]" style={{ color: 'var(--x)' }}>
                        (Kamu)
                      </span>
                    )}
                    {isHost && (
                      <span
                        className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded"
                        style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber-ink)' }}
                      >
                        Host
                      </span>
                    )}
                  </p>
                  {(phase === 'fingers' || phase === 'answering') && !eliminated && p.connected && (
                    <p
                      className="text-[10px] font-semibold"
                      style={{ color: submitted ? 'var(--valid)' : 'var(--ink-faint)' }}
                    >
                      {submitted ? 'Sudah siap' : 'Sedang memilih...'}
                    </p>
                  )}
                  {eliminated && (
                    <p className="text-[10px] font-semibold" style={{ color: 'var(--o)' }}>
                      Tereliminasi
                    </p>
                  )}
                </div>
              </div>
              <LifeHearts lives={p.lives} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function AbcGame({
  abc,
  playerId,
  nickname,
  onNicknameChange,
}: AbcGameProps) {
  const [joinCode, setJoinCode] = useState('');
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [answerDraft, setAnswerDraft] = useState('');
  const [copied, setCopied] = useState(false);

  const nicknameInputRef = useRef<HTMLInputElement | null>(null);
  const answerInputRef = useRef<HTMLInputElement | null>(null);
  const toastRef = useRef<HTMLDivElement | null>(null);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { room, me, isHost, secondsLeft } = abc;

  useEffect(() => {
    if (abc.toast && toastRef.current) {
      animateToast(toastRef.current);
    }
  }, [abc.toast]);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    };
  }, []);

  // Reset input jawaban setiap kali masuk fase answering baru
  useEffect(() => {
    if (room?.phase === 'answering') {
      setAnswerDraft('');
      setTimeout(() => answerInputRef.current?.focus(), 60);
    }
  }, [room?.phase, room?.roundNumber]);

  const ensureValidNickname = (): boolean => {
    if (!validateNickname(nickname)) {
      setNicknameError(
        `Isi nickname dulu (${NICKNAME_MIN_LENGTH} sampai ${NICKNAME_MAX_LENGTH} karakter).`,
      );
      nicknameInputRef.current?.focus();
      return false;
    }
    setNicknameError(null);
    return true;
  };

  const handleCreate = () => {
    if (!ensureValidNickname()) return;
    void abc.createRoom();
  };

  const handleJoin = () => {
    if (!ensureValidNickname()) return;
    void abc.joinRoom(joinCode);
  };

  const handleCopy = () => {
    abc.copyRoomCode();
    setCopied(true);
    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = setTimeout(() => setCopied(false), 1600);
  };

  const handleSubmitAnswer = () => {
    if (!room || room.phase !== 'answering' || !me || me.lives <= 0) return;
    void abc.submitAnswer(answerDraft.trim());
  };

  const tone = TONE_STYLES[abc.statusTone];

  // Tampilan sebelum masuk room
  if (!room) {
    return (
      <main className="w-full max-w-md mx-auto space-y-4">
        <section
          className="panel-enter desk-card rounded-3xl p-5 space-y-4"
          aria-label="Lobby Online ABC 5 Dasar"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold tracking-[-0.02em]" style={{ color: 'var(--ink)' }}>
                ABC 5 Dasar Online
              </h2>
              <p className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
                Duel 2 sampai 6 pemain · 3 nyawa · Last Man Standing
              </p>
            </div>
            <span
              className="shrink-0 text-[11px] font-bold px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: tone.bg, color: tone.color }}
            >
              {abc.statusLabel}
            </span>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label
                htmlFor="abc-nickname-input"
                className="text-xs font-semibold"
                style={{ color: 'var(--ink-muted)' }}
              >
                Nickname Kamu{' '}
                <span style={{ color: 'var(--o)' }} aria-hidden="true">
                  *
                </span>
              </label>
              <span className="font-mono-data text-[11px]" style={{ color: 'var(--ink-faint)' }}>
                {nickname.trim().length}/{NICKNAME_MAX_LENGTH}
              </span>
            </div>
            <input
              ref={nicknameInputRef}
              id="abc-nickname-input"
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
              className="w-full min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold focus-visible:outline-none focus-visible:ring-2"
              style={{
                backgroundColor: 'var(--surface-cell)',
                color: 'var(--ink)',
                border: `1.5px solid ${nicknameError ? 'var(--o)' : 'var(--line)'}`,
              }}
            />
            {nicknameError && (
              <p className="text-[11px] font-semibold" style={{ color: 'var(--o)' }}>
                {nicknameError}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleCreate}
            className="btn-accent-hover w-full min-h-[46px] py-2.5 px-4 rounded-xl text-sm font-bold"
            style={{ backgroundColor: 'var(--x)', color: 'var(--x-ink)' }}
          >
            + Buat Room ABC Baru
          </button>

          <div className="flex gap-2">
            <label htmlFor="abc-code-input" className="sr-only">
              Kode Room 4 Huruf
            </label>
            <input
              id="abc-code-input"
              type="text"
              maxLength={4}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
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
              Gabung
            </button>
          </div>

          <div
            className="rounded-2xl px-3.5 py-3 text-xs space-y-1"
            style={{ backgroundColor: 'var(--surface-sunk)', color: 'var(--ink-muted)' }}
          >
            <p className="font-bold" style={{ color: 'var(--ink)' }}>
              Cara Main Singkat:
            </p>
            <p>1. Tiap ronde mulai dari Huruf Start acak, lalu semua pilih 1 sampai 10 jari.</p>
            <p>2. Jumlah jari menentukan huruf target untuk kategori ronde.</p>
            <p>3. Jawab dalam 15 detik. Salah atau kosong: -1 nyawa. Jawaban kembar tetap aman.</p>
          </div>
        </section>

        {abc.toast && (
          <div
            ref={toastRef}
            role="status"
            aria-live="polite"
            className="text-xs font-semibold px-3.5 py-2.5 rounded-xl text-center"
            style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber-ink)' }}
          >
            {abc.toast.message}
          </div>
        )}
      </main>
    );
  }

  const categoryMeta = ABC_CATEGORY_MAP[room.currentCategory];
  const connectedCount = room.players.filter((p) => p.connected).length;
  const amAlive = Boolean(me && me.lives > 0);
  const timerTotal =
    room.phase === 'fingers' ? ABC_FINGERS_SECONDS : ABC_ANSWER_SECONDS;
  const timerRatio = Math.max(0, Math.min(1, secondsLeft / timerTotal));

  return (
    <main className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(310px,0.85fr)] gap-5 lg:gap-7 items-start">
      {/* Kolom Kiri: Arena Utama ABC 5 Dasar */}
      <section className="space-y-4" aria-label="Arena ABC 5 Dasar">
        {/* Info Room & Kontrol Keluar */}
        <div className="desk-card rounded-2xl px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--ink-faint)' }}>
                Room ABC
              </p>
              <p className="font-mono-data text-lg font-bold tracking-[0.2em]" style={{ color: 'var(--ink)' }}>
                {room.roomCode}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="btn-ghost-hover min-h-[36px] text-xs font-bold px-3 py-1.5 rounded-lg"
              style={{ backgroundColor: 'var(--surface-sunk)', color: 'var(--ink)' }}
            >
              {copied ? 'Tersalin' : 'Salin'}
            </button>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: tone.bg, color: tone.color }}
            >
              {abc.statusLabel}
            </span>
            <button
              type="button"
              onClick={() => void abc.leaveRoom()}
              className="min-h-[36px] px-1 text-xs font-bold underline"
              style={{ color: 'var(--o)' }}
            >
              Keluar
            </button>
          </div>
        </div>

        {/* STAGE: LOBBY */}
        {room.phase === 'lobby' && (
          <div className="board-stage rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="space-y-1">
              <h2 className="text-lg font-extrabold tracking-[-0.02em]" style={{ color: 'var(--ink)' }}>
                Ruang Tunggu
              </h2>
              <p className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
                {connectedCount < ABC_MIN_PLAYERS
                  ? 'Bagikan kode room ke minimal 1 teman lagi untuk mulai.'
                  : isHost
                    ? 'Semua siap. Pilih kategori lalu tekan Mulai Main.'
                    : 'Menunggu Host memulai permainan...'}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold" style={{ color: 'var(--ink-muted)' }}>
                Kategori Ronde
              </p>
              <div className="flex flex-wrap gap-2">
                {([
                  { id: 'random', label: 'Acak Tiap Ronde' },
                  ...ABC_CATEGORIES.map((c) => ({ id: c.id, label: c.label })),
                ] as { id: AbcCategoryMode; label: string }[]).map((opt) => {
                  const active = room.selectedCategoryMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!isHost}
                      onClick={() => void abc.setCategoryMode(opt.id)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold disabled:opacity-80"
                      style={{
                        backgroundColor: active ? 'var(--ink)' : 'var(--surface-cell)',
                        color: active ? 'var(--surface)' : 'var(--ink)',
                        border: `1.5px solid ${active ? 'var(--ink)' : 'var(--line)'}`,
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {isHost ? (
              <button
                type="button"
                disabled={connectedCount < ABC_MIN_PLAYERS}
                onClick={() => void abc.startMatch()}
                className="btn-accent-hover w-full min-h-[48px] py-3 px-4 rounded-2xl text-sm font-bold disabled:opacity-45"
                style={{ backgroundColor: 'var(--x)', color: 'var(--x-ink)' }}
              >
                Mulai Main ({connectedCount} Pemain)
              </button>
            ) : (
              <div
                className="rounded-2xl px-4 py-3 text-center text-xs font-semibold"
                style={{ backgroundColor: 'var(--surface-sunk)', color: 'var(--ink-muted)' }}
              >
                Menunggu Host menekan Mulai Main...
              </div>
            )}
          </div>
        )}

        {/* STAGE: PILIH JARI 1-10 */}
        {room.phase === 'fingers' && (
          <div className="board-stage rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-xs font-bold px-3 py-1 rounded-full"
                style={{ backgroundColor: 'var(--x-soft)', color: 'var(--x)' }}
              >
                Ronde {room.roundNumber} · {categoryMeta.label}
              </span>
              <span
                className="font-mono-data text-sm font-bold px-2.5 py-0.5 rounded-lg"
                style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber-ink)' }}
              >
                {secondsLeft}d
              </span>
            </div>

            <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--surface-sunk)' }}>
              <div
                className="eval-fill h-full w-full"
                style={{ backgroundColor: 'var(--x)', transform: `scaleX(${timerRatio})` }}
              />
            </div>

            <div className="text-center space-y-1 py-1">
              <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                Huruf Start Ronde Ini
              </p>
              <p
                className="font-mono-data text-5xl font-extrabold leading-none"
                style={{ color: 'var(--ink)' }}
              >
                {room.anchorLetter}
              </p>
              <p className="text-xs font-medium pt-1" style={{ color: 'var(--ink-muted)' }}>
                Pilih 1 sampai 10 jari secara rahasia untuk menghitung huruf target.
              </p>
            </div>

            {amAlive ? (
              <div className="grid grid-cols-5 gap-2.5">
                {FINGER_OPTIONS.map((num) => {
                  const chosen = me?.fingerChoice === num;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => void abc.submitFingers(num)}
                      aria-pressed={chosen}
                      className="font-mono-data min-h-[48px] rounded-2xl text-base font-bold"
                      style={{
                        backgroundColor: chosen ? 'var(--x)' : 'var(--surface-cell)',
                        color: chosen ? 'var(--x-ink)' : 'var(--ink)',
                        border: `1.5px solid ${chosen ? 'var(--x)' : 'var(--line)'}`,
                      }}
                    >
                      {num}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div
                className="rounded-2xl p-4 text-center text-xs font-semibold"
                style={{ backgroundColor: 'var(--surface-sunk)', color: 'var(--ink-muted)' }}
              >
                Nyawamu habis. Kamu menonton ronde ini sampai selesai.
              </div>
            )}
          </div>
        )}

        {/* STAGE: MENJAWAB */}
        {room.phase === 'answering' && (
          <div className="board-stage rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-xs font-bold px-3 py-1 rounded-full"
                style={{ backgroundColor: 'var(--valid-soft)', color: 'var(--valid)' }}
              >
                Kategori: {categoryMeta.label}
              </span>
              <span
                className="font-mono-data text-sm font-bold px-2.5 py-0.5 rounded-lg"
                style={{
                  backgroundColor: secondsLeft <= 5 ? 'var(--o-soft)' : 'var(--amber-soft)',
                  color: secondsLeft <= 5 ? 'var(--o)' : 'var(--amber-ink)',
                }}
              >
                {secondsLeft}d
              </span>
            </div>

            <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--surface-sunk)' }}>
              <div
                className="eval-fill h-full w-full"
                style={{
                  backgroundColor: secondsLeft <= 5 ? 'var(--o)' : 'var(--valid)',
                  transform: `scaleX(${timerRatio})`,
                }}
              />
            </div>

            <div className="text-center space-y-1.5 py-1">
              <p className="font-mono-data text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
                Start {room.anchorLetter} + {room.totalFingers ?? 0} jari
              </p>
              <div
                className="font-mono-data mx-auto w-24 h-24 rounded-3xl flex items-center justify-center text-6xl font-extrabold"
                style={{ backgroundColor: 'var(--x)', color: 'var(--x-ink)' }}
              >
                {room.targetLetter}
              </div>
              <p className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
                Sebutkan nama <strong>{categoryMeta.label}</strong> berawalan huruf{' '}
                <strong>{room.targetLetter}</strong>!
              </p>
            </div>

            {amAlive ? (
              me?.answer !== null ? (
                <div
                  className="rounded-2xl p-4 text-center space-y-1"
                  style={{ backgroundColor: 'var(--valid-soft)', color: 'var(--valid)' }}
                >
                  <p className="text-xs font-bold">Jawaban terkirim:</p>
                  <p className="text-base font-extrabold" style={{ color: 'var(--ink)' }}>
                    {me?.answer || '(Kosong)'}
                  </p>
                  <p className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
                    Menunggu pemain lain selesai...
                  </p>
                </div>
              ) : (
                <div className="flex gap-2">
                  <label htmlFor="abc-answer-input" className="sr-only">
                    Jawaban kamu
                  </label>
                  <input
                    ref={answerInputRef}
                    id="abc-answer-input"
                    type="text"
                    maxLength={40}
                    value={answerDraft}
                    onChange={(e) => setAnswerDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSubmitAnswer();
                    }}
                    placeholder={categoryMeta.placeholder}
                    className="flex-1 min-w-0 min-h-[48px] px-3.5 py-2.5 rounded-2xl text-sm font-bold focus-visible:outline-none focus-visible:ring-2"
                    style={{
                      backgroundColor: 'var(--surface-cell)',
                      color: 'var(--ink)',
                      border: '1.5px solid var(--line)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleSubmitAnswer}
                    className="btn-primary-hover shrink-0 min-h-[48px] px-5 rounded-2xl text-sm font-bold"
                    style={{ backgroundColor: 'var(--ink)', color: 'var(--surface)' }}
                  >
                    Kirim
                  </button>
                </div>
              )
            ) : (
              <div
                className="rounded-2xl p-4 text-center text-xs font-semibold"
                style={{ backgroundColor: 'var(--surface-sunk)', color: 'var(--ink-muted)' }}
              >
                Kamu sudah tereliminasi. Menonton pemain lain menjawab...
              </div>
            )}
          </div>
        )}

        {/* STAGE: HASIL RONDE / GAMEOVER */}
        {(room.phase === 'reveal' || room.phase === 'gameover') && (
          <div className="board-stage rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold tracking-[-0.02em]" style={{ color: 'var(--ink)' }}>
                {room.phase === 'gameover'
                  ? 'Permainan Selesai'
                  : `Hasil Ronde ${room.roundNumber}`}
              </h2>
              <span
                className="font-mono-data text-xs font-bold px-2.5 py-1 rounded-lg"
                style={{ backgroundColor: 'var(--x-soft)', color: 'var(--x)' }}
              >
                {categoryMeta.label} · {room.targetLetter}
              </span>
            </div>

            {room.phase === 'gameover' && (
              <div
                className="rounded-2xl p-4 text-center space-y-1"
                style={{
                  backgroundColor:
                    room.winnerIds.length === 1 ? 'var(--valid-soft)' : 'var(--amber-soft)',
                }}
              >
                <p
                  className="text-xs font-bold uppercase tracking-wider"
                  style={{
                    color:
                      room.winnerIds.length === 1 ? 'var(--valid)' : 'var(--amber-ink)',
                  }}
                >
                  {room.winnerIds.length === 1 ? 'Pemenang Last Man Standing' : 'Hasil Seri'}
                </p>
                <p className="text-xl font-extrabold" style={{ color: 'var(--ink)' }}>
                  {room.winnerIds.length === 1
                    ? room.players.find((p) => p.id === room.winnerIds[0])?.nickname ?? 'Pemenang'
                    : 'Semua Pemain Gugur'}
                </p>
              </div>
            )}

            <ul className="space-y-2">
              {room.players.map((p) => {
                const outcome = p.lastRoundOutcome;
                const badgeBg =
                  outcome === 'correct'
                    ? 'var(--valid-soft)'
                    : outcome === 'wrong' || outcome === 'empty'
                      ? 'var(--o-soft)'
                      : 'var(--surface-sunk)';
                const badgeColor =
                  outcome === 'correct'
                    ? 'var(--valid)'
                    : outcome === 'wrong' || outcome === 'empty'
                      ? 'var(--o)'
                      : 'var(--ink-muted)';
                const badgeText =
                  outcome === 'correct'
                    ? 'Benar'
                    : outcome === 'wrong'
                      ? 'Salah (-1)'
                      : outcome === 'empty'
                        ? 'Kosong (-1)'
                        : 'Penonton';

                return (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5"
                    style={{ backgroundColor: 'var(--surface-cell)' }}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold" style={{ color: 'var(--ink)' }}>
                        {p.nickname}
                        {p.fingerChoice !== null && (
                          <span
                            className="font-mono-data ml-1.5 text-[10px] font-semibold"
                            style={{ color: 'var(--ink-faint)' }}
                          >
                            ({p.fingerChoice} jari)
                          </span>
                        )}
                      </p>
                      <p className="truncate text-sm font-extrabold" style={{ color: 'var(--ink)' }}>
                        {p.answer?.trim() ? p.answer : '(tidak menjawab)'}
                      </p>
                    </div>
                    <span
                      className="shrink-0 text-[11px] font-bold px-2.5 py-1 rounded-lg"
                      style={{ backgroundColor: badgeBg, color: badgeColor }}
                    >
                      {badgeText}
                    </span>
                  </li>
                );
              })}
            </ul>

            {room.phase === 'reveal' ? (
              isHost ? (
                <button
                  type="button"
                  onClick={() => void abc.nextRound()}
                  className="btn-accent-hover w-full min-h-[48px] py-3 px-4 rounded-2xl text-sm font-bold"
                  style={{ backgroundColor: 'var(--x)', color: 'var(--x-ink)' }}
                >
                  Lanjut Ronde {room.roundNumber + 1}
                </button>
              ) : (
                <p className="text-center text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
                  Menunggu Host memulai ronde berikutnya...
                </p>
              )
            ) : isHost ? (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => void abc.startMatch()}
                  className="btn-accent-hover min-h-[46px] py-3 px-4 rounded-2xl text-sm font-bold"
                  style={{ backgroundColor: 'var(--x)', color: 'var(--x-ink)' }}
                >
                  Main Lagi
                </button>
                <button
                  type="button"
                  onClick={() => void abc.resetToLobby()}
                  className="desk-card btn-ghost-hover min-h-[46px] py-3 px-4 rounded-2xl text-sm font-bold"
                  style={{ color: 'var(--ink)' }}
                >
                  Ke Lobby
                </button>
              </div>
            ) : (
              <p className="text-center text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
                Menunggu Host memilih Main Lagi atau kembali ke Lobby...
              </p>
            )}
          </div>
        )}

        {abc.toast && (
          <div
            ref={toastRef}
            role="status"
            aria-live="polite"
            className="text-xs font-semibold px-3.5 py-2.5 rounded-xl text-center"
            style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber-ink)' }}
          >
            {abc.toast.message}
          </div>
        )}
      </section>

      {/* Kolom Kanan: Daftar Pemain & Nyawa */}
      <aside className="space-y-4">
        <PlayerRoster
          players={room.players}
          hostId={room.hostId}
          myId={playerId}
          phase={room.phase}
        />
      </aside>
    </main>
  );
}
