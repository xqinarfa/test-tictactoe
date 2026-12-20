import {
  get,
  onDisconnect,
  onValue,
  ref,
  serverTimestamp,
  set,
  update,
  type Unsubscribe,
} from 'firebase/database';
import {
  ABC_ANSWER_SECONDS,
  ABC_FINGERS_SECONDS,
  ABC_INITIAL_LIVES,
  ABC_MAX_FINGERS,
  ABC_MAX_PLAYERS,
  ABC_MIN_FINGERS,
  ABC_MIN_PLAYERS,
  evaluateAbcRound,
  getAvailableLetters,
  pickAnchorLetter,
  pickCategoryForRound,
  resolveTargetLetter,
} from '../engine/abcRules';
import type {
  AbcAnswerOutcome,
  AbcCategoryId,
  AbcCategoryMode,
  AbcPhase,
  AbcPlayerState,
  AbcRoomSnapshot,
  OnlineStatusTone,
} from '../types/game';
import {
  NICKNAME_MAX_LENGTH,
  NICKNAME_MIN_LENGTH,
  generateFourLetterCode,
  getFirebaseDb,
  isFirebaseConfigured,
  sanitizeNickname,
  validateNickname,
} from './firebaseClient';

export interface AbcRoomCallbacks {
  onStatusChange: (label: string, tone: OnlineStatusTone) => void;
  onRoomUpdate: (snapshot: AbcRoomSnapshot) => void;
  onRoomClosed: (roomCode: string) => void;
  onToast: (message: string) => void;
}

interface RawAbcPlayer {
  id?: string;
  nickname?: string;
  lives?: number;
  connected?: boolean;
  joinedAt?: number;
  fingerChoice?: number | null;
  answer?: string | null;
  lastRoundOutcome?: AbcAnswerOutcome | null;
}

interface RawAbcRoom {
  roomCode?: string;
  hostId?: string;
  phase?: AbcPhase;
  selectedCategoryMode?: AbcCategoryMode;
  roundNumber?: number;
  currentCategory?: AbcCategoryId;
  anchorLetter?: string;
  targetLetter?: string | null;
  totalFingers?: number | null;
  usedLetters?: unknown;
  phaseEndsAt?: number | null;
  winnerIds?: unknown;
  players?: Record<string, RawAbcPlayer>;
}

const VALID_CATEGORIES = new Set<AbcCategoryId>([
  'buah',
  'hewan',
  'negara',
  'kota',
  'makanan',
  'benda',
]);

function parseCategory(value: unknown): AbcCategoryId {
  return typeof value === 'string' && VALID_CATEGORIES.has(value as AbcCategoryId)
    ? (value as AbcCategoryId)
    : 'buah';
}

function parsePhase(value: unknown): AbcPhase {
  if (
    value === 'lobby' ||
    value === 'fingers' ||
    value === 'answering' ||
    value === 'reveal' ||
    value === 'gameover'
  ) {
    return value;
  }
  return 'lobby';
}

function parsePlayers(raw: RawAbcRoom['players']): AbcPlayerState[] {
  if (!raw || typeof raw !== 'object') return [];
  return Object.entries(raw)
    .map(([id, p]) => ({
      id: p?.id || id,
      nickname: sanitizeNickname(p?.nickname ?? '') || 'Pemain',
      lives: Math.max(0, Number(p?.lives ?? ABC_INITIAL_LIVES) || 0),
      connected: Boolean(p?.connected),
      joinedAt: Number(p?.joinedAt ?? 0) || 0,
      fingerChoice:
        typeof p?.fingerChoice === 'number' &&
        p.fingerChoice >= ABC_MIN_FINGERS &&
        p.fingerChoice <= ABC_MAX_FINGERS
          ? p.fingerChoice
          : null,
      answer: typeof p?.answer === 'string' ? p.answer : null,
      lastRoundOutcome:
        p?.lastRoundOutcome === 'correct' ||
        p?.lastRoundOutcome === 'wrong' ||
        p?.lastRoundOutcome === 'empty'
          ? p.lastRoundOutcome
          : null,
    }))
    .sort((a, b) => a.joinedAt - b.joinedAt);
}

export class AbcRoomClient {
  private unsubscribe: Unsubscribe | null = null;
  private roomCode: string | null = null;
  private playerId: string | null = null;

  private clearSubscription(): void {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
  }

