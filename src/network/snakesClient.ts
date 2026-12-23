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
  SNAKES_CARD_IDS,
  applyPowerCard,
  attachDealtCards,
  rollDiceWithBuff,
} from '../engine/snakesCards';
import {
  SNAKES_BOARD_SIZE,
  SNAKES_MATCH_DURATION_MS,
  SNAKES_MAX_PLAYERS,
  SNAKES_MIN_PLAYERS,
  SNAKES_PLAYER_COLORS,
  SNAKES_SAFE_SQUARE,
  computeRankings,
  findNextTurnIndex,
  resolveSnakesTurn,
  resolveTimeoutWinner,
} from '../engine/snakesRules';
import type {
  OnlineStatusTone,
  SnakesActiveTurnBuff,
  SnakesCardEvent,
  SnakesCardId,
  SnakesColorKey,
  SnakesEndReason,
  SnakesMoveEvent,
  SnakesPhase,
  SnakesPlayerCard,
  SnakesPlayerState,
  SnakesRoomSnapshot,
} from '../types/game';
import {
  generateFourLetterCode,
  getFirebaseDb,
  isFirebaseConfigured,
  sanitizeNickname,
  validateNickname,
} from './firebaseClient';

export interface SnakesRoomCallbacks {
  onStatusChange: (label: string, tone: OnlineStatusTone) => void;
  onRoomUpdate: (snapshot: SnakesRoomSnapshot) => void;
  onRoomClosed: (roomCode: string) => void;
  onToast: (message: string) => void;
}

interface RawSnakesPlayer {
  id?: string;
  nickname?: string;
  color?: SnakesColorKey;
  position?: number;
  isBot?: boolean;
  connected?: boolean;
  joinedAt?: number;
  kicksCount?: number;
  laddersCount?: number;
  snakesCount?: number;
  cards?: SnakesPlayerCard[];
  shielded?: boolean;
  reversedNextRoll?: boolean;
  frozenTurns?: number;
}

interface RawSnakesRoom {
  roomCode?: string;
  hostId?: string;
  phase?: SnakesPhase;
  turnIndex?: number;
  bonusRollUsed?: boolean;
  activeTurnBuff?: SnakesActiveTurnBuff;
  cardUsedThisTurn?: boolean;
  swappedBoardTurnsLeft?: number;
  cardCounter?: number;
  lastCardEvent?: Partial<SnakesCardEvent> | null;
  endsAt?: number | null;
  endReason?: SnakesEndReason | string | null;
  rollCounter?: number;
  lastEvent?: Partial<SnakesMoveEvent> | null;
  winnerId?: string | null;
  players?: Record<string, RawSnakesPlayer>;
}

const VALID_COLORS = new Set<SnakesColorKey>(SNAKES_PLAYER_COLORS);

function normalizePlayers(
  rawPlayers?: Record<string, RawSnakesPlayer>,
): SnakesPlayerState[] {
  if (!rawPlayers || typeof rawPlayers !== 'object') return [];
  return Object.entries(rawPlayers)
    .map(([key, p], idx) => ({
      id: typeof p?.id === 'string' && p.id ? p.id : key,
      nickname: sanitizeNickname(p?.nickname ?? 'Pemain') || 'Pemain',
      color:
        p?.color && VALID_COLORS.has(p.color)
          ? p.color
          : SNAKES_PLAYER_COLORS[idx % SNAKES_PLAYER_COLORS.length],
      position:
        typeof p?.position === 'number' &&
        Number.isInteger(p.position) &&
        p.position >= SNAKES_SAFE_SQUARE &&
        p.position <= SNAKES_BOARD_SIZE
          ? p.position
          : SNAKES_SAFE_SQUARE,
      isBot: Boolean(p?.isBot),
      connected: p?.connected !== false,
      joinedAt: typeof p?.joinedAt === 'number' ? p.joinedAt : idx,
      kicksCount: typeof p?.kicksCount === 'number' ? p.kicksCount : 0,
      laddersCount: typeof p?.laddersCount === 'number' ? p.laddersCount : 0,
      snakesCount: typeof p?.snakesCount === 'number' ? p.snakesCount : 0,
      cards: Array.isArray(p?.cards)
        ? p.cards
            .filter((c) => c && SNAKES_CARD_IDS.includes(c.id))
            .map((c) => ({ id: c.id, used: Boolean(c.used) }))
        : [],
      shielded: Boolean(p?.shielded),
      reversedNextRoll: Boolean(p?.reversedNextRoll),
      frozenTurns: typeof p?.frozenTurns === 'number' ? p.frozenTurns : 0,
    }))
    .sort((a, b) => a.joinedAt - b.joinedAt);
}

