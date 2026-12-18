import express from 'express';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '..', 'dist');

const HOST = '0.0.0.0';
const PORT = Number(process.env.PORT) || 3000;

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

const DIRECTIONS = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

function checkWinner(player, board) {
  for (const line of WIN_LINES) {
    if (
      board[line[0]] === player &&
      board[line[1]] === player &&
      board[line[2]] === player
    ) {
      return line;
    }
  }
  return null;
}

function countPieces(player, board) {
  let count = 0;
  for (let i = 0; i < 9; i++) {
    if (board[i] === player) count++;
  }
  return count;
}

function getValidSlidesForCell(fromIndex, board) {
  const validTargets = [];
  const startRow = Math.floor(fromIndex / 3);
  const startCol = fromIndex % 3;

  for (const [dr, dc] of DIRECTIONS) {
    let r = startRow + dr;
    let c = startCol + dc;
    while (r >= 0 && r < 3 && c >= 0 && c < 3) {
      const targetIdx = r * 3 + c;
      if (board[targetIdx] !== null) break;
      validTargets.push(targetIdx);
      r += dr;
      c += dc;
    }
  }
  return validTargets;
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function createInitialGameState() {
  return {
    board: Array(9).fill(null),
    currentPlayer: 'X',
    scores: { X: 0, O: 0 },
    gameOver: false,
    winningLine: [],
    lastPlacedOrMovedIndex: null,
  };
}

/** @type {Map<string, { code: string, players: { X: string | null, O: string | null }, game: ReturnType<typeof createInitialGameState> }>} */
const rooms = new Map();

function serializeRoomState(room) {
  return {
    roomCode: room.code,
    opponentConnected: Boolean(room.players.X && room.players.O),
    players: {
      X: Boolean(room.players.X),
      O: Boolean(room.players.O),
    },
    ...room.game,
  };
}

function getLocalIPv4Addresses() {
  const interfaces = os.networkInterfaces();
  const addresses = [];
  for (const [name, entries] of Object.entries(interfaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === 'IPv4' && !entry.internal) {
        addresses.push({ name, address: entry.address });
      }
    }
  }
  return addresses;
}

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

app.get('/health', (_req, res) => {
  res.json({ ok: true, rooms: rooms.size });
});

app.use(express.static(distDir));
app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

function removeSocketFromCurrentRoom(socket) {
  const roomCode = socket.data.roomCode;
  const role = socket.data.role;
  if (!roomCode || !role) return;

  const room = rooms.get(roomCode);
  socket.leave(roomCode);
  socket.data.roomCode = null;
  socket.data.role = null;

  if (!room) return;

  if (room.players[role] === socket.id) {
    room.players[role] = null;
  }

  if (!room.players.X && !room.players.O) {
    rooms.delete(roomCode);
    return;
  }

  // Reset board when a player leaves so the remaining player starts fresh when someone new joins
  room.game = createInitialGameState();
  io.to(roomCode).emit('opponent_left', {
    leftRole: role,
    state: serializeRoomState(room),
  });
}

