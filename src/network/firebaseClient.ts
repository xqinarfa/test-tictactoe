import { initializeApp } from 'firebase/app';
import {
  get,
  getDatabase,
  onDisconnect,
  onValue,
  ref,
  runTransaction,
  serverTimestamp,
  set,
  update,
  type Database,
  type Unsubscribe,
} from 'firebase/database';
import {
  applyMatchResultToStats,
  createEmptyPlayerStats,
} from '../engine/scoring';
import type {
  Board,
  LeaderboardEntry,
  OnlineRoomSnapshot,
  OnlineRoundResult,
  OnlineStatusTone,
  Player,
  PlayerStats,
} from '../types/game';

const firebaseConfig = {
  apiKey: 'AIzaSyBvrE9OTU5cm_3luvtTZ_oZ-eLVVS_C6Ug',
  authDomain: 'afra-project-e78c1.firebaseapp.com',
  databaseURL:
    'https://afra-project-e78c1-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'afra-project-e78c1',
  storageBucket: 'afra-project-e78c1.firebasestorage.app',
  messagingSenderId: '658688126528',
  appId: '1:658688126528:web:d35cddd5d30e6294d8f9a5',
  measurementId: 'G-LMWXFBV9GN',
};

export const isFirebaseConfigured =
  Boolean(firebaseConfig.apiKey) &&
  !firebaseConfig.apiKey.includes('TEMPEL_') &&
  Boolean(firebaseConfig.databaseURL) &&
  !firebaseConfig.databaseURL.includes('TEMPEL_');

let database: Database | null = null;

function getDb(): Database {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase config belum diisi.');
  }
  if (!database) {
    const app = initializeApp(firebaseConfig);
    database = getDatabase(app);
  }
  return database;
}

export function encodeBoard(board: Board): string {
  return board.map((cell) => cell ?? '_').join('');
}

export function decodeBoard(str: unknown): Board {
  if (typeof str !== 'string' || str.length !== 9) {
    return Array(9).fill(null);
  }
  return str.split('').map((ch) => (ch === 'X' || ch === 'O' ? ch : null));
}

function generateFourLetterCode(): string {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += letters[Math.floor(Math.random() * letters.length)];
  }
  return code;
}

export interface FirebaseRoomCallbacks {
  onStatusChange: (label: string, tone: OnlineStatusTone) => void;
  onRoomUpdate: (snapshot: OnlineRoomSnapshot) => void;
  onOpponentJoined: (message: string) => void;
  onOpponentLeft: () => void;
  onRoomClosed: (roomCode: string) => void;
  onToast: (message: string) => void;
}

export const NICKNAME_MIN_LENGTH = 2;
export const NICKNAME_MAX_LENGTH = 14;
const PLAYER_ID_STORAGE_KEY = 'player_id';

