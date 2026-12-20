import { useCallback, useEffect, useRef, useState } from 'react';
import { ABC_MIN_PLAYERS } from '../engine/abcRules';
import { AbcRoomClient, type AbcRoomCallbacks } from '../network/abcClient';
import { isFirebaseConfigured } from '../network/firebaseClient';
import type {
  AbcCategoryMode,
  AbcRoomSnapshot,
  OnlineStatusTone,
} from '../types/game';
import { resetWinFx, triggerAbcEndgameFx } from '../ui/fx';

export interface AbcToastState {
  message: string;
  nonce: number;
}

export function useAbcGame(params: {
  playerId: string;
  nickname: string;
  onNicknamePersist: (value: string) => void;
}) {
  const { playerId, nickname, onNicknamePersist } = params;
  const [room, setRoom] = useState<AbcRoomSnapshot | null>(null);
  const [statusLabel, setStatusLabel] = useState(
    isFirebaseConfigured ? 'Siap' : 'Config Belum Diisi',
  );
  const [statusTone, setStatusTone] = useState<OnlineStatusTone>(
    isFirebaseConfigured ? 'neutral' : 'amber',
  );
  const [toast, setToast] = useState<AbcToastState | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  const clientRef = useRef<AbcRoomClient | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nonceRef = useRef(0);
  const advancingKeyRef = useRef<string | null>(null);

  const showToast = useCallback((message: string) => {
    const nonce = ++nonceRef.current;
    setToast({ message, nonce });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => (prev?.nonce === nonce ? null : prev));
    }, 2800);
  }, []);

  useEffect(() => {
    const client = new AbcRoomClient();
    clientRef.current = client;
    return () => {
      client.dispose();
      clientRef.current = null;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const buildCallbacks = useCallback(
    (): AbcRoomCallbacks => ({
      onStatusChange: (label, tone) => {
        setStatusLabel(label);
        setStatusTone(tone);
      },
      onRoomUpdate: (snapshot) => {
        setRoom(snapshot);
        if (snapshot.phase !== 'gameover') {
          resetWinFx();
        }
      },
      onRoomClosed: (code) => {
        showToast(`Room ABC ${code} telah ditutup.`);
        void clientRef.current?.leaveRoom();
        setRoom(null);
        setStatusLabel('Siap');
        setStatusTone('neutral');
      },
      onToast: showToast,
    }),
    [showToast],
  );

  // Countdown timer lokal
  useEffect(() => {
    if (!room?.phaseEndsAt) {
      setSecondsLeft(0);
      return;
    }
    const updateClock = () => {
      const diff = Math.max(0, Math.ceil((room.phaseEndsAt! - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    updateClock();
    const id = setInterval(updateClock, 200);
    return () => clearInterval(id);
  }, [room?.phaseEndsAt]);

  // Host auto-advance saat semua pemain hidup submit ATAU timer habis
  useEffect(() => {
    if (!room || room.hostId !== playerId) return;
    if (room.phase !== 'fingers' && room.phase !== 'answering') {
      advancingKeyRef.current = null;
      return;
    }

    const phaseKey = `${room.roomCode}:${room.roundNumber}:${room.phase}`;
    const alivePlayers = room.players.filter((p) => p.connected && p.lives > 0);
    const allSubmitted =
      alivePlayers.length > 0 &&
      (room.phase === 'fingers'
        ? alivePlayers.every((p) => p.fingerChoice !== null)
        : alivePlayers.every((p) => p.answer !== null));

    const triggerAdvance = () => {
      if (advancingKeyRef.current === phaseKey) return;
      advancingKeyRef.current = phaseKey;
      if (room.phase === 'fingers') {
        void clientRef.current?.advanceToAnswering(room);
      } else {
        void clientRef.current?.advanceToReveal(room);
      }
    };

    if (allSubmitted) {
      const quickTimer = setTimeout(triggerAdvance, 350);
      return () => clearTimeout(quickTimer);
    }

    if (room.phaseEndsAt) {
      const remainingMs = Math.max(0, room.phaseEndsAt - Date.now());
      const deadlineTimer = setTimeout(triggerAdvance, remainingMs + 150);
      return () => clearTimeout(deadlineTimer);
    }
  }, [room, playerId]);

  // Efek menang / kalah saat gameover
  useEffect(() => {
    if (!room || room.phase !== 'gameover') return;
    const isWinner = room.winnerIds.includes(playerId);
    const winnerPlayer =
      room.winnerIds.length === 1
        ? room.players.find((p) => p.id === room.winnerIds[0])
        : null;
    triggerAbcEndgameFx(isWinner, winnerPlayer?.nickname ?? null);
  }, [room, playerId]);

  const createRoom = useCallback(async () => {
    const result = await clientRef.current?.createRoom(
      playerId,
      nickname,
      buildCallbacks(),
    );
    if (result) {
      onNicknamePersist(result.nickname);
    }
  }, [buildCallbacks, nickname, onNicknamePersist, playerId]);

  const joinRoom = useCallback(
    async (code: string) => {
      const result = await clientRef.current?.joinRoom(
        code,
        playerId,
        nickname,
        buildCallbacks(),
      );
      if (result) {
        onNicknamePersist(result.nickname);
      }
    },
    [buildCallbacks, nickname, onNicknamePersist, playerId],
  );

  const leaveRoom = useCallback(async () => {
    await clientRef.current?.leaveRoom();
    resetWinFx();
    setRoom(null);
    setStatusLabel('Siap');
    setStatusTone('neutral');
    showToast('Kamu keluar dari room ABC 5 Dasar.');
  }, [showToast]);

  const setCategoryMode = useCallback(async (mode: AbcCategoryMode) => {
    await clientRef.current?.setCategoryMode(mode);
  }, []);

  const startMatch = useCallback(async () => {
    if (!room) return;
    const connectedCount = room.players.filter((p) => p.connected).length;
    if (connectedCount < ABC_MIN_PLAYERS) {
      showToast(`Minimal ${ABC_MIN_PLAYERS} pemain untuk mulai.`);
      return;
    }
    await clientRef.current?.startRound(room, { resetMatch: true });
  }, [room, showToast]);

  const nextRound = useCallback(async () => {
    if (!room) return;
    await clientRef.current?.startRound(room, { resetMatch: false });
  }, [room]);

  const resetToLobby = useCallback(async () => {
    if (!room) return;
    await clientRef.current?.resetToLobby(room);
  }, [room]);

  const submitFingers = useCallback(async (fingers: number) => {
    await clientRef.current?.submitFingers(fingers);
  }, []);

  const submitAnswer = useCallback(async (answer: string) => {
    await clientRef.current?.submitAnswer(answer);
  }, []);

  const copyRoomCode = useCallback(() => {
    if (!room?.roomCode) return;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(room.roomCode).then(() => {
        showToast(`Kode room ${room.roomCode} disalin!`);
      });
    } else {
      showToast(`Kode room: ${room.roomCode}`);
    }
  }, [room?.roomCode, showToast]);

  return {
    room,
    statusLabel,
    statusTone,
    toast,
    secondsLeft,
    isHost: Boolean(room && room.hostId === playerId),
    me: room?.players.find((p) => p.id === playerId) ?? null,
    createRoom,
    joinRoom,
    leaveRoom,
    setCategoryMode,
    startMatch,
    nextRound,
    resetToLobby,
    submitFingers,
    submitAnswer,
    copyRoomCode,
  };
}
