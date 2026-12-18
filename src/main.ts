import './style.css';
import {
  MAX_PIECES_PER_PLAYER,
  checkWinner,
  countPieces,
  getPositionKey,
  getValidSlidesForCell,
} from './engine/rules';
import { LanClient } from './network/lanClient';
import type {
  AiDifficulty,
  GameMode,
  LanRoomState,
  Move,
  Player,
} from './types/game';
import {
  hideToast,
  renderBoard,
  renderUI,
  showToast,
  updateEvaluationDisplay,
  updateModeControls,
  type UiState,
} from './ui/board';
import { animateBoardIntro, animateCellShake, resetWinFx } from './ui/fx';
import { initTheme, toggleTheme } from './ui/theme';
import { AiWorkerClient } from './worker/aiClient';

const aiClient = new AiWorkerClient();

const state: UiState = {
  gameMode: 'ai',
  aiDifficulty: 'gm',
  currentPlayer: 'X',
  gameOver: false,
  isAiThinking: false,
  board: Array(9).fill(null),
  scores: { X: 0, O: 0 },
  selectedIndex: null,
  validMoves: [],
  winningLine: [],
  lastPlacedOrMovedIndex: null,
  pendingAnimType: null,
  pendingSlideFrom: null,
  lastShakeIndex: null,
  isBreakingLoop: false,
  lanRoomCode: null,
  lanRole: null,
  lanOpponentConnected: false,
  lanConnected: false,
};

// Pelacakan Anti-Repetition & Anti-Undo untuk GM Mode
const positionCounts = new Map<string, number>();
let lastGmMove: Move | null = null;
let gmMoveHistory: string[] = [];
let lastPlayerMove: { from: number; to: number } | null = null;
let playerJustUndid = false;

// Token generasi untuk membatalkan hasil worker yang sudah usang
let gameGeneration = 0;
let evalGeneration = 0;

function applyLanRoomState(roomState: LanRoomState): void {
  state.lanRoomCode = roomState.roomCode;
  state.lanOpponentConnected = roomState.opponentConnected;
  state.board = [...roomState.board];
  state.currentPlayer = roomState.currentPlayer;
  state.scores = { ...roomState.scores };
  state.gameOver = roomState.gameOver;
  state.winningLine = [...roomState.winningLine];
  state.lastPlacedOrMovedIndex = roomState.lastPlacedOrMovedIndex;
  state.selectedIndex = null;
  state.validMoves = [];
  state.isAiThinking = false;
  state.isBreakingLoop = false;

  renderUI(state, handleCellClick);
  void requestEvaluationUpdate();
}

const lanClient = new LanClient({
  onConnect: () => {
    state.lanConnected = true;
    if (state.gameMode === 'lan') {
      renderUI(state, handleCellClick);
    }
  },
  onDisconnect: () => {
    state.lanConnected = false;
    state.lanRoomCode = null;
    state.lanRole = null;
    state.lanOpponentConnected = false;
    if (state.gameMode === 'lan') {
      renderUI(state, handleCellClick);
    }
  },
  onConnectError: () => {
    state.lanConnected = false;
    if (state.gameMode === 'lan') {
      showToast('Gagal terhubung ke server LAN (port 3000). Pastikan server menyala.');
      renderUI(state, handleCellClick);
    }
  },
  onRoomCreated: ({ roomCode, role, state: roomState }) => {
    state.lanRoomCode = roomCode;
    state.lanRole = role;
    applyLanRoomState(roomState);
    showToast(`Room ${roomCode} dibuat! Kamu bermain sebagai X.`);
  },
  onRoomJoined: ({ roomCode, role, state: roomState }) => {
    state.lanRoomCode = roomCode;
    state.lanRole = role;
    applyLanRoomState(roomState);
    showToast(`Berhasil bergabung ke Room ${roomCode} sebagai ${role}!`);
  },
  onOpponentJoined: ({ state: roomState }) => {
    applyLanRoomState(roomState);
    showToast('Lawan telah bergabung! Permainan dimulai.');
  },
  onOpponentLeft: ({ leftRole, state: roomState }) => {
    applyLanRoomState(roomState);
    showToast(`Pemain ${leftRole} keluar dari room.`);
  },
  onGameState: (roomState) => {
    applyLanRoomState(roomState);
  },
  onRoomError: (message) => {
    showToast(message);
  },
});

