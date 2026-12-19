import { initializeApp } from 'firebase/app';
import {
  get,
  getDatabase,
  onDisconnect,
  onValue,
  ref,
  serverTimestamp,
  set,
  update,
  type Database,
  type Unsubscribe,
} from 'firebase/database';
import type {
  Board,
  OnlineRoomSnapshot,
  OnlineStatusTone,
  Player,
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
    onError: (message: string) => void;
  }): Promise<void> {
    if (!isFirebaseConfigured || !this.roomCode) return;
    try {
      await update(ref(getDb(), `rooms/${this.roomCode}`), {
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
      });
    } catch (err) {
      console.error('Gagal sinkronisasi langkah ke Firebase:', err);
      params.onError('Gagal mengirim langkah ke Firebase.');
    }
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
        await update(ref(getDb(), `rooms/${code}/players`), {
          [role]: false,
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