  private subscribe(
    code: string,
    myPlayerId: string,
    callbacks: AbcRoomCallbacks,
  ): void {
    this.clearSubscription();
    const db = getFirebaseDb();
    const roomRef = ref(db, `abcRooms/${code}`);

    this.unsubscribe = onValue(
      roomRef,
      (snapshot) => {
        const data = snapshot.val() as RawAbcRoom | null;
        if (!data) {
          callbacks.onRoomClosed(code);
          return;
        }

        const players = parsePlayers(data.players);
        const connectedPlayers = players.filter((p) => p.connected);
        let hostId = data.hostId || connectedPlayers[0]?.id || '';

        // Migrasi Host otomatis jika Host lama disconnect
        const hostStillConnected = connectedPlayers.some((p) => p.id === hostId);
        if (!hostStillConnected && connectedPlayers.length > 0) {
          const nextHost = connectedPlayers[0];
          hostId = nextHost.id;
          if (nextHost.id === myPlayerId) {
            void update(roomRef, { hostId: nextHost.id }).catch(() => {});
          }
        }

        const phase = parsePhase(data.phase);
        const categoryMode: AbcCategoryMode =
          data.selectedCategoryMode === 'random'
            ? 'random'
            : parseCategory(data.selectedCategoryMode);

        callbacks.onStatusChange(
          phase === 'lobby'
            ? `${connectedPlayers.length}/${ABC_MAX_PLAYERS} Pemain`
            : `Ronde ${Math.max(1, Number(data.roundNumber ?? 1) || 1)} (Live)`,
          connectedPlayers.length >= ABC_MIN_PLAYERS ? 'emerald' : 'amber',
        );

        callbacks.onRoomUpdate({
          roomCode: code,
          hostId,
          phase,
          selectedCategoryMode: categoryMode,
          roundNumber: Math.max(0, Number(data.roundNumber ?? 0) || 0),
          currentCategory: parseCategory(data.currentCategory),
          anchorLetter:
            typeof data.anchorLetter === 'string' && data.anchorLetter.length > 0
              ? data.anchorLetter.toUpperCase()
              : 'A',
          targetLetter:
            typeof data.targetLetter === 'string' && data.targetLetter.length > 0
              ? data.targetLetter.toUpperCase()
              : null,
          totalFingers:
            typeof data.totalFingers === 'number' ? data.totalFingers : null,
          usedLetters: Array.isArray(data.usedLetters)
            ? data.usedLetters.filter((x): x is string => typeof x === 'string')
            : [],
          phaseEndsAt:
            typeof data.phaseEndsAt === 'number' ? data.phaseEndsAt : null,
          winnerIds: Array.isArray(data.winnerIds)
            ? data.winnerIds.filter((x): x is string => typeof x === 'string')
            : [],
          players,
        });
      },
      (err) => {
        console.error('Firebase ABC onValue error:', err);
        callbacks.onStatusChange('Error Koneksi', 'rose');
        callbacks.onToast('Gagal membaca data room ABC 5 Dasar.');
      },
    );
  }

  async createRoom(
    playerId: string,
    rawNickname: string,
    callbacks: AbcRoomCallbacks,
  ): Promise<{ roomCode: string; nickname: string } | null> {
    if (!isFirebaseConfigured) {
      callbacks.onToast('Konfigurasi Firebase belum diisi.');
      return null;
    }
    const nickname = validateNickname(rawNickname);
    if (!nickname) {
      callbacks.onToast(
        `Nickname wajib diisi (${NICKNAME_MIN_LENGTH}–${NICKNAME_MAX_LENGTH} karakter).`,
      );
      return null;
    }

    await this.leaveRoom();
    callbacks.onStatusChange('Membuat Room...', 'amber');
    const db = getFirebaseDb();
    let code = generateFourLetterCode();

    try {
      for (let attempt = 0; attempt < 5; attempt++) {
        const existing = await get(ref(db, `abcRooms/${code}`));
        if (!existing.exists()) break;
        code = generateFourLetterCode();
      }

      await set(ref(db, `abcRooms/${code}`), {
        roomCode: code,
        hostId: playerId,
        phase: 'lobby',
        selectedCategoryMode: 'random',
        roundNumber: 0,
        currentCategory: 'buah',
        anchorLetter: 'A',
        targetLetter: null,
        totalFingers: null,
        usedLetters: [],
        phaseEndsAt: null,
        winnerIds: [],
        players: {
          [playerId]: {
            id: playerId,
            nickname,
            lives: ABC_INITIAL_LIVES,
            connected: true,
            joinedAt: Date.now(),
            fingerChoice: null,
            answer: null,
            lastRoundOutcome: null,
          },
        },
        updatedAt: serverTimestamp(),
      });

      onDisconnect(ref(db, `abcRooms/${code}/players/${playerId}/connected`)).set(
        false,
      );

      this.roomCode = code;
      this.playerId = playerId;
      this.subscribe(code, playerId, callbacks);
      callbacks.onToast(`Room ABC ${code} dibuat! Ajak 1–5 teman bergabung.`);
      return { roomCode: code, nickname };
    } catch (err) {
      console.error('Gagal membuat room ABC:', err);
      callbacks.onStatusChange('Error Firebase', 'rose');
      callbacks.onToast('Gagal membuat room. Pastikan rules Firebase mengizinkan node abcRooms.');
      return null;
    }
  }

