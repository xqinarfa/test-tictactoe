import { checkWinner, countPieces } from '../engine/rules';
import type {
  AiDifficulty,
  Board,
  EvalResult,
  GameMode,
  Player,
} from '../types/game';
import {
  animateBoardUpdates,
  animateToast,
  triggerEndgameFx,
} from './fx';

export interface UiState {
  gameMode: GameMode;
  aiDifficulty: AiDifficulty;
  currentPlayer: Player;
  gameOver: boolean;
  isAiThinking: boolean;
  board: Board;
  scores: { X: number; O: number };
  selectedIndex: number | null;
  validMoves: number[];
  winningLine: number[];
  lastPlacedOrMovedIndex: number | null;
  pendingAnimType: 'place' | 'slide' | null;
  pendingSlideFrom: number | null;
  lastShakeIndex: number | null;
  isBreakingLoop: boolean;
  lanRoomCode: string | null;
  lanRole: Player | null;
  lanOpponentConnected: boolean;
  lanConnected: boolean;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

function getEl<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required DOM element #${id}`);
  }
  return el as T;
}

export function showToast(message: string): void {
  const toast = document.getElementById('toast-box');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.remove('hidden');
  animateToast(toast);

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add('hidden');
  }, 2800);
}

export function hideToast(): void {
  const toast = document.getElementById('toast-box');
  if (toast) toast.classList.add('hidden');
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
}

export function updateModeControls(state: UiState): void {
  const aiBtn = getEl<HTMLButtonElement>('mode-ai-btn');
  const pvpBtn = getEl<HTMLButtonElement>('mode-pvp-btn');
  const lanBtn = getEl<HTMLButtonElement>('mode-lan-btn');
  const diffContainer = getEl<HTMLDivElement>('difficulty-container');
  const lanPanel = getEl<HTMLElement>('lan-panel');
  const labelX = getEl<HTMLParagraphElement>('label-x');
  const labelO = getEl<HTMLParagraphElement>('label-o');

  const activeTab =
    'py-2.5 px-2 rounded-lg text-xs sm:text-sm font-semibold transition-all bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm';
  const inactiveTab =
    'py-2.5 px-2 rounded-lg text-xs sm:text-sm font-semibold transition-all text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100';

  aiBtn.className = state.gameMode === 'ai' ? activeTab : inactiveTab;
  pvpBtn.className = state.gameMode === 'pvp' ? activeTab : inactiveTab;
  lanBtn.className = state.gameMode === 'lan' ? activeTab : inactiveTab;

  if (state.gameMode === 'ai') {
    diffContainer.classList.remove('hidden');
    lanPanel.classList.add('hidden');
    labelX.textContent = 'Kamu';
    if (state.aiDifficulty === 'easy') labelO.textContent = 'AI Santai';
    else if (state.aiDifficulty === 'medium') labelO.textContent = 'AI Menengah';
    else labelO.textContent = 'GM AI (Hikaru/Gukesh)';
  } else if (state.gameMode === 'pvp') {
    diffContainer.classList.add('hidden');
    lanPanel.classList.add('hidden');
    labelX.textContent = 'Pemain 1';
    labelO.textContent = 'Pemain 2';
  } else {
    diffContainer.classList.add('hidden');
    lanPanel.classList.remove('hidden');
    if (state.lanRole === 'X') {
      labelX.textContent = 'Kamu (Host)';
      labelO.textContent = state.lanOpponentConnected ? 'Lawan (LAN)' : 'Menunggu...';
    } else if (state.lanRole === 'O') {
      labelX.textContent = state.lanOpponentConnected ? 'Lawan (Host)' : 'Menunggu...';
      labelO.textContent = 'Kamu (LAN)';
    } else {
      labelX.textContent = 'Pemain 1 (X)';
      labelO.textContent = 'Pemain 2 (O)';
    }
  }

  const easyBtn = getEl<HTMLButtonElement>('diff-easy-btn');
  const medBtn = getEl<HTMLButtonElement>('diff-medium-btn');
  const gmBtn = getEl<HTMLButtonElement>('diff-gm-btn');

  const inactiveClass =
    'py-2 px-2 rounded-lg text-xs font-semibold transition-all text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100';
  easyBtn.className = inactiveClass;
  medBtn.className = inactiveClass;
  gmBtn.className = inactiveClass;

  if (state.aiDifficulty === 'easy') {
    easyBtn.className =
      'py-2 px-2 rounded-lg text-xs font-semibold transition-all bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm';
  } else if (state.aiDifficulty === 'medium') {
    medBtn.className =
      'py-2 px-2 rounded-lg text-xs font-semibold transition-all bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm';
  } else {
    gmBtn.className =
      'py-2 px-2 rounded-lg text-xs font-bold transition-all bg-slate-900 dark:bg-slate-950 text-amber-400 dark:ring-1 dark:ring-amber-400/50 shadow-sm';
  }

  updateLanPanel(state);
}