function normalizeLastCardEvent(
  raw: Partial<SnakesCardEvent> | null | undefined,
): SnakesCardEvent | null {
  if (
    !raw ||
    typeof raw.eventId !== 'number' ||
    typeof raw.actorId !== 'string' ||
    !raw.cardId || !SNAKES_CARD_IDS.includes(raw.cardId)
  ) {
    return null;
  }
  return {
    eventId: raw.eventId,
    actorId: raw.actorId,
    actorName: typeof raw.actorName === 'string' ? raw.actorName : 'Pemain',
    cardId: raw.cardId,
    cardName: typeof raw.cardName === 'string' ? raw.cardName : raw.cardId,
    category:
      raw.category === 'buff' ||
      raw.category === 'attack' ||
      raw.category === 'area'
        ? raw.category
        : 'buff',
    targetId: typeof raw.targetId === 'string' ? raw.targetId : null,
    targetName: typeof raw.targetName === 'string' ? raw.targetName : null,
    newPositions:
      raw.newPositions && typeof raw.newPositions === 'object'
        ? raw.newPositions
        : null,
    swappedTurnsLeft:
      typeof raw.swappedTurnsLeft === 'number' ? raw.swappedTurnsLeft : null,
    summary: typeof raw.summary === 'string' ? raw.summary : '',
  };
}

function normalizeLastEvent(
  raw: Partial<SnakesMoveEvent> | null | undefined,
): SnakesMoveEvent | null {
  if (!raw || typeof raw.rollId !== 'number' || typeof raw.actorId !== 'string') {
    return null;
  }
  return {
    rollId: raw.rollId,
    actorId: raw.actorId,
    actorName: typeof raw.actorName === 'string' ? raw.actorName : 'Pemain',
    dice: typeof raw.dice === 'number' ? raw.dice : 1,
    effectiveSteps:
      typeof raw.effectiveSteps === 'number' ? raw.effectiveSteps : undefined,
    movedBackward: Boolean(raw.movedBackward),
    buffApplied:
      raw.buffApplied === 'double_dice' || raw.buffApplied === 'high_roll'
        ? raw.buffApplied
        : null,
    shieldBlockedSnake: Boolean(raw.shieldBlockedSnake),
    shieldBlockedKicks: Array.isArray(raw.shieldBlockedKicks)
      ? raw.shieldBlockedKicks.map(String)
      : [],
    skippedPlayers: Array.isArray(raw.skippedPlayers)
      ? raw.skippedPlayers.map(String)
      : [],
    fromPos: typeof raw.fromPos === 'number' ? raw.fromPos : 1,
    path: Array.isArray(raw.path) ? raw.path.map(Number) : [],
    afterStepsPos:
      typeof raw.afterStepsPos === 'number' ? raw.afterStepsPos : 1,
    bounced: Boolean(raw.bounced),
    jump:
      raw.jump &&
      (raw.jump.kind === 'ladder' || raw.jump.kind === 'snake') &&
      typeof raw.jump.from === 'number' &&
      typeof raw.jump.to === 'number'
        ? raw.jump
        : null,
    finalPos: typeof raw.finalPos === 'number' ? raw.finalPos : 1,
    kicked: Array.isArray(raw.kicked) ? raw.kicked : [],
    extraTurn: Boolean(raw.extraTurn),
    won: Boolean(raw.won),
    nextTurnIndex:
      typeof raw.nextTurnIndex === 'number' ? raw.nextTurnIndex : 0,
  };
}

