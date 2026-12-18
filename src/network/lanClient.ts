import { io, type Socket } from 'socket.io-client';
import type { LanRoomState, Move, Player } from '../types/game';

export interface LanClientCallbacks {
  onConnect: () => void;
  onDisconnect: () => void;
  onConnectError: (message: string) => void;
  onRoomCreated: (data: { roomCode: string; role: Player; state: LanRoomState }) => void;
  onRoomJoined: (data: { roomCode: string; role: Player; state: LanRoomState }) => void;
  onOpponentJoined: (data: { state: LanRoomState }) => void;
  onOpponentLeft: (data: { leftRole: Player; state: LanRoomState }) => void;
  onGameState: (state: LanRoomState) => void;
  onRoomError: (message: string) => void;
}

export class LanClient {
  private socket: Socket | null = null;
  private callbacks: LanClientCallbacks;

  constructor(callbacks: LanClientCallbacks) {
    this.callbacks = callbacks;
  }

  connect(): void {
    if (this.socket) {
      if (!this.socket.connected) {
        this.socket.connect();
      }
      return;
    }

    this.socket = io({
      autoConnect: true,
      reconnectionAttempts: 5,
    });

    this.socket.on('connect', () => {
      this.callbacks.onConnect();
    });

    this.socket.on('disconnect', () => {
      this.callbacks.onDisconnect();
    });

    this.socket.on('connect_error', (err) => {
      this.callbacks.onConnectError(err.message);
    });

    this.socket.on('room_created', (data) => {
      this.callbacks.onRoomCreated(data);
    });

    this.socket.on('room_joined', (data) => {
      this.callbacks.onRoomJoined(data);
    });

    this.socket.on('opponent_joined', (data) => {
      this.callbacks.onOpponentJoined(data);
    });

    this.socket.on('opponent_left', (data) => {
      this.callbacks.onOpponentLeft(data);
    });

    this.socket.on('game_state', (state) => {
      this.callbacks.onGameState(state);
    });

    this.socket.on('room_error', (data: { message: string }) => {
      this.callbacks.onRoomError(data.message);
    });
  }

  disconnect(): void {
    if (!this.socket) return;
    this.socket.emit('leave_room');
    this.socket.disconnect();
  }

  get isConnected(): boolean {
    return Boolean(this.socket?.connected);
  }

  createRoom(): void {
    this.connect();
    this.socket?.emit('create_room');
  }

  joinRoom(roomCode: string): void {
    this.connect();
    this.socket?.emit('join_room', { roomCode });
  }

  leaveRoom(): void {
    this.socket?.emit('leave_room');
  }

  sendMove(move: Move): void {
    this.socket?.emit('make_move', move);
  }

  resetBoard(): void {
    this.socket?.emit('reset_board');
  }

  resetScores(): void {
    this.socket?.emit('reset_scores');
  }
}