export function getOrCreatePlayerId(): string {
  try {
    const existing = localStorage.getItem(PLAYER_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(PLAYER_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function sanitizeNickname(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, NICKNAME_MAX_LENGTH);
}

export function validateNickname(raw: string): string | null {
  const cleaned = sanitizeNickname(raw);
  if (cleaned.length < NICKNAME_MIN_LENGTH) {
    return null;
  }
  return cleaned;
}

interface RawRoomData {
  boardStr?: string;
  currentPlayer?: string;
  scores?: { X?: number; O?: number };
  gameOver?: boolean;
  winningLine?: unknown;
  lastPlacedOrMovedIndex?: number;
  players?: { X?: boolean; O?: boolean };
  nicknames?: { X?: string; O?: string };
  roundId?: number;
  lastWinner?: string | null;
  lastResult?: Partial<OnlineRoundResult> | null;
}

interface RawLeaderboardRecord {
  nickname?: string;
  points?: number;
  wins?: number;
  losses?: number;
  currentStreak?: number;
  bestStreak?: number;
  updatedAt?: number;
}

function normalizePlayerStats(raw: RawLeaderboardRecord | null | undefined): PlayerStats {
  if (!raw) return createEmptyPlayerStats();
  return {
    points: Math.max(0, Number(raw.points ?? 0) || 0),
    wins: Math.max(0, Number(raw.wins ?? 0) || 0),
    losses: Math.max(0, Number(raw.losses ?? 0) || 0),
    currentStreak: Math.max(0, Number(raw.currentStreak ?? 0) || 0),
    bestStreak: Math.max(0, Number(raw.bestStreak ?? 0) || 0),
  };
}

function parseOnlineRoundResult(raw: RawRoomData['lastResult']): OnlineRoundResult | null {
  if (!raw || (raw.winner !== 'X' && raw.winner !== 'O')) return null;
  const roundId = Number(raw.roundId);
  const delta = Number(raw.delta);
  if (!Number.isFinite(roundId) || roundId <= 0 || !Number.isFinite(delta) || delta <= 0) {
    return null;
  }
  return {
    roundId,
    winner: raw.winner,
    delta,
    isRematch: Boolean(raw.isRematch),
    isRevenge: Boolean(raw.isRevenge),
  };
}

export class FirebaseRoomClient {
  private unsubscribe: Unsubscribe | null = null;
  private roomCode: string | null = null;
  private role: Player | null = null;
  private opponentConnected = false;

  private ensureReady(callbacks: FirebaseRoomCallbacks): Database | null {
    if (!isFirebaseConfigured) {
      callbacks.onToast('Konfigurasi Firebase belum diisi.');
      callbacks.onStatusChange('Config Belum Diisi', 'rose');
      return null;
    }
    return getDb();
  }

  private subscribeToRoom(
    code: string,
    role: Player,
    callbacks: FirebaseRoomCallbacks,
  ): void {
    this.clearSubscription();
    const db = getDb();
    const roomRef = ref(db, `rooms/${code}`);
    let wasOpponentConnected = this.opponentConnected;

    this.unsubscribe = onValue(
      roomRef,
      (snapshot) => {
        const data = snapshot.val() as RawRoomData | null;
        if (!data) {
          callbacks.onRoomClosed(code);
          return;
        }

        const players = {
          X: Boolean(data.players?.X),
          O: Boolean(data.players?.O),
        };
        const nicknames = {
          X:
            typeof data.nicknames?.X === 'string'
              ? sanitizeNickname(data.nicknames.X)
              : '',
          O:
            typeof data.nicknames?.O === 'string'
              ? sanitizeNickname(data.nicknames.O)
              : '',
        };
        const bothConnected = players.X && players.O;

        if (!wasOpponentConnected && bothConnected) {
          callbacks.onOpponentJoined(
            role === 'X'
              ? `${nicknames.O || 'Lawan'} telah bergabung! Giliranmu (X).`
              : `Terhubung ke Room ${code} sebagai O!`,
          );
        } else if (wasOpponentConnected && !bothConnected) {
          callbacks.onOpponentLeft();
        }

        wasOpponentConnected = bothConnected;
        this.opponentConnected = bothConnected;

        callbacks.onStatusChange(
          bothConnected ? 'Terhubung (Live)' : 'Menunggu Lawan',
          bothConnected ? 'emerald' : 'amber',
        );

        const winningLine = Array.isArray(data.winningLine)
          ? (data.winningLine as number[])
          : [];
        const lastIdx =
          typeof data.lastPlacedOrMovedIndex === 'number' &&
          data.lastPlacedOrMovedIndex >= 0
            ? data.lastPlacedOrMovedIndex
            : null;

        const lastWinner: Player | null =
          data.lastWinner === 'X' || data.lastWinner === 'O'
            ? data.lastWinner
            : null;
        const roundId = Math.max(0, Number(data.roundId ?? 0) || 0);
        const lastResult = parseOnlineRoundResult(data.lastResult);

        if (wasOpponentConnected && !bothConnected && this.roomCode) {
          // Reset lastWinner saat lawan keluar agar lawan baru mulai sebagai game pertama (+25/-25)
          void update(ref(db, `rooms/${this.roomCode}`), {
            lastWinner: null,
          }).catch(() => {});
        }

        callbacks.onRoomUpdate({
          roomCode: code,
          opponentConnected: bothConnected,
          players,
          nicknames,
          board: decodeBoard(data.boardStr),
          currentPlayer: data.currentPlayer === 'O' ? 'O' : 'X',
          scores: {
            X: Number(data.scores?.X ?? 0),
            O: Number(data.scores?.O ?? 0),
          },
          gameOver: Boolean(data.gameOver),
          winningLine,
          lastPlacedOrMovedIndex: lastIdx,
          roundId,
          lastWinner: bothConnected ? lastWinner : null,
          lastResult,
        });
      },
      (err) => {
        console.error('Firebase onValue error:', err);
        callbacks.onStatusChange('Error Koneksi', 'rose');
        callbacks.onToast('Gagal membaca data room Firebase.');
      },
    );
  }

  private clearSubscription(): void {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
  }

  async createRoom(
    rawNickname: string,
    callbacks: FirebaseRoomCallbacks,
  ): Promise<{ roomCode: string; role: Player; nickname: string } | null> {
    const db = this.ensureReady(callbacks);
    if (!db) return null;

    const nickname = validateNickname(rawNickname);
    if (!nickname) {
      callbacks.onToast(
        `Nickname wajib diisi (${NICKNAME_MIN_LENGTH}–${NICKNAME_MAX_LENGTH} karakter).`,
      );
      return null;
    }

    await this.leaveRoom();
    callbacks.onStatusChange('Membuat Room...', 'amber');
    let code = generateFourLetterCode();

    try {
      for (let attempt = 0; attempt < 5; attempt++) {
        const existing = await get(ref(db, `rooms/${code}`));
        if (!existing.exists()) break;
        code = generateFourLetterCode();
      }

      await set(ref(db, `rooms/${code}`), {
        boardStr: '_________',
        currentPlayer: 'X',
        scores: { X: 0, O: 0 },
        gameOver: false,
        winningLine: [],
        lastPlacedOrMovedIndex: -1,
        players: { X: true, O: false },
        nicknames: { X: nickname, O: '' },
        roundId: 0,
        lastWinner: null,
        lastResult: null,
        updatedAt: serverTimestamp(),
      });

      onDisconnect(ref(db, `rooms/${code}/players/X`)).set(false);

      this.roomCode = code;
      this.role = 'X';
      this.opponentConnected = false;
      this.subscribeToRoom(code, 'X', callbacks);
      callbacks.onToast(
        `Room ${code} dibuat! Bagikan kode 4 huruf ke temanmu.`,
      );
      return { roomCode: code, role: 'X', nickname };
    } catch (err) {
      console.error('Gagal membuat room Firebase:', err);
      callbacks.onStatusChange('Error Firebase', 'rose');
      callbacks.onToast(
        'Gagal membuat room. Cek firebaseConfig & rules Realtime Database.',
      );
      return null;
    }
  }

  async joinRoom(
    rawCode: string,
    rawNickname: string,
    callbacks: FirebaseRoomCallbacks,
  ): Promise<{ roomCode: string; role: Player; nickname: string } | null> {
    const db = this.ensureReady(callbacks);
    if (!db) return null;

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

    try {
      const snapshot = await get(ref(db, `rooms/${code}`));
      if (!snapshot.exists()) {
        callbacks.onStatusChange('Siap', 'neutral');
        callbacks.onToast(`Room "${code}" tidak ditemukan.`);
        return null;
      }

      const data = snapshot.val() as RawRoomData;
      if (data.players?.X && data.players?.O) {
        callbacks.onStatusChange('Siap', 'neutral');
        callbacks.onToast(`Room "${code}" sudah penuh.`);
        return null;
      }

      const assignedRole: Player = !data.players?.X ? 'X' : 'O';
      await update(ref(db, `rooms/${code}`), {
        [`players/${assignedRole}`]: true,
        [`nicknames/${assignedRole}`]: nickname,
        lastWinner: null,
        lastResult: null,
        updatedAt: serverTimestamp(),
      });
      onDisconnect(ref(db, `rooms/${code}/players/${assignedRole}`)).set(false);

      this.roomCode = code;
      this.role = assignedRole;
      this.subscribeToRoom(code, assignedRole, callbacks);
      return { roomCode: code, role: assignedRole, nickname };
    } catch (err) {
      console.error('Gagal bergabung room Firebase:', err);
      callbacks.onStatusChange('Error Firebase', 'rose');
      callbacks.onToast(
        'Gagal bergabung ke room. Cek koneksi & rules Firebase.',
      );
      return null;
    }
  }

  async pushGameState(params: {
    board: Board;
    currentPlayer: Player;
    scores: { X: number; O: number };
    gameOver: boolean;
    winningLine: number[];
    lastPlacedOrMovedIndex: number | null;
    roundId?: number;
    lastWinner?: Player | null;
    lastResult?: OnlineRoundResult | null;
    onError: (message: string) => void;
  }): Promise<void> {
    if (!isFirebaseConfigured || !this.roomCode) return;
    try {
      const payload: Record<string, unknown> = {
        boardStr: encodeBoard(params.board),
        currentPlayer: params.currentPlayer,
        scores: params.scores,
        gameOver: params.gameOver,
        winningLine: params.winningLine,
        lastPlacedOrMovedIndex:
          typeof params.lastPlacedOrMovedIndex === 'number'
            ? params.lastPlacedOrMovedIndex
            : -1,
        updatedAt: serverTimestamp(),
      };
      if (params.roundId !== undefined) {
        payload.roundId = params.roundId;
      }
      if (params.lastWinner !== undefined) {
        payload.lastWinner = params.lastWinner;
      }
      if (params.lastResult !== undefined) {
        payload.lastResult = params.lastResult;
      }
      await update(ref(getDb(), `rooms/${this.roomCode}`), payload);
    } catch (err) {
      console.error('Gagal sinkronisasi langkah ke Firebase:', err);
      params.onError('Gagal mengirim langkah ke Firebase.');
    }
  }

  async recordPlayerMatchResult(params: {
    playerId: string;
    nickname: string;
    won: boolean;
    delta: number;
  }): Promise<PlayerStats | null> {
    if (!isFirebaseConfigured) return null;
    try {
      const entryRef = ref(getDb(), `leaderboard/${params.playerId}`);
      const cleanName = sanitizeNickname(params.nickname) || 'Pemain';
      const txResult = await runTransaction(
        entryRef,
        (current: RawLeaderboardRecord | null) => {
          const updated = applyMatchResultToStats(
            normalizePlayerStats(current),
            params.won,
            params.delta,
          );
          return {
            nickname: cleanName,
            ...updated,
            updatedAt: Date.now(),
          };
        },
      );
      return normalizePlayerStats(txResult.snapshot.val() as RawLeaderboardRecord | null);
    } catch (err) {
      console.error('Gagal memperbarui leaderboard Firebase:', err);
      return null;
    }
  }

  async fetchPlayerStats(playerId: string): Promise<PlayerStats> {
    if (!isFirebaseConfigured) return createEmptyPlayerStats();
    try {
      const snapshot = await get(ref(getDb(), `leaderboard/${playerId}`));
      return normalizePlayerStats(snapshot.val() as RawLeaderboardRecord | null);
    } catch (err) {
      console.error('Gagal membaca statistik pemain:', err);
      return createEmptyPlayerStats();
    }
  }

  async fetchLeaderboard(limit = 10): Promise<LeaderboardEntry[]> {
    if (!isFirebaseConfigured) return [];
    const snapshot = await get(ref(getDb(), 'leaderboard'));
    const raw = snapshot.val() as Record<string, RawLeaderboardRecord> | null;
    if (!raw) return [];

    const entries: LeaderboardEntry[] = Object.entries(raw)
      .map(([playerId, record]) => ({
        playerId,
        nickname: sanitizeNickname(record?.nickname ?? '') || 'Pemain',
        ...normalizePlayerStats(record),
        updatedAt: Number(record?.updatedAt ?? 0) || 0,
      }))
      .sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        if (b.bestStreak !== a.bestStreak) return b.bestStreak - a.bestStreak;
        if (b.wins !== a.wins) return b.wins - a.wins;
        return a.losses - b.losses;
      });

    return entries.slice(0, limit);
  }

  async leaveRoom(): Promise<void> {
    this.clearSubscription();
    const code = this.roomCode;
    const role = this.role;
    this.roomCode = null;
    this.role = null;
    this.opponentConnected = false;

    if (isFirebaseConfigured && code && role) {
      try {
        await update(ref(getDb(), `rooms/${code}`), {
          [`players/${role}`]: false,
          lastWinner: null,
          lastResult: null,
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