export function normalizeRoom(
  code: string,
  raw: RawSnakesRoom,
): SnakesRoomSnapshot {
  const players = normalizePlayers(raw.players);
  const winnerId =
    typeof raw.winnerId === 'string' && raw.winnerId ? raw.winnerId : null;
  const turnIndex =
    typeof raw.turnIndex === 'number' && players.length > 0
      ? Math.max(0, Math.min(players.length - 1, raw.turnIndex))
      : 0;
  const activeTurnBuff: SnakesActiveTurnBuff =
    raw.activeTurnBuff === 'double_dice' || raw.activeTurnBuff === 'high_roll'
      ? raw.activeTurnBuff
      : null;

  return {
    roomCode: code,
    hostId: typeof raw.hostId === 'string' ? raw.hostId : (players[0]?.id ?? ''),
    phase:
      raw.phase === 'playing' || raw.phase === 'gameover' ? raw.phase : 'lobby',
    players,
    turnIndex,
    bonusRollUsed: Boolean(raw.bonusRollUsed),
    activeTurnBuff,
    cardUsedThisTurn: Boolean(raw.cardUsedThisTurn),
    swappedBoardTurnsLeft:
      typeof raw.swappedBoardTurnsLeft === 'number'
        ? Math.max(0, raw.swappedBoardTurnsLeft)
        : 0,
    lastCardEvent: normalizeLastCardEvent(raw.lastCardEvent),
    endsAt: typeof raw.endsAt === 'number' && raw.endsAt > 0 ? raw.endsAt : null,
    endReason:
      raw.endReason === 'finish' || raw.endReason === 'timeout'
        ? raw.endReason
        : null,
    lastEvent: normalizeLastEvent(raw.lastEvent),
    winnerId,
    rankings: computeRankings(players, winnerId),
  };
}

export class SnakesRoomClient {
  private roomCode: string | null = null;
  private playerId: string | null = null;
  private unsubscribe: Unsubscribe | null = null;
  private latestSnapshot: SnakesRoomSnapshot | null = null;
  private callbacks: SnakesRoomCallbacks | null = null;
  private rollCounter = 0;
  private cardCounter = 0;

  private ensureReady(cb: SnakesRoomCallbacks): boolean {
    if (!isFirebaseConfigured) {
      cb.onStatusChange('Config Belum Diisi', 'amber');
      cb.onToast('Firebase belum dikonfigurasi.');
      return false;
    }
    return true;
  }

  private subscribe(code: string, cb: SnakesRoomCallbacks): void {
    this.cleanupListener();
    const db = getFirebaseDb();
    const roomRef = ref(db, `snakesRooms/${code}`);

    this.unsubscribe = onValue(
      roomRef,
      (snap) => {
        if (!snap.exists()) {
          cb.onRoomClosed(code);
          this.cleanupListener();
          this.roomCode = null;
          this.latestSnapshot = null;
          cb.onStatusChange('Room Ditutup', 'neutral');
          return;
        }
        const raw = snap.val() as RawSnakesRoom;
        if (typeof raw.rollCounter === 'number') {
          this.rollCounter = raw.rollCounter;
        }
        if (typeof raw.cardCounter === 'number') {
          this.cardCounter = raw.cardCounter;
        }
        const normalized = normalizeRoom(code, raw);
        this.latestSnapshot = normalized;
        cb.onStatusChange(`Room ${code}`, 'emerald');
        cb.onRoomUpdate(normalized);

        // Auto-repair stuck host or turn when a player abruptly closes their tab
        this.autoRepairRoom(code, normalized, cb);
      },
      (err) => {
        console.error('Snakes Firebase onValue error:', err);
        cb.onStatusChange('Koneksi Error', 'rose');
        cb.onToast('Gagal sinkronisasi room Ular Tangga.');
      },
    );
  }

  async createRoom(
    playerId: string,
    rawNickname: string,
    cb: SnakesRoomCallbacks,
  ): Promise<boolean> {
    if (!this.ensureReady(cb)) return false;
    const nickname = validateNickname(rawNickname);
    if (!nickname) {
      cb.onToast('Isi nickname minimal 2 karakter (maks 14).');
      return false;
    }

    await this.leaveRoom();
    this.callbacks = cb;
    cb.onStatusChange('Membuat Room...', 'amber');

    try {
      const db = getFirebaseDb();
      let code = generateFourLetterCode();
      for (let i = 0; i < 6; i++) {
        const check = await get(ref(db, `snakesRooms/${code}`));
        if (!check.exists()) break;
        code = generateFourLetterCode();
      }

      const initialPlayer: RawSnakesPlayer = {
        id: playerId,
        nickname,
        color: SNAKES_PLAYER_COLORS[0],
        position: SNAKES_SAFE_SQUARE,
        isBot: false,
        connected: true,
        joinedAt: Date.now(),
      };

      await set(ref(db, `snakesRooms/${code}`), {
        roomCode: code,
        hostId: playerId,
        phase: 'lobby',
        turnIndex: 0,
        bonusRollUsed: false,
        rollCounter: 0,
        winnerId: '',
        players: { [playerId]: initialPlayer },
        updatedAt: serverTimestamp(),
      });

      onDisconnect(
        ref(db, `snakesRooms/${code}/players/${playerId}/connected`),
      ).set(false);

      this.roomCode = code;
      this.playerId = playerId;
      this.rollCounter = 0;
      this.cardCounter = 0;
      this.subscribe(code, cb);
      cb.onToast(`Room ${code} dibuat! Bagikan kode ke teman.`);
      return true;
    } catch (err) {
      console.error('Snakes createRoom error:', err);
      cb.onStatusChange('Error Firebase', 'rose');
      cb.onToast('Gagal membuat room. Cek koneksi & rules snakesRooms.');
      return false;
    }
  }