io.on('connection', (socket) => {
  socket.on('create_room', () => {
    removeSocketFromCurrentRoom(socket);

    let code = generateRoomCode();
    while (rooms.has(code)) {
      code = generateRoomCode();
    }

    const room = {
      code,
      players: { X: socket.id, O: null },
      game: createInitialGameState(),
    };
    rooms.set(code, room);

    socket.join(code);
    socket.data.roomCode = code;
    socket.data.role = 'X';

    socket.emit('room_created', {
      roomCode: code,
      role: 'X',
      state: serializeRoomState(room),
    });
  });

  socket.on('join_room', (payload) => {
    const rawCode = typeof payload?.roomCode === 'string' ? payload.roomCode : '';
    const code = rawCode.trim().toUpperCase();

    if (!code) {
      socket.emit('room_error', { message: 'Masukkan kode room terlebih dahulu.' });
      return;
    }

    const room = rooms.get(code);
    if (!room) {
      socket.emit('room_error', { message: `Room "${code}" tidak ditemukan.` });
      return;
    }

    if (room.players.X && room.players.O) {
      socket.emit('room_error', { message: `Room "${code}" sudah penuh.` });
      return;
    }

    removeSocketFromCurrentRoom(socket);

    const assignedRole = room.players.X === null ? 'X' : 'O';
    room.players[assignedRole] = socket.id;
    room.game = createInitialGameState();

    socket.join(code);
    socket.data.roomCode = code;
    socket.data.role = assignedRole;

    const serialized = serializeRoomState(room);
    socket.emit('room_joined', {
      roomCode: code,
      role: assignedRole,
      state: serialized,
    });
    socket.to(code).emit('opponent_joined', { state: serialized });
  });

  socket.on('make_move', (move) => {
    const roomCode = socket.data.roomCode;
    const role = socket.data.role;
    if (!roomCode || !role) return;

    const room = rooms.get(roomCode);
    if (!room) return;
    if (!room.players.X || !room.players.O) {
      socket.emit('room_error', { message: 'Menunggu lawan bergabung ke room.' });
      return;
    }

    const game = room.game;
    if (game.gameOver || game.currentPlayer !== role) return;

    const pieceCount = countPieces(role, game.board);
    if (move?.type === 'place') {
      const to = move.to;
      if (
        pieceCount >= 3 ||
        typeof to !== 'number' ||
        to < 0 ||
        to > 8 ||
        game.board[to] !== null
      ) {
        return;
      }
      game.board[to] = role;
      game.lastPlacedOrMovedIndex = to;
    } else if (move?.type === 'slide') {
      const { from, to } = move;
      if (
        pieceCount < 3 ||
        typeof from !== 'number' ||
        typeof to !== 'number' ||
        game.board[from] !== role
      ) {
        return;
      }
      const validTargets = getValidSlidesForCell(from, game.board);
      if (!validTargets.includes(to)) return;

      game.board[from] = null;
      game.board[to] = role;
      game.lastPlacedOrMovedIndex = to;
    } else {
      return;
    }

    const win = checkWinner(role, game.board);
    if (win) {
      game.gameOver = true;
      game.winningLine = win;
      game.scores[role]++;
    } else {
      game.currentPlayer = role === 'X' ? 'O' : 'X';
    }

    io.to(roomCode).emit('game_state', serializeRoomState(room));
  });

  socket.on('reset_board', () => {
    const roomCode = socket.data.roomCode;
    if (!roomCode) return;
    const room = rooms.get(roomCode);
    if (!room) return;

    const preservedScores = { ...room.game.scores };
    room.game = createInitialGameState();
    room.game.scores = preservedScores;

    io.to(roomCode).emit('game_state', serializeRoomState(room));
  });

  socket.on('reset_scores', () => {
    const roomCode = socket.data.roomCode;
    if (!roomCode) return;
    const room = rooms.get(roomCode);
    if (!room) return;

    room.game = createInitialGameState();
    io.to(roomCode).emit('game_state', serializeRoomState(room));
  });

  socket.on('leave_room', () => {
    removeSocketFromCurrentRoom(socket);
  });

  socket.on('disconnect', () => {
    removeSocketFromCurrentRoom(socket);
  });
});

httpServer.listen(PORT, HOST, () => {
  const lanAddresses = getLocalIPv4Addresses();
  console.log('\n==================================================');
  console.log('  Sliding Infinite Tic-Tac-Toe - LAN Server');
  console.log('==================================================');
  console.log(`  Local:   http://localhost:${PORT}`);
  if (lanAddresses.length > 0) {
    for (const item of lanAddresses) {
      console.log(`  LAN (${item.name}): http://${item.address}:${PORT}`);
    }
  } else {
    console.log('  LAN:     Tidak ada antarmuka jaringan IPv4 eksternal terdeteksi');
  }
  console.log('==================================================\n');
});
