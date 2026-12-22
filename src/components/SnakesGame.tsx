import { useEffect, useState } from 'react';
import { SNAKES_CARDS, getValidCardTargets } from '../engine/snakesCards';
import { SNAKES_MIN_PLAYERS, formatCountdown } from '../engine/snakesRules';
import type { useSnakesGame } from '../hooks/useSnakesGame';
import type {
  SnakesCardCategory,
  SnakesCardId,
  SnakesColorKey,
  SnakesMode,
} from '../types/game';
import { SnakesBoard3D } from './SnakesBoard3D';
import { SnakesCardIcon, StatusMiniIcon } from './SnakesCardIcon';
import { SnakesDice3D } from './SnakesDice3D';

interface SnakesGameProps {
  snakes: ReturnType<typeof useSnakesGame>;
  playerId: string;
  initialNickname: string;
}

const MODES: { id: SnakesMode; label: string }[] = [
  { id: 'bot', label: 'Lawan Bot' },
  { id: 'local', label: 'Lokal' },
  { id: 'online', label: 'Online' },
];

const SWATCH_COLORS: Record<SnakesColorKey, string> = {
  blue: '#2355e0',
  red: '#c83523',
  emerald: '#0a6e4c',
  amber: '#b47406',
};

const TONE_STYLES = {
  neutral: { bg: 'var(--surface-sunk)', color: 'var(--ink-muted)' },
  amber: { bg: 'var(--amber-soft)', color: 'var(--amber-ink)' },
  emerald: { bg: 'var(--valid-soft)', color: 'var(--valid)' },
  rose: { bg: 'var(--o-soft)', color: 'var(--o)' },
} as const;

const CARD_CATEGORY_STYLES: Record<
  SnakesCardCategory,
  { label: string; bg: string; color: string; border: string; rule: string }
> = {
  buff: {
    label: 'BUFF',
    bg: 'var(--x-soft)',
    color: 'var(--x)',
    border: 'var(--x)',
    rule: 'rgba(35, 85, 224, 0.24)',
  },
  attack: {
    label: 'ATK',
    bg: 'var(--o-soft)',
    color: 'var(--o)',
    border: 'var(--o)',
    rule: 'rgba(200, 53, 35, 0.24)',
  },
  area: {
    label: 'AREA',
    bg: 'var(--area-soft)',
    color: 'var(--area-ink)',
    border: 'var(--area)',
    rule: 'rgba(168, 107, 4, 0.28)',
  },
};

const CARD_CORNER_TAG: Record<SnakesCardId, string> = {
  double_dice: '2×',
  snake_shield: '1×',
  high_roll: '4–6',
  reverse_roll: 'REV',
  swap_position: 'SWAP',
  freeze_turn: 'SKIP',
  board_quake: 'ACAK',
  swap_snakes_ladders: 'FLIP',
  wind_storm: '−4',
};