function triggerCellShake(index: number): void {
  state.lastShakeIndex = index;
  renderBoard(state, handleCellClick);
  const btn = document.querySelectorAll('#board > button')[index];
  if (btn) animateCellShake(btn);
  setTimeout(() => {
    if (state.lastShakeIndex === index) {
      state.lastShakeIndex = null;
      renderBoard(state, handleCellClick);
    }
  }, 380);
}

async function requestEvaluationUpdate(): Promise<void> {
  const token = ++evalGeneration;
  const boardSnapshot = [...state.board];
  const playerSnapshot = state.currentPlayer;

  try {
    const result = await aiClient.evaluatePosition(boardSnapshot, playerSnapshot);
    if (token !== evalGeneration) return;
    updateEvaluationDisplay(result);
  } catch (err) {
    console.error('Error evaluasi posisi:', err);
  }
}

function executePlacement(index: number, player: Player): void {
  if (player === 'X') {
    playerJustUndid = false;
  }
  state.board[index] = player;
  state.lastPlacedOrMovedIndex = index;
  state.pendingAnimType = 'place';
  state.pendingSlideFrom = null;
  state.selectedIndex = null;
  state.validMoves = [];
  finalizeTurn(player);
}

function executeSlide(fromIndex: number, toIndex: number, player: Player): void {
  if (player === 'X') {
    playerJustUndid = Boolean(
      lastPlayerMove &&
        lastPlayerMove.from === toIndex &&
        lastPlayerMove.to === fromIndex,
    );
    lastPlayerMove = { from: fromIndex, to: toIndex };
  }
  state.board[fromIndex] = null;
  state.board[toIndex] = player;
  state.lastPlacedOrMovedIndex = toIndex;
  state.pendingAnimType = 'slide';
  state.pendingSlideFrom = fromIndex;
  state.selectedIndex = null;
  state.validMoves = [];
  finalizeTurn(player);
}

function finalizeTurn(player: Player): void {
  const win = checkWinner(player, state.board);
  if (win) {
    state.gameOver = true;
    state.winningLine = win;
    state.scores[player]++;
    state.isAiThinking = false;
    renderUI(state, handleCellClick);
    void requestEvaluationUpdate();
    return;
  }

  state.currentPlayer = player === 'X' ? 'O' : 'X';

  const key = getPositionKey(state.board, state.currentPlayer);
  positionCounts.set(key, (positionCounts.get(key) || 0) + 1);

  if (state.currentPlayer === 'O') {
    state.isBreakingLoop = false;
  }

  renderUI(state, handleCellClick);
  void requestEvaluationUpdate();
  void triggerAiIfNeeded();
}