export function updateLanPanel(state: UiState): void {
  const connStatus = getEl('lan-conn-status');
  const lobby = getEl('lan-lobby');
  const activeRoom = getEl('lan-room-active');
  const roomCodeEl = getEl('lan-room-code');
  const roleBadge = getEl('lan-role-badge');
  const opponentStatus = getEl('lan-opponent-status');

  if (state.lanConnected) {
    connStatus.textContent = 'Server Terhubung';
    connStatus.className =
      'text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300';
  } else {
    connStatus.textContent = 'Terputus / Menghubungkan...';
    connStatus.className =
      'text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300';
  }

  if (state.lanRoomCode) {
    lobby.classList.add('hidden');
    activeRoom.classList.remove('hidden');
    roomCodeEl.textContent = state.lanRoomCode;

    if (state.lanRole === 'X') {
      roleBadge.textContent = 'Kamu: X';
      roleBadge.className =
        'text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300';
    } else {
      roleBadge.textContent = 'Kamu: O';
      roleBadge.className =
        'text-xs font-bold px-2.5 py-1 rounded-lg bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300';
    }

    if (state.lanOpponentConnected) {
      opponentStatus.textContent = 'Lawan terhubung, siap bermain!';
      opponentStatus.className = 'text-xs font-semibold text-emerald-600 dark:text-emerald-400';
    } else {
      opponentStatus.textContent = 'Menunggu lawan bergabung ke room...';
      opponentStatus.className = 'text-xs font-semibold text-amber-600 dark:text-amber-400';
    }
  } else {
    lobby.classList.remove('hidden');
    activeRoom.classList.add('hidden');
  }
}

export function renderBoard(
  state: UiState,
  onCellClick: (index: number) => void,
): void {
  const boardEl = getEl<HTMLDivElement>('board');
  boardEl.innerHTML = '';

  let animatedMark: HTMLElement | null = null;
  const winCells: HTMLElement[] = [];
  const validDots: HTMLElement[] = [];

  for (let i = 0; i < 9; i++) {
    const val = state.board[i];
    const isSelected = state.selectedIndex === i;
    const isValidTarget = state.validMoves.includes(i);
    const isWinCell = state.winningLine.includes(i);
    const isShaking = state.lastShakeIndex === i;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-label', `Kotak ${i + 1}`);
    btn.addEventListener('click', () => onCellClick(i));

    let baseClasses =
      'cell-btn relative flex items-center justify-center rounded-2xl text-4xl sm:text-5xl font-extrabold border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 dark:focus-visible:ring-indigo-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 ';

    if (isWinCell) {
      baseClasses +=
        val === 'X'
          ? 'bg-indigo-100 dark:bg-indigo-950/80 border-indigo-500 dark:border-indigo-400 text-indigo-600 dark:text-indigo-400 shadow-md '
          : 'bg-rose-100 dark:bg-rose-950/80 border-rose-500 dark:border-rose-400 text-rose-500 dark:text-rose-400 shadow-md ';
      winCells.push(btn);
    } else if (isSelected) {
      baseClasses +=
        'bg-slate-50 dark:bg-slate-800 border-slate-900 dark:border-amber-400 ring-2 ring-slate-900 dark:ring-amber-400 ring-offset-2 dark:ring-offset-slate-900 scale-[1.03] shadow-md ';
    } else if (isValidTarget) {
      baseClasses +=
        'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400 dark:border-emerald-500/80 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 cursor-pointer ';
    } else if (val !== null) {
      baseClasses +=
        'bg-slate-50/90 dark:bg-slate-800/90 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 cursor-pointer ';
    } else {
      baseClasses +=
        'bg-slate-50/50 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-700/70 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 cursor-pointer ';
    }

    if (isShaking) {
      baseClasses += 'border-amber-400 dark:border-amber-400 bg-amber-50 dark:bg-amber-950/50 ';
    }

    btn.className = baseClasses;

    const coordSpan = document.createElement('span');
    coordSpan.className =
      'absolute top-1.5 left-2 text-[10px] font-semibold text-slate-300 dark:text-slate-600 pointer-events-none';
    coordSpan.textContent = String(i + 1);
    btn.appendChild(coordSpan);

    if (val === 'X' || val === 'O') {
      const mark = document.createElement('span');
      const colorClass =
        val === 'X'
          ? 'text-indigo-600 dark:text-indigo-400'
          : 'text-rose-500 dark:text-rose-400';
      mark.className = `${colorClass} pointer-events-none inline-block`;
      mark.textContent = val;
      btn.appendChild(mark);
      if (state.lastPlacedOrMovedIndex === i && state.pendingAnimType) {
        animatedMark = mark;
      }
    } else if (isValidTarget) {
      const dot = document.createElement('span');
      dot.className =
        'w-3.5 h-3.5 rounded-full bg-emerald-400/80 dark:bg-emerald-400 pointer-events-none';
      btn.appendChild(dot);
      validDots.push(dot);
    }

    boardEl.appendChild(btn);
  }

  animateBoardUpdates({
    boardEl,
    animatedMark,
    animType: state.pendingAnimType,
    slideFrom: state.pendingSlideFrom,
    slideTo: state.lastPlacedOrMovedIndex,
    validDots,
    winCells,
  });

  state.pendingAnimType = null;
  state.pendingSlideFrom = null;
}