export function SnakesGame({
  snakes,
  playerId,
  initialNickname,
}: SnakesGameProps) {
  const [nickInput, setNickInput] = useState(initialNickname);
  const [roomInput, setRoomInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [pendingAttackCard, setPendingAttackCard] =
    useState<SnakesCardId | null>(null);

  useEffect(() => {
    setPendingAttackCard(null);
  }, [snakes.turnIndex, snakes.phase, snakes.cardUsedThisTurn, snakes.mode]);

  const activeModeIndex = MODES.findIndex((m) => m.id === snakes.mode);
  const tone = TONE_STYLES[snakes.onlineStatusTone];
  const isMyTurn =
    snakes.phase === 'playing' &&
    snakes.currentTurnPlayer &&
    (snakes.mode === 'local' ||
      (snakes.mode === 'bot' && !snakes.currentTurnPlayer.isBot) ||
      (snakes.mode === 'online' && snakes.currentTurnPlayer.id === playerId));

  const cardOwnerId =
    snakes.mode === 'local' ? (snakes.currentTurnPlayer?.id ?? '') : playerId;
  const attackTargets =
    cardOwnerId ? getValidCardTargets(snakes.players, cardOwnerId) : [];

  const handleCardClick = (cardId: SnakesCardId) => {
    if (!snakes.canUseCard) return;
    const def = SNAKES_CARDS[cardId];
    if (!def.needsTarget) {
      setPendingAttackCard(null);
      snakes.playCard(cardId);
      return;
    }
    if (attackTargets.length <= 1) {
      setPendingAttackCard(null);
      snakes.playCard(cardId, attackTargets[0]?.id ?? null);
      return;
    }
    setPendingAttackCard((prev) => (prev === cardId ? null : cardId));
  };

  const handleSelectTarget = (targetId: string) => {
    if (!pendingAttackCard || !snakes.canUseCard) return;
    const cardId = pendingAttackCard;
    setPendingAttackCard(null);
    snakes.playCard(cardId, targetId);
  };

  let statusHeadline = 'Siap bermain Ular Tangga 3D';
  if (snakes.mode === 'online' && !snakes.onlineRoom) {
    statusHeadline = 'Isi nickname, lalu buat atau gabung room 4 huruf.';
  } else if (snakes.phase === 'lobby') {
    statusHeadline = snakes.isHost
      ? 'Bagikan kode room. Mulai jika minimal 2 pemain siap.'
      : 'Menunggu host memulai permainan...';
  } else if (snakes.phase === 'gameover') {
    const winner = snakes.rankings[0];
    statusHeadline = winner
      ? snakes.endReason === 'timeout'
        ? `Waktu habis! ${winner.nickname} memimpin di petak ${winner.position}.`
        : `${winner.nickname} tepat menyentuh petak 100!`
      : 'Permainan selesai.';
  } else if (snakes.isAnimating) {
    statusHeadline = `${snakes.currentTurnPlayer?.nickname ?? 'Pion'} sedang melangkah...`;
  } else if (snakes.currentTurnPlayer) {
    statusHeadline = isMyTurn
      ? `Giliran ${snakes.mode === 'local' ? snakes.currentTurnPlayer.nickname : 'kamu'}: Lempar dadu!`
      : `Menunggu ${snakes.currentTurnPlayer.nickname}...`;
  }

  const rollBtnLabel = snakes.isAnimating
    ? 'Melangkah...'
    : snakes.phase === 'gameover'
      ? 'Ronde Selesai'
      : snakes.canRoll
        ? 'Lempar Dadu'
        : snakes.mode === 'bot' && snakes.currentTurnPlayer?.isBot
          ? `${snakes.currentTurnPlayer.nickname} mikir...`
          : 'Tunggu Giliran';

  const handleCopyCode = () => {
    const code = snakes.onlineRoom?.roomCode;
    if (!code) return;
    void navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  };

  return (
    <main className="snakes-layout">
      {/* Papan Top-Down 10x10 */}
      <section className="snakes-board-col flex flex-col gap-3">
        {snakes.phase === 'playing' && snakes.isBoardSwapped && (
          <div
            className="w-full max-w-[min(100%,calc(100dvh-150px))] rounded-2xl px-4 py-2.5 flex flex-col gap-1.5 panel-enter"
            style={{
              backgroundColor: 'var(--area-soft)',
              color: 'var(--area-ink)',
            }}
            role="status"
            aria-live="polite"
          >
            <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
              <span className="inline-flex items-center gap-1.5">
                <StatusMiniIcon kind="swap" size={14} />
                Dunia Terbalik aktif — Tangga dan Ular ditukar
              </span>
              <span
                className="font-mono-data shrink-0 px-2 py-0.5 rounded-lg text-[11px]"
                style={{ backgroundColor: 'var(--surface)', color: 'var(--area-ink)' }}
              >
                {snakes.swappedBoardTurnsLeft}/{snakes.swappedBoardMaxTurns}
              </span>
            </div>
            <div
              className="w-full h-1 rounded-full overflow-hidden"
              style={{ backgroundColor: 'rgba(168, 107, 4, 0.18)' }}
              aria-hidden="true"
            >
              <div
                className="swap-progress-fill h-full w-full rounded-full"
                style={{
                  backgroundColor: 'var(--area)',
                  transform: `scaleX(${Math.max(
                    0.06,
                    snakes.swappedBoardTurnsLeft / Math.max(1, snakes.swappedBoardMaxTurns),
                  )})`,
                }}
              />
            </div>
          </div>
        )}

        <div className="relative snakes-board-stage board-stage rounded-3xl p-2.5 sm:p-3.5">
          {snakes.activeCardFx && (() => {
            const fxEv = snakes.activeCardFx.event;
            const fxCat = CARD_CATEGORY_STYLES[fxEv.category];
            return (
              <div
                key={snakes.activeCardFx.nonce}
                className={
                  snakes.activeCardFx.exiting
                    ? 'card-spotlight card-spotlight-exiting pointer-events-none absolute top-5 left-1/2 z-20 flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl max-w-[90%]'
                    : 'card-spotlight pointer-events-none absolute top-5 left-1/2 z-20 flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl max-w-[90%]'
                }
                style={{
                  backgroundColor: 'var(--surface)',
                  boxShadow:
                    '0 18px 36px -14px rgba(23, 26, 32, 0.34), 0 4px 10px -2px rgba(23, 26, 32, 0.12)',
                }}
                aria-hidden="true"
              >
                <span
                  className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: fxCat.bg,
                    color: fxCat.color,
                    border: '1px solid color-mix(in srgb, currentColor 22%, transparent)',
                  }}
                >
                  <SnakesCardIcon id={fxEv.cardId} size={20} />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p
                      className="text-xs font-extrabold leading-tight truncate"
                      style={{ color: 'var(--ink)' }}
                    >
                      {fxEv.cardName}
                    </p>
                    <span
                      className="font-mono-data text-[9px] font-extrabold px-1.5 py-0.5 rounded-md leading-none shrink-0"
                      style={{ backgroundColor: fxCat.bg, color: fxCat.color }}
                    >
                      {CARD_CORNER_TAG[fxEv.cardId]}
                    </span>
                  </div>
                  <p
                    className="text-[10.5px] font-semibold truncate mt-0.5"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {fxEv.targetName
                      ? `${fxEv.actorName} → ${fxEv.targetName}`
                      : fxEv.actorName}
                  </p>
                </div>
              </div>
            );
          })()}

          {snakes.players.length > 0 ? (
            <SnakesBoard3D
              players={snakes.players}
              displayPositions={snakes.displayPositions}
              activePlayerId={
                snakes.phase === 'playing'
                  ? (snakes.currentTurnPlayer?.id ?? null)
                  : null
              }
              kickedIds={snakes.kickedIds}
              jumpingIds={snakes.jumpingIds}
              highlightedSquare={snakes.highlightedSquare}
              isBoardSwapped={snakes.isBoardSwapped}
              quakeNonce={snakes.boardQuakeNonce}
              activeCardFx={snakes.activeCardFx}
            />
          ) : (
            <div className="aspect-square flex flex-col items-center justify-center text-center px-6 gap-2">
              <p
                className="text-sm font-extrabold"
                style={{ color: 'var(--ink)' }}
              >
                Belum Ada Room Aktif
              </p>
              <p
                className="text-xs max-w-[260px]"
                style={{ color: 'var(--ink-muted)' }}
              >
                Buat room baru atau gabung dengan kode 4 huruf untuk mulai bermain.
              </p>
            </div>
          )}
        </div>

        {/* Legenda singkat */}
        <div
          className="snakes-board-legend flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[11px] font-semibold px-1"
          style={{ color: 'var(--ink-muted)' }}
        >
          <div className="flex flex-wrap items-center gap-3.5">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block w-3 h-3 rounded"
                style={{
                  backgroundColor: 'var(--valid-soft)',
                  border: '1.5px solid var(--valid)',
                }}
              />
              Petak 1 Aman
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block w-3 h-3 rounded"
                style={{
                  backgroundColor: 'var(--amber-soft)',
                  border: '1.5px solid var(--amber)',
                }}
              />
              Finis 100
            </span>
          </div>
          <span style={{ color: 'var(--ink-faint)' }}>
            Dadu 6 bonus 1× · Tendang ke 1
          </span>
        </div>
      </section>

      {/* Panel Kontrol Kanan (Sticky di Desktop, Stacked di HP) */}
      <aside className="snakes-side-col flex flex-col gap-3" aria-label="Panel Kendali Ular Tangga">
        {/* Pemilih Mode */}
        <div
          className="desk-tray relative p-1.5 rounded-2xl"
          role="group"
          aria-label="Mode Ular Tangga"
        >
          <div className="relative grid grid-cols-3">
            <span
              aria-hidden="true"
              className="seg-pill pointer-events-none absolute inset-y-0 left-0 w-1/3 rounded-xl"
              style={{ transform: `translateX(${activeModeIndex * 100}%)` }}
            />
            {MODES.map((m) => {
              const active = snakes.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => snakes.setMode(m.id)}
                  className="relative z-10 min-h-[44px] py-2 px-2 rounded-xl text-xs font-extrabold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--x)]"
                  style={{ color: active ? 'var(--ink)' : 'var(--ink-muted)' }}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Setup Jumlah Bot */}
        {snakes.mode === 'bot' && (
          <div className="desk-tray p-1.5 rounded-2xl grid grid-cols-3 gap-1 panel-enter">
            {([1, 2, 3] as const).map((cnt) => {
              const active = snakes.botCount === cnt;
              return (
                <button
                  key={cnt}
                  type="button"
                  aria-pressed={active}
                  onClick={() => snakes.setBotCount(cnt)}
                  className="min-h-[40px] rounded-xl text-xs font-extrabold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--x)]"
                  style={{
                    backgroundColor: active ? 'var(--surface)' : 'transparent',
                    color: active ? 'var(--ink)' : 'var(--ink-muted)',
                    boxShadow: active
                      ? '0 2px 6px -1px rgba(23,26,32,0.12)'
                      : 'none',
                  }}
                >
                  1 vs {cnt} Bot
                </button>
              );
            })}
          </div>
        )}

        {/* Setup Jumlah Pemain Lokal */}
        {snakes.mode === 'local' && (
          <div className="desk-tray p-1.5 rounded-2xl grid grid-cols-3 gap-1 panel-enter">
            {([2, 3, 4] as const).map((cnt) => {
              const active = snakes.localPlayerCount === cnt;
              return (
                <button
                  key={cnt}
                  type="button"
                  aria-pressed={active}
                  onClick={() => snakes.setLocalPlayerCount(cnt)}
                  className="min-h-[40px] rounded-xl text-xs font-extrabold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--x)]"
                  style={{
                    backgroundColor: active ? 'var(--surface)' : 'transparent',
                    color: active ? 'var(--ink)' : 'var(--ink-muted)',
                    boxShadow: active
                      ? '0 2px 6px -1px rgba(23,26,32,0.12)'
                      : 'none',
                  }}
                >
                  {cnt} Pemain
                </button>
              );
            })}
          </div>
        )}

        {/* Panel Online Firebase */}
        {snakes.mode === 'online' && (
          <section className="desk-card rounded-2xl p-4 space-y-3 panel-enter">
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-xs font-extrabold uppercase tracking-wider"
                style={{ color: 'var(--ink-muted)' }}
              >
                Online Room
              </span>
              <span
                className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                style={{ backgroundColor: tone.bg, color: tone.color }}
              >
                {snakes.onlineStatusLabel}
              </span>
            </div>

            {!snakes.onlineRoom ? (
              <div className="space-y-2.5">
                <div>
                  <label
                    htmlFor="snakes-nick-input"
                    className="block text-[11px] font-bold mb-1"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Nickname (2–14 karakter)
                  </label>
                  <input
                    id="snakes-nick-input"
                    type="text"
                    maxLength={14}
                    value={nickInput}
                    onChange={(e) => setNickInput(e.target.value)}
                    placeholder="Cth: Budi"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--x)]"
                    style={{
                      backgroundColor: 'var(--surface-cell)',
                      border: '1.5px solid var(--line)',
                      color: 'var(--ink)',
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void snakes.createOnlineRoom(nickInput)}
                  className="btn-accent-hover w-full min-h-[44px] rounded-xl text-sm font-extrabold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--x)]"
                  style={{
                    backgroundColor: 'var(--x)',
                    color: 'var(--x-ink)',
                  }}
                >
                  + Buat Room Baru
                </button>
                <div className="flex gap-2">
                  <label htmlFor="snakes-code-input" className="sr-only">
                    Kode Room 4 Huruf
                  </label>
                  <input
                    id="snakes-code-input"
                    type="text"
                    maxLength={4}
                    value={roomInput}
                    onChange={(e) =>
                      setRoomInput(e.target.value.toUpperCase())
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        void snakes.joinOnlineRoom(roomInput, nickInput);
                      }
                    }}
                    placeholder="KODE 4 HURUF"
                    className="font-mono-data flex-1 min-h-[44px] px-3 py-2 rounded-xl text-sm font-bold uppercase tracking-widest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--x)]"
                    style={{
                      backgroundColor: 'var(--surface-cell)',
                      border: '1.5px solid var(--line)',
                      color: 'var(--ink)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void snakes.joinOnlineRoom(roomInput, nickInput)
                    }
                    className="btn-primary-hover min-h-[44px] px-4 rounded-xl text-sm font-extrabold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--x)]"
                    style={{
                      backgroundColor: 'var(--ink)',
                      color: 'var(--surface)',
                    }}
                  >
                    Gabung
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div
                  className="flex items-center justify-between rounded-xl px-3 py-2.5"
                  style={{
                    backgroundColor: 'var(--surface-cell)',
                    border: '1.5px solid var(--line-subtle)',
                  }}
                >
                  <div>
                    <p
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: 'var(--ink-faint)' }}
                    >
                      Kode Room
                    </p>
                    <p
                      className="font-mono-data text-lg font-extrabold tracking-widest"
                      style={{ color: 'var(--ink)' }}
                    >
                      {snakes.onlineRoom.roomCode}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="btn-ghost-hover min-h-[36px] px-3 rounded-lg text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--x)]"
                      style={{
                        border: '1.5px solid var(--line)',
                        color: 'var(--ink)',
                      }}
                    >
                      {copied ? 'Disalin' : 'Salin'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void snakes.leaveOnlineRoom()}
                      className="min-h-[36px] px-2 text-xs font-bold underline"
                      style={{ color: 'var(--o)' }}
                    >
                      Keluar
                    </button>
                  </div>
                </div>

                {snakes.phase === 'lobby' && snakes.isHost && (() => {
                  const connectedCount = snakes.players.filter((p) => p.connected).length;
                  return (
                    <button
                      type="button"
                      disabled={connectedCount < SNAKES_MIN_PLAYERS}
                      onClick={() => void snakes.startOnlineGame()}
                      className="btn-accent-hover w-full min-h-[44px] rounded-xl text-sm font-extrabold disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--x)]"
                      style={{
                        backgroundColor: 'var(--valid)',
                        color: '#ffffff',
                      }}
                    >
                      Mulai Game ({connectedCount}/4)
                    </button>
                  );
                })()}
              </div>
            )}
          </section>
        )}

        {/* Daftar Pemain / Skor Petak */}
        {snakes.players.length > 0 && (
          <section
            className="grid grid-cols-2 gap-2"
            aria-label="Daftar Pemain Ular Tangga"
          >
            {snakes.players.map((p) => {
              const isActive =
                snakes.phase === 'playing' &&
                snakes.currentTurnPlayer?.id === p.id;
              const displayPos = snakes.displayPositions[p.id] ?? p.position;
              const swatch = SWATCH_COLORS[p.color];
              const cardsLeft = (p.cards ?? []).filter((c) => !c.used).length;
              return (
                <div
                  key={p.id}
                  id={`snakes-card-${p.id}`}
                  className="desk-card rounded-2xl px-3 py-2.5 flex flex-col gap-1.5"
                  style={{
                    border: isActive
                      ? `2px solid ${swatch}`
                      : '2px solid transparent',
                    opacity: snakes.phase === 'playing' && !isActive ? 0.72 : 1,
                    transform: isActive ? 'translateY(-1px)' : 'translateY(0)',
                    transition:
                      'opacity 280ms var(--ease-out), border-color 280ms var(--ease-out), transform 280ms var(--ease-out)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: swatch }}
                        />
                        <span
                          className="text-xs font-extrabold truncate"
                          style={{ color: 'var(--ink)' }}
                        >
                          {p.nickname}
                        </span>
                      </div>
                      <p
                        className="text-[10px] font-semibold mt-0.5"
                        style={{ color: 'var(--ink-faint)' }}
                      >
                        {p.isBot
                          ? 'Bot'
                          : p.id === playerId && snakes.mode === 'online'
                            ? 'Kamu'
                            : p.connected
                              ? 'Siap'
                              : 'Terputus'}
                        {snakes.phase === 'playing' && (
                          <span className="font-mono-data inline-flex items-center gap-0.5 align-middle">
                            {' · '}
                            <StatusMiniIcon kind="card" size={10} />
                            {cardsLeft}
                          </span>
                        )}
                      </p>
                    </div>
                    <span
                      className="font-mono-data text-xl font-extrabold shrink-0"
                      style={{ color: swatch }}
                    >
                      {displayPos}
                    </span>
                  </div>
                  {(p.shielded || p.reversedNextRoll || (p.frozenTurns ?? 0) > 0) && (
                    <div className="flex flex-wrap gap-1">
                      {p.shielded && (
                        <span
                          className="inline-flex items-center gap-1 text-[9px] font-extrabold px-1.5 py-0.5 rounded-md"
                          style={{
                            backgroundColor: 'var(--x-soft)',
                            color: 'var(--x)',
                          }}
                        >
                          <StatusMiniIcon kind="shield" size={10} />
                          Kebal
                        </span>
                      )}
                      {p.reversedNextRoll && (
                        <span
                          className="inline-flex items-center gap-1 text-[9px] font-extrabold px-1.5 py-0.5 rounded-md"
                          style={{
                            backgroundColor: 'var(--o-soft)',
                            color: 'var(--o)',
                          }}
                        >
                          <StatusMiniIcon kind="reverse" size={10} />
                          Mundur
                        </span>
                      )}
                      {(p.frozenTurns ?? 0) > 0 && (
                        <span
                          className="inline-flex items-center gap-1 text-[9px] font-extrabold px-1.5 py-0.5 rounded-md"
                          style={{
                            backgroundColor: 'var(--surface-sunk)',
                            color: 'var(--ink-muted)',
                          }}
                        >
                          <StatusMiniIcon kind="freeze" size={10} />
                          Beku
                        </span>
                      )}
                    </div>
                  )}
                  <div
                    className="w-full h-1.5 rounded-full overflow-hidden"
                    style={{ backgroundColor: 'var(--surface-sunk)' }}
                    aria-hidden="true"
                  >
                    <div
                      className="h-full w-full rounded-full"
                      style={{
                        transformOrigin: 'left center',
                        transform: `scaleX(${Math.max(0.04, displayPos / 100)})`,
                        transition: 'transform 300ms var(--ease-out)',
                        backgroundColor: swatch,
                        willChange: 'transform',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {/* Status Giliran, Timer 7 Menit & Toast Inline */}
        <div
          className="desk-card rounded-2xl px-4 py-3 text-center space-y-2"
          role="status"
          aria-live="polite"
        >
          {snakes.phase === 'playing' && (
            <div className="flex items-center justify-center">
              <span
                className="font-mono-data inline-flex items-center gap-1.5 text-sm font-extrabold px-3 py-0.5 rounded-full"
                style={{
                  backgroundColor:
                    snakes.secondsLeft < 15
                      ? 'var(--o-soft)'
                      : snakes.secondsLeft < 60
                        ? 'var(--amber-soft)'
                        : 'var(--surface-sunk)',
                  color:
                    snakes.secondsLeft < 15
                      ? 'var(--o)'
                      : snakes.secondsLeft < 60
                        ? 'var(--amber-ink)'
                        : 'var(--ink)',
                }}
                aria-label={`Sisa waktu ${formatCountdown(snakes.secondsLeft)}`}
              >
                {formatCountdown(snakes.secondsLeft)}
              </span>
            </div>
          )}
          <p
            className="text-xs sm:text-sm font-extrabold"
            style={{ color: 'var(--ink)' }}
          >
            {statusHeadline}
          </p>
          {snakes.toast && (
            <p
              className="text-xs font-bold px-3 py-1 rounded-xl inline-block panel-enter"
              style={{
                backgroundColor: 'var(--amber-soft)',
                color: 'var(--amber-ink)',
              }}
            >
              {snakes.toast.message}
            </p>
          )}
        </div>

        {/* Rekap Ranking Akhir Ronde & Badge Pencapaian */}
        {snakes.phase === 'gameover' && snakes.rankings.length > 0 && (
          <section className="desk-card rounded-2xl p-3.5 space-y-2.5 panel-enter">
            <div className="flex items-center justify-between gap-2">
              <p
                className="text-[11px] font-extrabold uppercase tracking-wider"
                style={{ color: 'var(--ink-muted)' }}
              >
                Peringkat Akhir
              </p>
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor:
                    snakes.endReason === 'timeout'
                      ? 'var(--amber-soft)'
                      : 'var(--valid-soft)',
                  color:
                    snakes.endReason === 'timeout'
                      ? 'var(--amber-ink)'
                      : 'var(--valid)',
                }}
              >
                {snakes.endReason === 'timeout'
                  ? 'Waktu Habis'
                  : 'Petak 100'}
              </span>
            </div>

            <div className="space-y-1.5">
              {snakes.rankings.map((entry) => {
                const stats = snakes.players.find(
                  (p) => p.id === entry.playerId,
                );
                return (
                  <div
                    key={entry.playerId}
                    className="px-3 py-2 rounded-xl text-xs font-bold space-y-0.5"
                    style={{
                      backgroundColor:
                        entry.rank === 1
                          ? 'var(--amber-soft)'
                          : 'var(--surface-cell)',
                      color:
                        entry.rank === 1 ? 'var(--amber-ink)' : 'var(--ink)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span>
                        #{entry.rank} {entry.nickname}
                      </span>
                      <span className="font-mono-data">
                        Petak {entry.position}
                      </span>
                    </div>
                    {stats && (
                      <p
                        className="font-mono-data text-[10px] font-semibold"
                        style={{
                          color:
                            entry.rank === 1
                              ? 'var(--amber-ink)'
                              : 'var(--ink-faint)',
                          opacity: 0.85,
                        }}
                      >
                        Tendang {stats.kicksCount ?? 0} · Tangga{' '}
                        {stats.laddersCount ?? 0} · Ular{' '}
                        {stats.snakesCount ?? 0}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {snakes.badges.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {snakes.badges.map((b) => (
                  <span
                    key={b.id}
                    className="text-[10px] font-extrabold px-2.5 py-1 rounded-lg"
                    style={{
                      backgroundColor:
                        b.id === 'champion'
                          ? 'var(--valid-soft)'
                          : 'var(--surface-sunk)',
                      color:
                        b.id === 'champion' ? 'var(--valid)' : 'var(--ink)',
                    }}
                  >
                    {b.label}: {b.nickname}
                  </span>
                ))}
              </div>
            )}
          </section>
        )}
        {/* Power-Up Cards (Koleksi 2 kartu meja) */}
        {snakes.players.length > 0 &&
          snakes.phase === 'playing' &&
          snakes.myCards.length > 0 && (
            <section className="space-y-2 panel-enter" aria-label="Power-Up Cards">
              <div className="flex items-center justify-between gap-2 px-1">
                <p
                  className="text-[11px] font-extrabold tracking-[0.04em] uppercase"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {snakes.mode === 'local' && snakes.currentTurnPlayer
                    ? `Kartu ${snakes.currentTurnPlayer.nickname}`
                    : 'Kartu Power-Up'}
                </p>
                <span
                  className="text-[10.5px] font-bold px-2.5 py-0.5 rounded-full"
                  style={{
                    backgroundColor: snakes.canUseCard
                      ? 'var(--valid-soft)'
                      : 'var(--surface-sunk)',
                    color: snakes.canUseCard
                      ? 'var(--valid)'
                      : 'var(--ink-faint)',
                  }}
                >
                  {snakes.bonusRollUsed
                    ? 'Bonus Dadu 6'
                    : snakes.cardUsedThisTurn
                      ? 'Sudah dipakai'
                      : snakes.canUseCard
                        ? 'Pakai sebelum dadu'
                        : 'Tunggu giliran'}
                </span>
              </div>

              <div className="power-hand-tray rounded-2xl p-2.5 space-y-2.5">
                <div key={cardOwnerId} className="grid grid-cols-2 gap-2.5">
                  {snakes.myCards.map((slot, idx) => {
                    const def = SNAKES_CARDS[slot.id];
                    const cat = CARD_CATEGORY_STYLES[def.category];
                    const isSelected = pendingAttackCard === slot.id;
                    const isDimmed =
                      pendingAttackCard !== null && !isSelected && !slot.used;
                    const disabled = slot.used || !snakes.canUseCard;

                    return (
                      <button
                        key={`${slot.id}-${idx}`}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleCardClick(slot.id)}
                        className={[
                          'power-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--x)]',
                          isDimmed ? 'power-card-dimmed' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        style={
                          {
                            '--card-accent': cat.border,
                            '--card-rule': cat.rule,
                            '--card-tint': cat.bg,
                            '--card-ink': cat.color,
                          } as React.CSSProperties
                        }
                      >
                        <span
                          className={[
                            'power-card-face',
                            isSelected ? 'power-card-face-selected' : '',
                            slot.used ? 'power-card-face-used' : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                        >
                          {!disabled && (
                            <span className="power-card-sheen" aria-hidden="true" />
                          )}
                          <span className="power-card-inner">
                            {/* Corner index row (playing-card language) */}
                            <span className="flex items-center justify-between gap-1">
                              <span
                                className="text-[9.5px] font-extrabold tracking-[0.07em]"
                                style={{ color: slot.used ? 'var(--ink-faint)' : cat.color }}
                              >
                                {cat.label}
                              </span>
                              <span
                                className="font-mono-data text-[10px] font-extrabold px-1.5 py-0.5 rounded-md leading-none"
                                style={{
                                  backgroundColor: slot.used
                                    ? 'var(--surface-sunk)'
                                    : cat.bg,
                                  color: slot.used ? 'var(--ink-faint)' : cat.color,
                                }}
                              >
                                {slot.used ? 'HABIS' : CARD_CORNER_TAG[slot.id]}
                              </span>
                            </span>

                            {/* Center emblem well with crisp geometric crest lines */}
                            <span className="power-card-well" aria-hidden="true">
                              <svg
                                viewBox="0 0 120 60"
                                className="absolute inset-0 w-full h-full pointer-events-none"
                                preserveAspectRatio="xMidYMid slice"
                              >
                                <circle
                                  cx="60"
                                  cy="30"
                                  r="29"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="1"
                                  opacity="0.12"
                                  style={{ color: cat.color }}
                                />
                                <circle
                                  cx="60"
                                  cy="30"
                                  r="42"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="1"
                                  strokeDasharray="3 5"
                                  opacity="0.14"
                                  style={{ color: cat.color }}
                                />
                                <line
                                  x1="0"
                                  y1="30"
                                  x2="120"
                                  y2="30"
                                  stroke="currentColor"
                                  strokeWidth="0.9"
                                  opacity="0.1"
                                  style={{ color: cat.color }}
                                />
                              </svg>
                              <span className="power-card-medallion">
                                <SnakesCardIcon id={slot.id} size={22} />
                              </span>
                            </span>

                            {/* Title & crisp rule line */}
                            <span className="flex flex-col gap-1 text-center mt-auto">
                              <span
                                className="text-[12.5px] font-extrabold leading-tight tracking-[-0.015em]"
                                style={{ color: 'var(--ink)' }}
                              >
                                {def.name}
                              </span>
                              <span
                                className="text-[10.5px] leading-snug"
                                style={{ color: 'var(--ink-muted)' }}
                              >
                                {def.shortDesc}
                              </span>
                            </span>
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {pendingAttackCard && attackTargets.length > 0 && (
                  <div
                    className="target-drawer rounded-xl p-2.5 space-y-2"
                    style={{
                      backgroundColor: 'var(--o-soft)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className="text-[11px] font-extrabold"
                        style={{ color: 'var(--o)' }}
                      >
                        Target {SNAKES_CARDS[pendingAttackCard].name}
                      </p>
                      <button
                        type="button"
                        onClick={() => setPendingAttackCard(null)}
                        className="text-[10.5px] font-bold underline underline-offset-2"
                        style={{ color: 'var(--o)' }}
                      >
                        Batal
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {attackTargets.map((target) => (
                        <button
                          key={target.id}
                          type="button"
                          onClick={() => handleSelectTarget(target.id)}
                          className="btn-ghost-hover inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--o)]"
                          style={{
                            backgroundColor: 'var(--surface)',
                            color: 'var(--ink)',
                            boxShadow: '0 2px 6px -2px rgba(23,26,32,0.16)',
                          }}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: SWATCH_COLORS[target.color] }}
                          />
                          <span>{target.nickname}</span>
                          <span
                            className="font-mono-data text-[10px]"
                            style={{ color: 'var(--ink-faint)' }}
                          >
                            {snakes.displayPositions[target.id] ?? target.position}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

        {/* Kontrol Dadu 3D & Rematch */}
        <div className="flex flex-col gap-2.5">
          {snakes.players.length > 0 && snakes.phase === 'playing' && (
            <div className="desk-card rounded-2xl p-3.5 space-y-2.5">
              {(snakes.activeTurnBuff ||
                (isMyTurn && snakes.currentTurnPlayer?.reversedNextRoll)) && (
                <div className="flex flex-wrap gap-1.5">
                  {snakes.activeTurnBuff === 'double_dice' && (
                    <span
                      className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-md"
                      style={{
                        backgroundColor: 'var(--x-soft)',
                        color: 'var(--x)',
                      }}
                    >
                      <StatusMiniIcon kind="double" size={11} />
                      Dadu 2× aktif di lemparan ini
                    </span>
                  )}
                  {snakes.activeTurnBuff === 'high_roll' && (
                    <span
                      className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-md"
                      style={{
                        backgroundColor: 'var(--x-soft)',
                        color: 'var(--x)',
                      }}
                    >
                      <StatusMiniIcon kind="high" size={11} />
                      Dadu Gacor (4–6) aktif
                    </span>
                  )}
                  {isMyTurn && snakes.currentTurnPlayer?.reversedNextRoll && (
                    <span
                      className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-md"
                      style={{
                        backgroundColor: 'var(--o-soft)',
                        color: 'var(--o)',
                      }}
                    >
                      <StatusMiniIcon kind="reverse" size={11} />
                      Lemparan ini berjalan mundur
                    </span>
                  )}
                </div>
              )}
              <SnakesDice3D
                value={snakes.diceValue}
                rollNonce={snakes.rollNonce}
                disabled={!snakes.canRoll}
                label={rollBtnLabel}
                onRoll={snakes.rollDice}
              />
            </div>
          )}

          {(snakes.mode !== 'online' ||
            (snakes.onlineRoom && snakes.isHost && snakes.phase !== 'lobby')) && (
            <button
              type="button"
              onClick={snakes.resetGame}
              className="btn-ghost-hover w-full min-h-[44px] py-2.5 px-4 rounded-2xl text-sm font-extrabold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--x)]"
              style={{
                backgroundColor: 'var(--surface)',
                border: '1.5px solid var(--line)',
                color: 'var(--ink)',
              }}
            >
              {snakes.phase === 'gameover' ? 'Main Lagi' : 'Mulai Ulang'}
            </button>
          )}
        </div>
      </aside>
    </main>
  );
}