async function triggerAiIfNeeded(): Promise<void> {
  if (state.gameMode !== 'ai' || state.currentPlayer !== 'O' || state.gameOver) {
    return;
  }

  const token = gameGeneration;
  state.isAiThinking = true;
  renderUI(state, handleCellClick);

  const minDelayMs = state.aiDifficulty === 'gm' ? 280 : 220;
  const startedAt = performance.now();

  try {
    const decision = await aiClient.computeMove({
      board: [...state.board],
      difficulty: state.aiDifficulty,
      positionCounts: Array.from(positionCounts.entries()),
      lastGmMove,
      gmMoveHistory: [...gmMoveHistory],
      playerJustUndid,
    });

    const elapsed = performance.now() - startedAt;
    if (elapsed < minDelayMs) {
      await new Promise((resolve) => setTimeout(resolve, minDelayMs - elapsed));
    }

    if (token !== gameGeneration || state.gameOver || state.currentPlayer !== 'O') {
      return;
    }

    state.isAiThinking = false;

    if (!decision.move) {
      if (decision.toastMessage) showToast(decision.toastMessage);
      state.currentPlayer = 'X';
      renderUI(state, handleCellClick);
      return;
    }

    if (decision.isBreakingLoop) {
      state.isBreakingLoop = true;
    }
    if (decision.toastMessage) {
      showToast(decision.toastMessage);
    }

    if (state.aiDifficulty === 'gm') {
      lastGmMove = decision.move;
      if (decision.move.type === 'slide' && decision.moveSig) {
        gmMoveHistory.push(decision.moveSig);
        if (gmMoveHistory.length > 4) gmMoveHistory.shift();
      }
    }

    if (decision.move.type === 'place') {
      executePlacement(decision.move.to, 'O');
    } else {
      executeSlide(decision.move.from, decision.move.to, 'O');
    }
  } catch (err) {
    console.error('Error saat AI berpikir:', err);
    if (token === gameGeneration) {
      state.isAiThinking = false;
      renderUI(state, handleCellClick);
    }
  }
}

function handleCellClick(index: number): void {
  if (state.gameOver || state.isAiThinking) return;
  if (state.gameMode === 'ai' && state.currentPlayer === 'O') return;

  if (state.gameMode === 'lan') {
    if (!state.lanRoomCode) {
      showToast('Buat atau gabung room LAN terlebih dahulu.');
      return;
    }
    if (!state.lanOpponentConnected) {
      showToast('Menunggu lawan bergabung ke room...');
      return;
    }
    if (state.currentPlayer !== state.lanRole) {
      showToast(`Sekarang giliran lawan (${state.currentPlayer}).`);
      return;
    }
  }

  const pieceCount = countPieces(state.currentPlayer, state.board);

  // Fase 1: Penempatan bidak baru (kurang dari 3 bidak)
  if (pieceCount < MAX_PIECES_PER_PLAYER) {
    if (state.board[index] !== null) {
      triggerCellShake(index);
      showToast('Kotak sudah terisi! Pilih kotak kosong.');
      return;
    }
    if (state.gameMode === 'lan') {
      lanClient.sendMove({ type: 'place', from: null, to: index });
    } else {
      executePlacement(index, state.currentPlayer);
    }
    return;
  }

  // Fase 2: Geser bidak (sudah memiliki 3 bidak)
  if (state.board[index] === state.currentPlayer) {
    if (state.selectedIndex === index) {
      state.selectedIndex = null;
      state.validMoves = [];
      renderUI(state, handleCellClick);
      return;
    }

    const moves = getValidSlidesForCell(index, state.board);
    if (moves.length === 0) {
      triggerCellShake(index);
      showToast('Bidak ini terblokir! Tidak bisa melompati bidak lain.');
      return;
    }

    state.selectedIndex = index;
    state.validMoves = moves;
    renderUI(state, handleCellClick);
    return;
  }

  if (state.selectedIndex !== null) {
    if (state.validMoves.includes(index)) {
      if (state.gameMode === 'lan') {
        lanClient.sendMove({
          type: 'slide',
          from: state.selectedIndex,
          to: index,
        });
      } else {
        executeSlide(state.selectedIndex, index, state.currentPlayer);
      }
    } else if (state.board[index] === null) {
      triggerCellShake(index);
      showToast(
        'Jalur terhalang atau tidak lurus/diagonal! Tidak bisa melompati bidak lain.',
      );
    } else {
      triggerCellShake(index);
      showToast('Tidak bisa melompati atau menimpa bidak lawan!');
    }
  } else {
    showToast('Pilih salah satu bidakmu terlebih dahulu untuk digeser.');
  }
}