export function renderUI(
  state: UiState,
  onCellClick: (index: number) => void,
): void {
  updateModeControls(state);

  const countX = countPieces('X', state.board);
  const countO = countPieces('O', state.board);

  getEl('score-x').textContent = String(state.scores.X);
  getEl('score-o').textContent = String(state.scores.O);
  getEl('count-x').textContent = `Bidak: ${countX} / 3`;
  getEl('count-o').textContent = `Bidak: ${countO} / 3`;

  const cardX = getEl('card-x');
  const cardO = getEl('card-o');
  const phaseBadge = getEl('phase-badge');
  const loopBadge = getEl('loop-badge');
  const statusText = getEl('status-text');

  if (!state.gameOver && state.currentPlayer === 'X') {
    cardX.className =
      'bg-white dark:bg-slate-900 rounded-2xl p-4 border-2 border-indigo-500 dark:border-indigo-400 shadow-sm transition-all flex items-center justify-between';
    cardO.className =
      'bg-white dark:bg-slate-900 rounded-2xl p-4 border-2 border-transparent shadow-sm transition-all flex items-center justify-between opacity-75';
  } else if (!state.gameOver && state.currentPlayer === 'O') {
    cardX.className =
      'bg-white dark:bg-slate-900 rounded-2xl p-4 border-2 border-transparent shadow-sm transition-all flex items-center justify-between opacity-75';
    cardO.className =
      'bg-white dark:bg-slate-900 rounded-2xl p-4 border-2 border-rose-500 dark:border-rose-400 shadow-sm transition-all flex items-center justify-between';
  } else {
    cardX.className =
      'bg-white dark:bg-slate-900 rounded-2xl p-4 border-2 border-slate-200 dark:border-slate-800 shadow-sm transition-all flex items-center justify-between';
    cardO.className =
      'bg-white dark:bg-slate-900 rounded-2xl p-4 border-2 border-slate-200 dark:border-slate-800 shadow-sm transition-all flex items-center justify-between';
  }

  if (
    state.isBreakingLoop &&
    !state.gameOver &&
    state.gameMode === 'ai' &&
    state.aiDifficulty === 'gm'
  ) {
    loopBadge.classList.remove('hidden');
  } else {
    loopBadge.classList.add('hidden');
  }

  const activePieceCount = countPieces(state.currentPlayer, state.board);

  if (state.gameMode === 'lan' && !state.lanRoomCode) {
    phaseBadge.textContent = 'Mode Online LAN';
    phaseBadge.className =
      'text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300';
    statusText.textContent = 'Buat room baru atau masukkan kode room untuk mulai.';
  } else if (state.gameMode === 'lan' && !state.lanOpponentConnected) {
    phaseBadge.textContent = `Room ${state.lanRoomCode}`;
    phaseBadge.className =
      'text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 animate-pulse';
    statusText.textContent = 'Bagikan kode room ke temanmu di Wi-Fi yang sama.';
  } else if (state.gameOver) {
    const winner = checkWinner('X', state.board) ? 'X' : 'O';
    triggerEndgameFx(winner, state.gameMode, state.lanRole);
    phaseBadge.textContent = 'Permainan Selesai';
    phaseBadge.className =
      'text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300';

    if (state.gameMode === 'ai') {
      statusText.textContent =
        winner === 'X'
          ? '🎉 Luar biasa! Kamu berhasil mengalahkan AI!'
          : '🤖 AI Menang! Coba strategi baru.';
    } else if (state.gameMode === 'lan') {
      statusText.textContent =
        winner === state.lanRole
          ? '🎉 Kamu Menang di duel LAN!'
          : `Pemain ${winner} (Lawan) Menang!`;
    } else {
      statusText.textContent = `🎉 Pemain ${winner} Menang!`;
    }
  } else if (state.isAiThinking) {
    phaseBadge.textContent =
      state.aiDifficulty === 'gm' ? 'GM Thinking...' : 'AI Berpikir...';
    phaseBadge.className =
      'text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-slate-900 dark:bg-slate-800 text-amber-400 dark:ring-1 dark:ring-amber-400/40 animate-pulse';
    statusText.textContent =
      state.aiDifficulty === 'gm'
        ? 'GM sedang menghitung variasi terbaik...'
        : 'AI sedang menentukan langkah...';
  } else {
    const isSlidePhase = activePieceCount >= 3;
    phaseBadge.textContent = isSlidePhase ? 'Fase Geser' : 'Fase Penempatan';
    phaseBadge.className = isSlidePhase
      ? 'text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
      : 'text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300';

    const isMyLanTurn =
      state.gameMode === 'lan' && state.currentPlayer === state.lanRole;

    if (state.gameMode === 'lan' && !isMyLanTurn) {
      statusText.textContent = `Menunggu langkah lawan (${state.currentPlayer})...`;
    } else {
      const playerLabel =
        (state.gameMode === 'ai' && state.currentPlayer === 'X') || isMyLanTurn
          ? `Giliranmu (${state.currentPlayer})`
          : `Giliran ${state.currentPlayer}`;

      if (!isSlidePhase) {
        statusText.textContent = `${playerLabel}: Pilih kotak kosong`;
      } else if (state.selectedIndex !== null) {
        statusText.textContent = `${playerLabel}: Pilih kotak hijau tujuan geser`;
      } else {
        statusText.textContent = `${playerLabel}: Pilih bidakmu untuk digeser`;
      }
    }
  }

  renderBoard(state, onCellClick);
}