  async joinRoom(
    rawCode: string,
    playerId: string,
    rawNickname: string,
    callbacks: AbcRoomCallbacks,
  ): Promise<{ roomCode: string; nickname: string } | null> {
    if (!isFirebaseConfigured) {
      callbacks.onToast('Konfigurasi Firebase belum diisi.');
      return null;
    }
    const nickname = validateNickname(rawNickname);
    if (!nickname) {
      callbacks.onToast(
        `Nickname wajib diisi (${NICKNAME_MIN_LENGTH}–${NICKNAME_MAX_LENGTH} karakter).`,
      );
      return null;
    }
    const code = rawCode.trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(code)) {
      callbacks.onToast('Masukkan kode room 4 huruf (contoh: ABCD).');
      return null;
    }

    await this.leaveRoom();
    callbacks.onStatusChange('Menghubungkan...', 'amber');
    const db = getFirebaseDb();

    try {
      const snapshot = await get(ref(db, `abcRooms/${code}`));
      if (!snapshot.exists()) {
        callbacks.onStatusChange('Siap', 'neutral');
        callbacks.onToast(`Room ABC "${code}" tidak ditemukan.`);
        return null;
      }

      const data = snapshot.val() as RawAbcRoom;
      const players = parsePlayers(data.players);
      const existingMe = players.find((p) => p.id === playerId);
      const connectedCount = players.filter((p) => p.connected).length;

      if (!existingMe) {
        if (connectedCount >= ABC_MAX_PLAYERS) {
          callbacks.onStatusChange('Siap', 'neutral');
          callbacks.onToast(`Room "${code}" sudah penuh (maks ${ABC_MAX_PLAYERS} pemain).`);
          return null;
        }
        if (parsePhase(data.phase) !== 'lobby') {
          callbacks.onStatusChange('Siap', 'neutral');
          callbacks.onToast(`Room "${code}" sedang bermain. Tunggu ronde selesai.`);
          return null;
        }
      }

      await update(ref(db, `abcRooms/${code}`), {
        [`players/${playerId}`]: {
          id: playerId,
          nickname,
          lives: existingMe ? existingMe.lives : ABC_INITIAL_LIVES,
          connected: true,
          joinedAt: existingMe ? existingMe.joinedAt : Date.now(),
          fingerChoice: existingMe ? existingMe.fingerChoice : null,
          answer: existingMe ? existingMe.answer : null,
          lastRoundOutcome: existingMe ? existingMe.lastRoundOutcome : null,
        },
        updatedAt: serverTimestamp(),
      });

      onDisconnect(ref(db, `abcRooms/${code}/players/${playerId}/connected`)).set(
        false,
      );

      this.roomCode = code;
      this.playerId = playerId;
      this.subscribe(code, playerId, callbacks);
      callbacks.onToast(`Berhasil bergabung ke Room ABC ${code}!`);
      return { roomCode: code, nickname };
    } catch (err) {
      console.error('Gagal bergabung room ABC:', err);
      callbacks.onStatusChange('Error Firebase', 'rose');
      callbacks.onToast('Gagal bergabung ke room ABC. Cek koneksi & rules Firebase.');
      return null;
    }
  }

  async setCategoryMode(mode: AbcCategoryMode): Promise<void> {
    if (!this.roomCode) return;
    await update(ref(getFirebaseDb(), `abcRooms/${this.roomCode}`), {
      selectedCategoryMode: mode,
      updatedAt: serverTimestamp(),
    });
  }

  async startRound(
    room: AbcRoomSnapshot,
    options?: { resetMatch?: boolean },
  ): Promise<void> {
    if (!this.roomCode) return;
    const isFreshMatch = Boolean(options?.resetMatch);
    const category = pickCategoryForRound(room.selectedCategoryMode);
    const nextUsed = isFreshMatch ? [] : room.usedLetters;
    const available = getAvailableLetters(category, nextUsed);
    const anchorLetter = pickAnchorLetter(available);

    const updates: Record<string, unknown> = {
      phase: 'fingers',
      roundNumber: isFreshMatch ? 1 : room.roundNumber + 1,
      currentCategory: category,
      anchorLetter,
      targetLetter: null,
      totalFingers: null,
      usedLetters: nextUsed,
      phaseEndsAt: Date.now() + ABC_FINGERS_SECONDS * 1000,
      winnerIds: [],
      updatedAt: serverTimestamp(),
    };

    for (const p of room.players) {
      updates[`players/${p.id}/fingerChoice`] = null;
      updates[`players/${p.id}/answer`] = null;
      updates[`players/${p.id}/lastRoundOutcome`] = null;
      if (isFreshMatch) {
        updates[`players/${p.id}/lives`] = p.connected ? ABC_INITIAL_LIVES : 0;
      }
    }

    await update(ref(getFirebaseDb(), `abcRooms/${this.roomCode}`), updates);
  }

  async submitFingers(fingers: number): Promise<void> {
    if (!this.roomCode || !this.playerId) return;
    const clamped = Math.max(
      ABC_MIN_FINGERS,
      Math.min(ABC_MAX_FINGERS, Math.floor(fingers)),
    );
    await update(
      ref(getFirebaseDb(), `abcRooms/${this.roomCode}/players/${this.playerId}`),
      { fingerChoice: clamped },
    );
  }

  async advanceToAnswering(room: AbcRoomSnapshot): Promise<void> {
    if (!this.roomCode || room.phase !== 'fingers') return;
    const alivePlayers = room.players.filter((p) => p.connected && p.lives > 0);
    let totalFingers = 0;
    const updates: Record<string, unknown> = {};

    for (const p of alivePlayers) {
      const choice = p.fingerChoice ?? 1;
      totalFingers += choice;
      if (p.fingerChoice === null) {
        updates[`players/${p.id}/fingerChoice`] = choice;
      }
    }

    const available = getAvailableLetters(room.currentCategory, room.usedLetters);
    const targetLetter = resolveTargetLetter(
      available,
      room.anchorLetter,
      Math.max(1, totalFingers),
    );
    const nextUsed = room.usedLetters.includes(targetLetter)
      ? room.usedLetters
      : [...room.usedLetters, targetLetter];

    updates.phase = 'answering';
    updates.totalFingers = Math.max(1, totalFingers);
    updates.targetLetter = targetLetter;
    updates.usedLetters = nextUsed;
    updates.phaseEndsAt = Date.now() + ABC_ANSWER_SECONDS * 1000;
    updates.updatedAt = serverTimestamp();

    await update(ref(getFirebaseDb(), `abcRooms/${this.roomCode}`), updates);
  }

  async submitAnswer(rawAnswer: string): Promise<void> {
    if (!this.roomCode || !this.playerId) return;
    await update(
      ref(getFirebaseDb(), `abcRooms/${this.roomCode}/players/${this.playerId}`),
      { answer: rawAnswer.slice(0, 40) },
    );
  }

  async advanceToReveal(room: AbcRoomSnapshot): Promise<void> {
    if (!this.roomCode || room.phase !== 'answering' || !room.targetLetter) return;
    const evaluation = evaluateAbcRound(
      room.players,
      room.currentCategory,
      room.targetLetter,
    );

    const updates: Record<string, unknown> = {
      phase: evaluation.isGameOver ? 'gameover' : 'reveal',
      phaseEndsAt: null,
      winnerIds: evaluation.winnerIds,
      updatedAt: serverTimestamp(),
    };

    for (const p of room.players) {
      const res = evaluation.results[p.id];
      if (!res) continue;
      updates[`players/${p.id}/lives`] = res.nextLives;
      updates[`players/${p.id}/lastRoundOutcome`] = res.outcome;
    }

    await update(ref(getFirebaseDb(), `abcRooms/${this.roomCode}`), updates);
  }

  async resetToLobby(room: AbcRoomSnapshot): Promise<void> {
    if (!this.roomCode) return;
    const updates: Record<string, unknown> = {
      phase: 'lobby',
      roundNumber: 0,
      targetLetter: null,
      totalFingers: null,
      usedLetters: [],
      phaseEndsAt: null,
      winnerIds: [],
      updatedAt: serverTimestamp(),
    };
    for (const p of room.players) {
      updates[`players/${p.id}/lives`] = ABC_INITIAL_LIVES;
      updates[`players/${p.id}/fingerChoice`] = null;
      updates[`players/${p.id}/answer`] = null;
      updates[`players/${p.id}/lastRoundOutcome`] = null;
    }
    await update(ref(getFirebaseDb(), `abcRooms/${this.roomCode}`), updates);
  }

  async leaveRoom(): Promise<void> {
    this.clearSubscription();
    const code = this.roomCode;
    const pid = this.playerId;
    this.roomCode = null;
    this.playerId = null;

    if (isFirebaseConfigured && code && pid) {
      try {
        await update(ref(getFirebaseDb(), `abcRooms/${code}/players/${pid}`), {
          connected: false,
        });
      } catch {
        // Abaikan jika room sudah dihapus atau koneksi terputus
      }
    }
  }

  dispose(): void {
    this.clearSubscription();
  }
}