function resetLocalBoardState(): void {
  gameGeneration++;
  state.board = Array(9).fill(null);
  state.selectedIndex = null;
  state.validMoves = [];
  state.winningLine = [];
  state.lastPlacedOrMovedIndex = null;
  state.lastShakeIndex = null;
  state.gameOver = false;
  resetWinFx();
  state.isAiThinking = false;
  state.isBreakingLoop = false;
  state.currentPlayer = 'X';

  positionCounts.clear();
  lastGmMove = null;
  gmMoveHistory = [];
  lastPlayerMove = null;
  playerJustUndid = false;

  hideToast();
  void aiClient.resetTable();
  renderUI(state, handleCellClick);
  void requestEvaluationUpdate();
}

function resetBoard(): void {
  if (state.gameMode === 'lan' && state.lanRoomCode) {
    lanClient.resetBoard();
    return;
  }
  resetLocalBoardState();
}

function resetScores(): void {
  if (state.gameMode === 'lan' && state.lanRoomCode) {
    lanClient.resetScores();
    return;
  }
  state.scores = { X: 0, O: 0 };
  resetLocalBoardState();
}

function setGameMode(mode: GameMode): void {
  if (state.gameMode === 'lan' && mode !== 'lan' && state.lanRoomCode) {
    lanClient.leaveRoom();
    state.lanRoomCode = null;
    state.lanRole = null;
    state.lanOpponentConnected = false;
  }

  state.gameMode = mode;
  state.scores = { X: 0, O: 0 };

  if (mode === 'lan') {
    lanClient.connect();
  }

  updateModeControls(state);
  resetLocalBoardState();
}

function setDifficulty(level: AiDifficulty): void {
  state.aiDifficulty = level;
  updateModeControls(state);
  resetLocalBoardState();
}

function bindEvents(): void {
  document
    .getElementById('theme-toggle-btn')
    ?.addEventListener('click', () => {
      toggleTheme();
    });
  document
    .getElementById('mode-ai-btn')
    ?.addEventListener('click', () => setGameMode('ai'));
  document
    .getElementById('mode-pvp-btn')
    ?.addEventListener('click', () => setGameMode('pvp'));
  document
    .getElementById('mode-lan-btn')
    ?.addEventListener('click', () => setGameMode('lan'));
  document
    .getElementById('diff-easy-btn')
    ?.addEventListener('click', () => setDifficulty('easy'));
  document
    .getElementById('diff-medium-btn')
    ?.addEventListener('click', () => setDifficulty('medium'));
  document
    .getElementById('diff-gm-btn')
    ?.addEventListener('click', () => setDifficulty('gm'));
  document
    .getElementById('reset-board-btn')
    ?.addEventListener('click', resetBoard);
  document
    .getElementById('reset-scores-btn')
    ?.addEventListener('click', resetScores);

  document.getElementById('lan-create-btn')?.addEventListener('click', () => {
    lanClient.createRoom();
  });

  const codeInput = document.getElementById('lan-code-input') as HTMLInputElement | null;
  document.getElementById('lan-join-btn')?.addEventListener('click', () => {
    lanClient.joinRoom(codeInput?.value ?? '');
  });
  codeInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      lanClient.joinRoom(codeInput.value);
    }
  });

  document.getElementById('lan-leave-btn')?.addEventListener('click', () => {
    lanClient.leaveRoom();
    state.lanRoomCode = null;
    state.lanRole = null;
    state.lanOpponentConnected = false;
    state.scores = { X: 0, O: 0 };
    resetLocalBoardState();
  });

  document.getElementById('lan-copy-btn')?.addEventListener('click', () => {
    if (!state.lanRoomCode) return;
    void navigator.clipboard?.writeText(state.lanRoomCode).then(() => {
      showToast(`Kode room ${state.lanRoomCode} disalin!`);
    });
  });
}

initTheme();
bindEvents();
updateModeControls(state);
renderUI(state, handleCellClick);
const boardEl = document.getElementById('board');
if (boardEl) animateBoardIntro(boardEl);
void requestEvaluationUpdate();
