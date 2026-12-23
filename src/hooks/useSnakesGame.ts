import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applyPowerCard,
  attachDealtCards,
  chooseBotCardAction,
  rollDiceWithBuff,
} from '../engine/snakesCards';
import {
  SNAKES_BOT_NAMES,
  SNAKES_MATCH_DURATION_MS,
  SNAKES_PLAYER_COLORS,
  SNAKES_SAFE_SQUARE,
  computeRankings,
  computeRoundBadges,
  resolveSnakesTurn,
  resolveTimeoutWinner,
} from '../engine/snakesRules';
import { isFirebaseConfigured } from '../network/firebaseClient';
import {
  SnakesRoomClient,
  type SnakesRoomCallbacks,
} from '../network/snakesClient';
import type {
  OnlineStatusTone,
  SnakesActiveTurnBuff,
  SnakesCardEvent,
  SnakesCardId,
  SnakesEndReason,
  SnakesMode,
  SnakesMoveEvent,
  SnakesPhase,
  SnakesPlayerState,
  SnakesRankingEntry,
  SnakesRoomSnapshot,
} from '../types/game';
import { isReducedMotion, resetWinFx, triggerSnakesEndgameFx } from '../ui/fx';

export interface SnakesToastState {
  message: string;
  nonce: number;
}

function buildLocalPlayers(
  mode: 'bot' | 'local',
  count: number,
  viewerId: string,
  viewerNickname: string,
): SnakesPlayerState[] {
  const players: SnakesPlayerState[] = [];
  const baseName = viewerNickname.trim() || 'Kamu';

  if (mode === 'bot') {
    players.push({
      id: viewerId,
      nickname: baseName,
      color: SNAKES_PLAYER_COLORS[0],
      position: SNAKES_SAFE_SQUARE,
      isBot: false,
      connected: true,
      joinedAt: 0,
    });
    for (let i = 0; i < count; i++) {
      players.push({
        id: `bot-${i + 1}`,
        nickname: SNAKES_BOT_NAMES[i] ?? `Bot ${i + 1}`,
        color: SNAKES_PLAYER_COLORS[(i + 1) % SNAKES_PLAYER_COLORS.length],
        position: SNAKES_SAFE_SQUARE,
        isBot: true,
        connected: true,
        joinedAt: i + 1,
      });
    }
  } else {
    for (let i = 0; i < count; i++) {
      players.push({
        id: `local-${i + 1}`,
        nickname: `P${i + 1}`,
        color: SNAKES_PLAYER_COLORS[i % SNAKES_PLAYER_COLORS.length],
        position: SNAKES_SAFE_SQUARE,
        isBot: false,
        connected: true,
        joinedAt: i,
      });
    }
  }
  return attachDealtCards(players);
}

function positionsMapFrom(
  players: readonly SnakesPlayerState[],
): Record<string, number> {
  const map: Record<string, number> = {};
  for (const p of players) map[p.id] = p.position;
  return map;
}