export function updateEvaluationDisplay(evalResult: EvalResult): void {
  const evalLabel = document.getElementById('eval-label');
  const evalBarX = document.getElementById('eval-bar-x');
  if (!evalLabel || !evalBarX) return;

  if (evalResult.winner === 'X') {
    evalLabel.textContent = 'X Menang';
    evalBarX.style.width = '100%';
    return;
  }
  if (evalResult.winner === 'O') {
    evalLabel.textContent = 'O Menang';
    evalBarX.style.width = '0%';
    return;
  }

  const scoreForX = evalResult.scoreForX;

  if (scoreForX >= 900) {
    const plies = Math.max(1, Math.round((1000 - scoreForX) / 10));
    evalLabel.textContent = `+M${Math.ceil(plies / 2)}`;
    evalBarX.style.width = '96%';
  } else if (scoreForX <= -900) {
    const plies = Math.max(1, Math.round((1000 + scoreForX) / 10));
    evalLabel.textContent = `-M${Math.ceil(plies / 2)}`;
    evalBarX.style.width = '4%';
  } else {
    const pawns = scoreForX / 20;
    const formatted = (pawns > 0.05 ? '+' : '') + pawns.toFixed(1);
    evalLabel.textContent = formatted === '-0.0' ? '0.0' : formatted;

    const pct = Math.max(10, Math.min(90, 50 + pawns * 10));
    evalBarX.style.width = `${pct}%`;
  }
}