  async joinRoom(
    rawCode: string,
    playerId: string,
    rawNickname: string,
    cb: SnakesRoomCallbacks,
  ): Promise<boolean> {
    if (!this.ensureReady(cb)) return false;
    const nickname = validateNickname(rawNickname);
    if (!nickname) {
      cb.onToast('Isi nickname minimal 2 karakter (maks 14).');
      return false;
    }
    const code = rawCode.trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(code)) {
      cb.onToast('Masukkan kode room 4 huruf (misal: ABCD).');
      return false;
    }

    await this.leaveRoom();
    this.callbacks = cb;
    cb.onStatusChange('Menghubungkan...', 'amber');

    try {
      const db = getFirebaseDb();
      const roomSnap = await get(ref(db, `snakesRooms/${code}`));
      if (!roomSnap.exists()) {
        cb.onStatusChange('Siap', 'neutral');
        cb.onToast(`Room "${code}" tidak ditemukan.`);
        return false;
      }

      const raw = roomSnap.val() as RawSnakesRoom;
      const existingPlayers = normalizePlayers(raw.players);
      const alreadyIn = existingPlayers.find((p) => p.id === playerId);

      if (!alreadyIn) {
        if (raw.phase !== 'lobby') {
          cb.onStatusChange('Siap', 'neutral');
          cb.onToast('Permainan di room ini sudah dimulai.');
          return false;
        }
        if (existingPlayers.length >= SNAKES_MAX_PLAYERS) {
          cb.onStatusChange('Siap', 'neutral');
          cb.onToast(`Room "${code}" sudah penuh (maks 4 pemain).`);
          return false;
        }

        const usedColors = new Set(existingPlayers.map((p) => p.color));
        const freeColor =
          SNAKES_PLAYER_COLORS.find((c) => !usedColors.has(c)) ??
          SNAKES_PLAYER_COLORS[existingPlayers.length % SNAKES_PLAYER_COLORS.length];

        await set(ref(db, `snakesRooms/${code}/players/${playerId}`), {
          id: playerId,
          nickname,
          color: freeColor,
          position: SNAKES_SAFE_SQUARE,
          isBot: false,
          connected: true,
          joinedAt: Date.now(),
        });
      } else {
        await update(ref(db, `snakesRooms/${code}/players/${playerId}`), {
          nickname,
          connected: true,
        });
      }

      onDisconnect(
        ref(db, `snakesRooms/${code}/players/${playerId}/connected`),
      ).set(false);

      this.roomCode = code;
      this.playerId = playerId;
      this.subscribe(code, cb);
      cb.onToast(`Berhasil gabung Room ${code}!`);
      return true;
    } catch (err) {
      console.error('Snakes joinRoom error:', err);
      cb.onStatusChange('Error Firebase', 'rose');
      cb.onToast('Gagal gabung room. Cek koneksi & rules snakesRooms.');
      return false;
    }
  }

  private autoRepairRoom(
    code: string,
    snap: SnakesRoomSnapshot,
    cb: SnakesRoomCallbacks,
  ): void {
    const myId = this.playerId;
    if (!myId) return;

    const connected = snap.players.filter((p) => p.connected);
    if (connected.length === 0) return;

    // Only the earliest connected player runs repair writes to avoid races
    const steward = connected[0];
    if (steward.id !== myId) return;

    const patch: Record<string, unknown> = {};
    const hostStillConnected = connected.some((p) => p.id === snap.hostId);

    if (!hostStillConnected) {
      patch.hostId = steward.id;
    }

    if (snap.phase === 'lobby') {
      const disconnected = snap.players.filter((p) => !p.connected);
      for (const p of disconnected) {
        patch[`players/${p.id}`] = null;
      }
      if (disconnected.length > 0) {
        const names = disconnected.map((p) => p.nickname).join(', ');
        cb.onToast(`${names} keluar dari room.`);
      }
    } else if (snap.phase === 'playing') {
      const turnPlayer = snap.players[snap.turnIndex];
      if (!turnPlayer || !turnPlayer.connected) {
        const nextIdx = findNextTurnIndex(snap.players, snap.turnIndex);
        patch.turnIndex = nextIdx;
        patch.bonusRollUsed = false;
        cb.onToast(
          `${turnPlayer?.nickname ?? 'Pemain'} keluar, giliran dilanjutkan.`,
        );
      }
    }

    if (Object.keys(patch).length > 0) {
      patch.updatedAt = serverTimestamp();
      const db = getFirebaseDb();
      void update(ref(db, `snakesRooms/${code}`), patch);
    }
  }

  async startGame(): Promise<void> {
    if (!this.roomCode || !this.latestSnapshot || !this.playerId) return;
    if (this.latestSnapshot.hostId !== this.playerId) return;

    const activePlayers = this.latestSnapshot.players.filter((p) => p.connected);
    if (activePlayers.length < SNAKES_MIN_PLAYERS) {
      this.callbacks?.onToast('Minimal 2 pemain terhubung untuk mulai.');
      return;
    }

    const db = getFirebaseDb();
    const dealtPlayers = attachDealtCards(
      activePlayers.map((p) => ({
        ...p,
        position: SNAKES_SAFE_SQUARE,
        kicksCount: 0,
        laddersCount: 0,
        snakesCount: 0,
      })),
    );
    const playersReset: Record<string, RawSnakesPlayer> = {};
    for (const p of dealtPlayers) {
      playersReset[p.id] = { ...p };
    }

    await update(ref(db, `snakesRooms/${this.roomCode}`), {
      phase: 'playing',
      turnIndex: 0,
      bonusRollUsed: false,
      activeTurnBuff: null,
      cardUsedThisTurn: false,
      swappedBoardTurnsLeft: 0,
      cardCounter: 0,
      lastCardEvent: null,
      endsAt: null,
      endReason: '',
      winnerId: '',
      lastEvent: null,
      players: playersReset,
      updatedAt: serverTimestamp(),
    });
  }

  async playCard(
    cardId: SnakesCardId,
    targetPlayerId?: string | null,
  ): Promise<boolean> {
    if (!this.roomCode || !this.latestSnapshot || !this.playerId) return false;
    const snap = this.latestSnapshot;
    if (snap.phase !== 'playing') return false;

    const currentPlayer = snap.players[snap.turnIndex];
    if (!currentPlayer || currentPlayer.id !== this.playerId) return false;

    const nextEventId = this.cardCounter + 1;
    const result = applyPowerCard({
      players: snap.players,
      turnIndex: snap.turnIndex,
      cardId,
      targetPlayerId: targetPlayerId ?? null,
      activeTurnBuff: snap.activeTurnBuff ?? null,
      cardUsedThisTurn: Boolean(snap.cardUsedThisTurn),
      bonusRollUsed: snap.bonusRollUsed,
      swappedBoardTurnsLeft: snap.swappedBoardTurnsLeft ?? 0,
      eventId: nextEventId,
    });

    if (!result.ok) {
      this.callbacks?.onToast(result.reason);
      return false;
    }

    const playersMap: Record<string, RawSnakesPlayer> = {};
    for (const p of result.players) {
      playersMap[p.id] = { ...p };
    }

    const db = getFirebaseDb();
    await update(ref(db, `snakesRooms/${this.roomCode}`), {
      activeTurnBuff: result.activeTurnBuff,
      cardUsedThisTurn: true,
      swappedBoardTurnsLeft: result.swappedBoardTurnsLeft,
      cardCounter: nextEventId,
      lastCardEvent: result.event,
      players: playersMap,
      updatedAt: serverTimestamp(),
    });
    return true;
  }

  async finishByTimeout(): Promise<void> {
    if (!this.roomCode || !this.latestSnapshot || !this.playerId) return;
    const snap = this.latestSnapshot;
    if (snap.phase !== 'playing') return;

    const connected = snap.players.filter((p) => p.connected);
    if (connected.length === 0 || connected[0].id !== this.playerId) return;

    const { winnerId } = resolveTimeoutWinner(snap.players);
    const db = getFirebaseDb();
    await update(ref(db, `snakesRooms/${this.roomCode}`), {
      phase: 'gameover',
      endReason: 'timeout',
      winnerId: winnerId ?? '',
      updatedAt: serverTimestamp(),
    });
  }

  async rollDice(): Promise<void> {
    if (!this.roomCode || !this.latestSnapshot || !this.playerId) return;
    const snap = this.latestSnapshot;
    if (snap.phase !== 'playing') return;

    const currentPlayer = snap.players[snap.turnIndex];
    if (!currentPlayer || currentPlayer.id !== this.playerId) return;

    const activeBuff = snap.activeTurnBuff ?? null;
    const dice = rollDiceWithBuff(activeBuff);
    const nextRollId = this.rollCounter + 1;
    const result = resolveSnakesTurn({
      players: snap.players,
      turnIndex: snap.turnIndex,
      dice,
      bonusRollUsed: snap.bonusRollUsed,
      rollId: nextRollId,
      activeTurnBuff: activeBuff,
      swappedBoardTurnsLeft: snap.swappedBoardTurnsLeft ?? 0,
    });

    const playersMap: Record<string, RawSnakesPlayer> = {};
    for (const p of result.players) {
      playersMap[p.id] = { ...p };
    }

    const db = getFirebaseDb();
    await update(ref(db, `snakesRooms/${this.roomCode}`), {
      phase: result.winnerId ? 'gameover' : 'playing',
      endReason: result.winnerId ? 'finish' : '',
      endsAt: snap.endsAt ?? Date.now() + SNAKES_MATCH_DURATION_MS,
      turnIndex: result.nextTurnIndex,
      bonusRollUsed: result.nextBonusRollUsed,
      activeTurnBuff: result.nextActiveTurnBuff,
      cardUsedThisTurn: result.nextCardUsedThisTurn,
      swappedBoardTurnsLeft: result.nextSwappedBoardTurnsLeft,
      rollCounter: nextRollId,
      winnerId: result.winnerId ?? '',
      lastEvent: result.event,
      players: playersMap,
      updatedAt: serverTimestamp(),
    });
  }

  async rematch(): Promise<void> {
    await this.startGame();
  }

  async leaveRoom(): Promise<void> {
    const code = this.roomCode;
    const pid = this.playerId;
    const snap = this.latestSnapshot;
    this.cleanupListener();
    this.roomCode = null;
    this.latestSnapshot = null;

    if (!code || !pid || !isFirebaseConfigured) return;

    try {
      const db = getFirebaseDb();
      const roomRef = ref(db, `snakesRooms/${code}`);
      const remaining = snap
        ? snap.players.filter((p) => p.id !== pid && p.connected)
        : [];

      if (snap && remaining.length === 0) {
        await set(roomRef, null);
        return;
      }

      if (snap?.phase === 'lobby') {
        const patch: Record<string, unknown> = {
          [`players/${pid}`]: null,
          updatedAt: serverTimestamp(),
        };
        if (snap.hostId === pid && remaining[0]) {
          patch.hostId = remaining[0].id;
        }
        await update(roomRef, patch);
        return;
      }

      const patch: Record<string, unknown> = {
        [`players/${pid}/connected`]: false,
        updatedAt: serverTimestamp(),
      };
      if (snap) {
        if (snap.hostId === pid && remaining[0]) {
          patch.hostId = remaining[0].id;
        }
        if (
          snap.phase === 'playing' &&
          snap.players[snap.turnIndex]?.id === pid
        ) {
          const updatedPlayers = snap.players.map((p) =>
            p.id === pid ? { ...p, connected: false } : p,
          );
          patch.turnIndex = findNextTurnIndex(updatedPlayers, snap.turnIndex);
          patch.bonusRollUsed = false;
        }
      }
      await update(roomRef, patch);
    } catch {
      // Ignore disconnect write failures
    }
  }

  private cleanupListener(): void {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
  }

  dispose(): void {
    this.cleanupListener();
    this.roomCode = null;
    this.latestSnapshot = null;
    this.callbacks = null;
  }
}