export function useSnakesGame(params: {
  playerId: string;
  nickname: string;
  onNicknamePersist: (value: string) => void;
}) {
  const { playerId, nickname, onNicknamePersist } = params;

  const [mode, setModeState] = useState<SnakesMode>('bot');
  const [botCount, setBotCountState] = useState<1 | 2 | 3>(1);
  const [localPlayerCount, setLocalPlayerCountState] = useState<2 | 3 | 4>(2);

  // Local / Bot state
  const [localPlayers, setLocalPlayers] = useState<SnakesPlayerState[]>(() =>
    buildLocalPlayers('bot', 1, playerId, nickname),
  );
  const [localPhase, setLocalPhase] = useState<SnakesPhase>('playing');
  const [localTurnIndex, setLocalTurnIndex] = useState(0);
  const [localBonusUsed, setLocalBonusUsed] = useState(false);
  const [localActiveTurnBuff, setLocalActiveTurnBuff] =
    useState<SnakesActiveTurnBuff>(null);
  const [localCardUsedThisTurn, setLocalCardUsedThisTurn] = useState(false);
  const [localSwappedTurnsLeft, setLocalSwappedTurnsLeft] = useState(0);
  const [swappedBoardTotalTurns, setSwappedBoardTotalTurns] = useState(0);
  const [localWinnerId, setLocalWinnerId] = useState<string | null>(null);
  const [localRankings, setLocalRankings] = useState<SnakesRankingEntry[]>([]);
  const [localEndsAt, setLocalEndsAt] = useState<number | null>(null);
  const [localEndReason, setLocalEndReason] = useState<SnakesEndReason | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(
    Math.ceil(SNAKES_MATCH_DURATION_MS / 1000),
  );
  const warnedOneMinRef = useRef(false);
  const timeoutHandledRef = useRef(false);

  // Online Firebase state
  const [onlineRoom, setOnlineRoom] = useState<SnakesRoomSnapshot | null>(null);
  const [onlineStatusLabel, setOnlineStatusLabel] = useState(
    isFirebaseConfigured ? 'Siap' : 'Config Belum Diisi',
  );
  const [onlineStatusTone, setOnlineStatusTone] = useState<OnlineStatusTone>(
    isFirebaseConfigured ? 'neutral' : 'amber',
  );

  // Shared animation/display state
  const [displayPositions, setDisplayPositions] = useState<Record<string, number>>(
    () => positionsMapFrom(localPlayers),
  );
  const [diceValue, setDiceValue] = useState(1);
  const [rollNonce, setRollNonce] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const [kickedIds, setKickedIds] = useState<string[]>([]);
  const [jumpingIds, setJumpingIds] = useState<string[]>([]);
  const [highlightedSquare, setHighlightedSquare] = useState<number | null>(null);
  const [boardQuakeNonce, setBoardQuakeNonce] = useState(0);
  const [activeCardFx, setActiveCardFx] = useState<{
    event: SnakesCardEvent;
    nonce: number;
    actorPos: number;
    targetPos: number | null;
    exiting?: boolean;
  } | null>(null);
  const [toast, setToast] = useState<SnakesToastState | null>(null);

  const clientRef = useRef<SnakesRoomClient | null>(null);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cardFxTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cardFxExitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const glideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastNonceRef = useRef(0);
  const cardFxNonceRef = useRef(0);
  const rollIdRef = useRef(0);
  const cardEventIdRef = useRef(0);
  const lastPlayedRollIdRef = useRef(0);
  const lastPlayedCardEventIdRef = useRef(0);
  const displayPositionsRef = useRef<Record<string, number>>({});
  const botTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const animTokenRef = useRef(0);

  useEffect(() => {
    displayPositionsRef.current = displayPositions;
  }, [displayPositions]);

  const clearTimers = useCallback(() => {
    for (const t of timersRef.current) clearTimeout(t);
    timersRef.current = [];
    if (botTimerRef.current) {
      clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
  }, []);

  const showToast = useCallback((message: string) => {
    const nonce = ++toastNonceRef.current;
    setToast({ message, nonce });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => (prev?.nonce === nonce ? null : prev));
    }, 3400);
  }, []);

  useEffect(() => {
    const client = new SnakesRoomClient();
    clientRef.current = client;
    return () => {
      clearTimers();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (cardFxTimerRef.current) clearTimeout(cardFxTimerRef.current);
      if (cardFxExitTimerRef.current) clearTimeout(cardFxExitTimerRef.current);
      if (glideTimerRef.current) clearTimeout(glideTimerRef.current);
      client.dispose();
      clientRef.current = null;
    };
  }, [clearTimers]);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const t = setTimeout(fn, ms);
    timersRef.current.push(t);
  }, []);

  const applyCardVisualEffect = useCallback(
    (
      event: SnakesCardEvent,
      updatedPlayers: SnakesPlayerState[],
      previousPositions?: Record<string, number>,
    ) => {
      showToast(event.summary);
      if (event.cardId === 'board_quake') {
        setBoardQuakeNonce((n) => n + 1);
      }
      if (event.cardId === 'swap_snakes_ladders' && event.swappedTurnsLeft) {
        setSwappedBoardTotalTurns(event.swappedTurnsLeft);
      }

      const actorPos =
        previousPositions?.[event.actorId] ??
        updatedPlayers.find((p) => p.id === event.actorId)?.position ??
        1;
      const targetPos = event.targetId
        ? (previousPositions?.[event.targetId] ??
          updatedPlayers.find((p) => p.id === event.targetId)?.position ??
          null)
        : null;

      const nonce = ++cardFxNonceRef.current;
      setActiveCardFx({ event, nonce, actorPos, targetPos, exiting: false });
      if (cardFxTimerRef.current) clearTimeout(cardFxTimerRef.current);
      if (cardFxExitTimerRef.current) clearTimeout(cardFxExitTimerRef.current);
      cardFxTimerRef.current = setTimeout(() => {
        setActiveCardFx((prev) =>
          prev?.nonce === nonce ? { ...prev, exiting: true } : prev,
        );
        cardFxExitTimerRef.current = setTimeout(() => {
          setActiveCardFx((prev) => (prev?.nonce === nonce ? null : prev));
        }, 200);
      }, 1700);

      if (event.newPositions) {
        const movedIds = Object.keys(event.newPositions);
        if (glideTimerRef.current) clearTimeout(glideTimerRef.current);
        setJumpingIds(movedIds);
        setDisplayPositions(positionsMapFrom(updatedPlayers));
        setHighlightedSquare(null);
        glideTimerRef.current = setTimeout(() => {
          setJumpingIds((prev) => prev.filter((id) => !movedIds.includes(id)));
        }, isReducedMotion() ? 100 : 460);
      }
    },
    [showToast],
  );

  const animateMoveEvent = useCallback(
    (
      event: SnakesMoveEvent,
      finalPlayers: SnakesPlayerState[],
      winnerId: string | null,
      isLocalSingleScreen: boolean,
    ) => {
      const token = ++animTokenRef.current;
      const reduced = isReducedMotion();

      setDiceValue(event.dice);
      setRollNonce((n) => n + 1);
      setKickedIds([]);

      if (reduced) {
        setDisplayPositions(positionsMapFrom(finalPlayers));
        setHighlightedSquare(event.finalPos);
        setIsAnimating(false);
        if (event.skippedPlayers && event.skippedPlayers.length > 0) {
          showToast(`${event.skippedPlayers.join(', ')} dilewati (Beku).`);
        }
        if (event.won && winnerId) {
          const rankings = computeRankings(finalPlayers, winnerId);
          const loserId = rankings[rankings.length - 1]?.playerId;
          triggerSnakesEndgameFx({
            winnerName: event.actorName,
            isLocalMode: isLocalSingleScreen,
            didViewerWin: winnerId === playerId,
            loserCardId: loserId ? `snakes-card-${loserId}` : undefined,
          });
        }
        return;
      }

      setIsAnimating(true);
      const diceDelay = 700;
      const stepMs = event.path.length > 6 ? 165 : 215;

      if (event.movedBackward) {
        schedule(() => {
          if (animTokenRef.current !== token) return;
          showToast(
            event.path.length === 0
              ? `${event.actorName} sudah mentok di petak 1.`
              : `${event.actorName} berjalan mundur ${event.path.length} petak.`,
          );
        }, diceDelay - 140);
      } else if (event.buffApplied === 'double_dice') {
        schedule(() => {
          if (animTokenRef.current !== token) return;
          showToast(
            `Dadu Ganda: ${event.dice} × 2 = ${event.effectiveSteps ?? event.dice * 2} langkah.`,
          );
        }, diceDelay - 140);
      }

      event.path.forEach((sq, idx) => {
        schedule(() => {
          if (animTokenRef.current !== token) return;
          setDisplayPositions((prev) => ({ ...prev, [event.actorId]: sq }));
          setHighlightedSquare(sq);
        }, diceDelay + idx * stepMs);
      });

      let cursor = diceDelay + event.path.length * stepMs;

      if (event.bounced) {
        schedule(() => {
          if (animTokenRef.current !== token) return;
          showToast('Lewat 100! Memantul mundur.');
        }, cursor - 90);
        cursor += 120;
      }

      if (event.shieldBlockedSnake) {
        schedule(() => {
          if (animTokenRef.current !== token) return;
          showToast(`Perisai ${event.actorName} menahan gigitan ular.`);
        }, cursor + 150);
        cursor += 420;
      }

      if (event.jump) {
        const jumpInfo = event.jump;
        schedule(() => {
          if (animTokenRef.current !== token) return;
          setJumpingIds((prev) =>
            prev.includes(event.actorId) ? prev : [...prev, event.actorId],
          );
          setDisplayPositions((prev) => ({
            ...prev,
            [event.actorId]: jumpInfo.to,
          }));
          setHighlightedSquare(jumpInfo.to);
          showToast(
            jumpInfo.kind === 'ladder'
              ? `Naik tangga! ${jumpInfo.from} ke ${jumpInfo.to}`
              : `Kena ular! Turun dari ${jumpInfo.from} ke ${jumpInfo.to}`,
          );
        }, cursor + 210);
        cursor += 210 + 520;
      }

      if (event.shieldBlockedKicks && event.shieldBlockedKicks.length > 0) {
        const shieldNames = event.shieldBlockedKicks.join(', ');
        schedule(() => {
          if (animTokenRef.current !== token) return;
          showToast(`Perisai ${shieldNames} menahan tendangan.`);
        }, cursor + 140);
        cursor += 400;
      }

      if (event.kicked.length > 0) {
        const names = event.kicked.map((k) => k.nickname).join(', ');
        const ids = event.kicked.map((k) => k.id);
        schedule(() => {
          if (animTokenRef.current !== token) return;
          setKickedIds(ids);
          setDisplayPositions((prev) => {
            const next = { ...prev };
            for (const id of ids) next[id] = SNAKES_SAFE_SQUARE;
            return next;
          });
          showToast(`${names} ditendang balik ke petak 1!`);
        }, cursor + 180);
        cursor += 180 + 490;
      }

      schedule(() => {
        if (animTokenRef.current !== token) return;
        setDisplayPositions(positionsMapFrom(finalPlayers));
        setIsAnimating(false);
        setKickedIds([]);
        setJumpingIds([]);

        if (event.skippedPlayers && event.skippedPlayers.length > 0) {
          showToast(`${event.skippedPlayers.join(', ')} dilewati (Beku).`);
        } else if (event.extraTurn && !event.won) {
          showToast(`Dapat 6! ${event.actorName} jalan 1× lagi.`);
        }

        if (event.won && winnerId) {
          const rankings = computeRankings(finalPlayers, winnerId);
          const loserId = rankings[rankings.length - 1]?.playerId;
          triggerSnakesEndgameFx({
            winnerName: event.actorName,
            isLocalMode: isLocalSingleScreen,
            didViewerWin: winnerId === playerId,
            loserCardId: loserId ? `snakes-card-${loserId}` : undefined,
          });
        }
      }, cursor + 220);
    },
    [playerId, schedule, showToast],
  );

  const resetLocalSession = useCallback(
    (nextMode: 'bot' | 'local', count: number) => {
      clearTimers();
      animTokenRef.current += 1;
      resetWinFx();
      const fresh = buildLocalPlayers(nextMode, count, playerId, nickname);
      setLocalPlayers(fresh);
      setLocalPhase('playing');
      setLocalTurnIndex(0);
      setLocalBonusUsed(false);
      setLocalActiveTurnBuff(null);
      setLocalCardUsedThisTurn(false);
      setLocalSwappedTurnsLeft(0);
      setSwappedBoardTotalTurns(0);
      setActiveCardFx(null);
      if (cardFxTimerRef.current) clearTimeout(cardFxTimerRef.current);
      if (cardFxExitTimerRef.current) clearTimeout(cardFxExitTimerRef.current);
      if (glideTimerRef.current) clearTimeout(glideTimerRef.current);
      setJumpingIds([]);
      setLocalWinnerId(null);
      setLocalRankings([]);
      setLocalEndsAt(null);
      setLocalEndReason(null);
      setSecondsLeft(Math.ceil(SNAKES_MATCH_DURATION_MS / 1000));
      warnedOneMinRef.current = false;
      timeoutHandledRef.current = false;
      setDisplayPositions(positionsMapFrom(fresh));
      setHighlightedSquare(null);
      setKickedIds([]);
      setIsAnimating(false);
      lastPlayedRollIdRef.current = 0;
      lastPlayedCardEventIdRef.current = 0;
    },
    [clearTimers, nickname, playerId],
  );

  const setMode = useCallback(
    (nextMode: SnakesMode) => {
      if (mode === 'online' && nextMode !== 'online' && onlineRoom) {
        void clientRef.current?.leaveRoom();
        setOnlineRoom(null);
      }
      setModeState(nextMode);
      resetWinFx();
      if (nextMode === 'bot') {
        resetLocalSession('bot', botCount);
      } else if (nextMode === 'local') {
        resetLocalSession('local', localPlayerCount);
      } else {
        clearTimers();
        setIsAnimating(false);
      }
    },
    [botCount, clearTimers, localPlayerCount, mode, onlineRoom, resetLocalSession],
  );

  const setBotCount = useCallback(
    (count: 1 | 2 | 3) => {
      setBotCountState(count);
      if (mode === 'bot') resetLocalSession('bot', count);
    },
    [mode, resetLocalSession],
  );

  const setLocalPlayerCount = useCallback(
    (count: 2 | 3 | 4) => {
      setLocalPlayerCountState(count);
      if (mode === 'local') resetLocalSession('local', count);
    },
    [mode, resetLocalSession],
  );

  const executeLocalCard = useCallback(
    (cardId: SnakesCardId, targetPlayerId?: string | null): boolean => {
      if (localPhase !== 'playing' || isAnimating) return false;
      if (localEndsAt === null) {
        setLocalEndsAt(Date.now() + SNAKES_MATCH_DURATION_MS);
      }
      const nextEventId = ++cardEventIdRef.current;
      const result = applyPowerCard({
        players: localPlayers,
        turnIndex: localTurnIndex,
        cardId,
        targetPlayerId: targetPlayerId ?? null,
        activeTurnBuff: localActiveTurnBuff,
        cardUsedThisTurn: localCardUsedThisTurn,
        bonusRollUsed: localBonusUsed,
        swappedBoardTurnsLeft: localSwappedTurnsLeft,
        eventId: nextEventId,
      });

      if (!result.ok) {
        showToast(result.reason);
        return false;
      }

      const previousPositions = positionsMapFrom(localPlayers);
      setLocalPlayers(result.players);
      setLocalActiveTurnBuff(result.activeTurnBuff);
      setLocalCardUsedThisTurn(true);
      setLocalSwappedTurnsLeft(result.swappedBoardTurnsLeft);
      applyCardVisualEffect(result.event, result.players, previousPositions);
      return true;
    },
    [
      applyCardVisualEffect,
      isAnimating,
      localActiveTurnBuff,
      localBonusUsed,
      localCardUsedThisTurn,
      localEndsAt,
      localPhase,
      localPlayers,
      localSwappedTurnsLeft,
      localTurnIndex,
      showToast,
    ],
  );

  const executeLocalTurn = useCallback(() => {
    if (localPhase !== 'playing' || isAnimating || localPlayers.length === 0) return;
    if (localEndsAt === null) {
      setLocalEndsAt(Date.now() + SNAKES_MATCH_DURATION_MS);
    }
    const dice = rollDiceWithBuff(localActiveTurnBuff);
    const nextRollId = ++rollIdRef.current;
    const result = resolveSnakesTurn({
      players: localPlayers,
      turnIndex: localTurnIndex,
      dice,
      bonusRollUsed: localBonusUsed,
      rollId: nextRollId,
      activeTurnBuff: localActiveTurnBuff,
      swappedBoardTurnsLeft: localSwappedTurnsLeft,
    });

    setLocalPlayers(result.players);
    setLocalTurnIndex(result.nextTurnIndex);
    setLocalBonusUsed(result.nextBonusRollUsed);
    setLocalActiveTurnBuff(result.nextActiveTurnBuff);
    setLocalCardUsedThisTurn(result.nextCardUsedThisTurn);
    setLocalSwappedTurnsLeft(result.nextSwappedBoardTurnsLeft);
    if (result.winnerId) {
      setLocalPhase('gameover');
      setLocalWinnerId(result.winnerId);
      setLocalEndReason('finish');
      setLocalRankings(result.rankings);
    }

    animateMoveEvent(
      result.event,
      result.players,
      result.winnerId,
      mode === 'local',
    );
  }, [
    animateMoveEvent,
    isAnimating,
    localActiveTurnBuff,
    localBonusUsed,
    localEndsAt,
    localPhase,
    localPlayers,
    localSwappedTurnsLeft,
    localTurnIndex,
    mode,
  ]);

  // Bot auto-turn scheduler (plays Power-Up Card first if useful, then rolls dice)
  const isTimeUp = secondsLeft <= 0;
  useEffect(() => {
    if (mode !== 'bot' || localPhase !== 'playing' || isAnimating || isTimeUp) return;
    const current = localPlayers[localTurnIndex];
    if (!current || !current.isBot) return;

    const botCardDecision = chooseBotCardAction({
      players: localPlayers,
      turnIndex: localTurnIndex,
      cardUsedThisTurn: localCardUsedThisTurn,
      bonusRollUsed: localBonusUsed,
      swappedBoardTurnsLeft: localSwappedTurnsLeft,
    });

    const delayMs = isReducedMotion()
      ? 220
      : localCardUsedThisTurn
        ? 880
        : 420;

    botTimerRef.current = setTimeout(() => {
      if (botCardDecision) {
        const played = executeLocalCard(
          botCardDecision.cardId,
          botCardDecision.targetPlayerId,
        );
        if (played) return;
      }
      executeLocalTurn();
    }, delayMs);

    return () => {
      if (botTimerRef.current) {
        clearTimeout(botTimerRef.current);
        botTimerRef.current = null;
      }
    };
  }, [
    executeLocalCard,
    executeLocalTurn,
    isAnimating,
    isTimeUp,
    localBonusUsed,
    localCardUsedThisTurn,
    localPhase,
    localPlayers,
    localSwappedTurnsLeft,
    localTurnIndex,
    mode,
  ]);

  // Countdown 7-minute timer (works for Bot, Local, and Online synced via endsAt)
  const activePhaseForTimer: SnakesPhase =
    mode === 'online' ? (onlineRoom?.phase ?? 'lobby') : localPhase;
  const activeEndsAt = mode === 'online' ? (onlineRoom?.endsAt ?? null) : localEndsAt;

  useEffect(() => {
    if (activePhaseForTimer !== 'playing' || !activeEndsAt) return;

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((activeEndsAt - Date.now()) / 1000));
      setSecondsLeft(remaining);

      if (remaining > 0 && remaining <= 60 && !warnedOneMinRef.current) {
        warnedOneMinRef.current = true;
        showToast('1 menit terakhir! Kejar petak tertinggi.');
      }

      if (remaining === 0 && !isAnimating && !timeoutHandledRef.current) {
        timeoutHandledRef.current = true;
        if (mode === 'online') {
          void clientRef.current?.finishByTimeout();
        } else {
          const { winnerId: wId, rankings: r } = resolveTimeoutWinner(localPlayers);
          setLocalPhase('gameover');
          setLocalWinnerId(wId);
          setLocalEndReason('timeout');
          setLocalRankings(r);
          const winnerName = r[0]?.nickname ?? 'Pemain';
          const loserId = r[r.length - 1]?.playerId;
          triggerSnakesEndgameFx({
            winnerName,
            isLocalMode: mode === 'local',
            didViewerWin: wId === playerId,
            loserCardId: loserId ? `snakes-card-${loserId}` : undefined,
            endReason: 'timeout',
          });
        }
      }
    };

    tick();
    const id = setInterval(tick, 400);
    return () => clearInterval(id);
  }, [activeEndsAt, activePhaseForTimer, isAnimating, localPlayers, mode, playerId, showToast]);

  const buildCallbacks = useCallback(
    (): SnakesRoomCallbacks => ({
      onStatusChange: (label, tone) => {
        setOnlineStatusLabel(label);
        setOnlineStatusTone(tone);
      },
      onRoomUpdate: (snapshot) => {
        setOnlineRoom(snapshot);
        if (snapshot.phase === 'lobby') {
          lastPlayedRollIdRef.current = 0;
          lastPlayedCardEventIdRef.current = 0;
          setDisplayPositions(positionsMapFrom(snapshot.players));
          setHighlightedSquare(null);
          setIsAnimating(false);
          return;
        }
        if (
          snapshot.lastCardEvent &&
          snapshot.lastCardEvent.eventId > lastPlayedCardEventIdRef.current
        ) {
          lastPlayedCardEventIdRef.current = snapshot.lastCardEvent.eventId;
          applyCardVisualEffect(
            snapshot.lastCardEvent,
            snapshot.players,
            displayPositionsRef.current,
          );
        }
        if (!snapshot.lastEvent) {
          lastPlayedRollIdRef.current = 0;
          if (!snapshot.lastCardEvent) {
            lastPlayedCardEventIdRef.current = 0;
            setDisplayPositions(positionsMapFrom(snapshot.players));
            setHighlightedSquare(null);
          }
          setIsAnimating(false);
          if (snapshot.phase === 'playing') {
            warnedOneMinRef.current = false;
            timeoutHandledRef.current = false;
            if (!snapshot.endsAt) {
              setSecondsLeft(Math.ceil(SNAKES_MATCH_DURATION_MS / 1000));
            }
            resetWinFx();
          }
          return;
        }
        if (snapshot.phase === 'gameover' && snapshot.endReason === 'timeout' && snapshot.winnerId) {
          const winner = snapshot.rankings[0];
          triggerSnakesEndgameFx({
            winnerName: winner?.nickname ?? 'Pemain',
            isLocalMode: false,
            didViewerWin: snapshot.winnerId === playerId,
            endReason: 'timeout',
          });
        }
        if (snapshot.lastEvent.rollId > lastPlayedRollIdRef.current) {
          lastPlayedRollIdRef.current = snapshot.lastEvent.rollId;
          animateMoveEvent(
            snapshot.lastEvent,
            snapshot.players,
            snapshot.winnerId,
            false,
          );
        }
      },
      onRoomClosed: () => {
        setOnlineRoom(null);
        showToast('Room Ular Tangga ditutup.');
      },
      onToast: showToast,
    }),
    [animateMoveEvent, applyCardVisualEffect, playerId, showToast],
  );

  const createOnlineRoom = useCallback(
    async (rawNickname: string) => {
      onNicknamePersist(rawNickname);
      resetWinFx();
      await clientRef.current?.createRoom(playerId, rawNickname, buildCallbacks());
    },
    [buildCallbacks, onNicknamePersist, playerId],
  );

  const joinOnlineRoom = useCallback(
    async (code: string, rawNickname: string) => {
      onNicknamePersist(rawNickname);
      resetWinFx();
      await clientRef.current?.joinRoom(
        code,
        playerId,
        rawNickname,
        buildCallbacks(),
      );
    },
    [buildCallbacks, onNicknamePersist, playerId],
  );

  const startOnlineGame = useCallback(async () => {
    resetWinFx();
    await clientRef.current?.startGame();
  }, []);

  const playCard = useCallback(
    (cardId: SnakesCardId, targetPlayerId?: string | null) => {
      if (isAnimating) return;
      if (mode === 'online') {
        void clientRef.current?.playCard(cardId, targetPlayerId);
        return;
      }
      const current = localPlayers[localTurnIndex];
      if (mode === 'bot' && current?.isBot) return;
      executeLocalCard(cardId, targetPlayerId);
    },
    [executeLocalCard, isAnimating, localPlayers, localTurnIndex, mode],
  );

  const rollDice = useCallback(() => {
    if (isAnimating) return;
    if (mode === 'online') {
      void clientRef.current?.rollDice();
      return;
    }
    const current = localPlayers[localTurnIndex];
    if (mode === 'bot' && current?.isBot) return;
    executeLocalTurn();
  }, [executeLocalTurn, isAnimating, localPlayers, localTurnIndex, mode]);

  const resetGame = useCallback(() => {
    resetWinFx();
    if (mode === 'online') {
      void clientRef.current?.rematch();
    } else if (mode === 'bot') {
      resetLocalSession('bot', botCount);
    } else {
      resetLocalSession('local', localPlayerCount);
    }
  }, [botCount, localPlayerCount, mode, resetLocalSession]);

  const leaveOnlineRoom = useCallback(async () => {
    await clientRef.current?.leaveRoom();
    setOnlineRoom(null);
    setOnlineStatusLabel(isFirebaseConfigured ? 'Siap' : 'Config Belum Diisi');
    setOnlineStatusTone(isFirebaseConfigured ? 'neutral' : 'amber');
    resetWinFx();
  }, []);

  // Unified derived view state
  const players = mode === 'online' ? (onlineRoom?.players ?? []) : localPlayers;
  const phase: SnakesPhase =
    mode === 'online' ? (onlineRoom?.phase ?? 'lobby') : localPhase;
  const turnIndex =
    mode === 'online' ? (onlineRoom?.turnIndex ?? 0) : localTurnIndex;
  const currentTurnPlayer = players[turnIndex] ?? null;
  const winnerId = mode === 'online' ? (onlineRoom?.winnerId ?? null) : localWinnerId;
  const rankings =
    mode === 'online' ? (onlineRoom?.rankings ?? []) : localRankings;
  const endReason: SnakesEndReason | null =
    mode === 'online' ? (onlineRoom?.endReason ?? null) : localEndReason;
  const badges =
    phase === 'gameover' ? computeRoundBadges(players, winnerId, endReason) : [];
  const bonusRollUsed =
    mode === 'online' ? Boolean(onlineRoom?.bonusRollUsed) : localBonusUsed;
  const activeTurnBuff: SnakesActiveTurnBuff =
    mode === 'online'
      ? (onlineRoom?.activeTurnBuff ?? null)
      : localActiveTurnBuff;
  const cardUsedThisTurn =
    mode === 'online'
      ? Boolean(onlineRoom?.cardUsedThisTurn)
      : localCardUsedThisTurn;
  const swappedBoardTurnsLeft =
    mode === 'online'
      ? (onlineRoom?.swappedBoardTurnsLeft ?? 0)
      : localSwappedTurnsLeft;
  const isBoardSwapped = swappedBoardTurnsLeft > 0;
  const swappedBoardMaxTurns = Math.max(
    swappedBoardTotalTurns,
    swappedBoardTurnsLeft,
    players.filter((p) => p.connected).length || 1,
  );
  const isHost =
    mode === 'online' ? onlineRoom?.hostId === playerId : true;
  const canRoll =
    phase === 'playing' &&
    !isAnimating &&
    secondsLeft > 0 &&
    Boolean(currentTurnPlayer) &&
    (mode === 'local' ||
      (mode === 'bot' && !currentTurnPlayer?.isBot) ||
      (mode === 'online' && currentTurnPlayer?.id === playerId));
  const canUseCard = canRoll && !cardUsedThisTurn && !bonusRollUsed;
  const myCards =
    mode === 'local'
      ? (currentTurnPlayer?.cards ?? [])
      : (players.find((p) => p.id === playerId)?.cards ?? []);

  return {
    mode,
    setMode,
    botCount,
    setBotCount,
    localPlayerCount,
    setLocalPlayerCount,
    players,
    phase,
    turnIndex,
    currentTurnPlayer,
    winnerId,
    rankings,
    badges,
    endReason,
    secondsLeft,
    isHost,
    canRoll,
    canUseCard,
    bonusRollUsed,
    activeTurnBuff,
    cardUsedThisTurn,
    swappedBoardTurnsLeft,
    swappedBoardMaxTurns,
    isBoardSwapped,
    boardQuakeNonce,
    activeCardFx,
    myCards,
    displayPositions,
    diceValue,
    rollNonce,
    isAnimating,
    kickedIds,
    jumpingIds,
    highlightedSquare,
    toast,
    onlineRoom,
    onlineStatusLabel,
    onlineStatusTone,
    createOnlineRoom,
    joinOnlineRoom,
    startOnlineGame,
    leaveOnlineRoom,
    playCard,
    rollDice,
    resetGame,
  };
}
