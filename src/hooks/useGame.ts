import { useCallback, useEffect, useRef, useState } from 'react';
import {
  MAX_PIECES_PER_PLAYER,
  checkWinner,
  countPieces,
  getPositionKey,
  getValidSlidesForCell,
} from '../engine/rules';
import {
  calculateOnlinePointsDelta,
  createEmptyPlayerStats,
  formatOnlineResultToast,
} from '../engine/scoring';
import {
  FirebaseRoomClient,
  getOrCreatePlayerId,
  isFirebaseConfigured,
  sanitizeNickname,
  type FirebaseRoomCallbacks,
} from '../network/firebaseClient';
import type {
  AiDifficulty,
  Board,
  EvalResult,
  GameMode,
  LeaderboardEntry,
  Move,
  OnlineRoundResult,
  OnlineStatusTone,
  Player,
  PlayerStats,
} from '../types/game';
import { resetWinFx, triggerEndgameFx } from '../ui/fx';
import { AiWorkerClient } from '../worker/aiClient';

export interface AnimTrigger {
  type: 'place' | 'slide';
  to: number;
  from: number | null;
  nonce: number;
}

export interface ShakeTrigger {
  index: number;
  nonce: number;
}

export interface ToastState {
  message: string;
  nonce: number;
}

const NICKNAME_STORAGE_KEY = 'player_nickname';
const PROCESSED_ROUNDS_KEY = 'processed_online_rounds';
const TOAST_DURATION_MS = 2800;

function loadProcessedRoundKeys(): Set<string> {
  try {
    const raw = localStorage.getItem(PROCESSED_ROUNDS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? new Set(parsed.filter((item): item is string => typeof item === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

function saveProcessedRoundKey(key: string, keys: Set<string>): void {
  keys.add(key);
  const trimmed = Array.from(keys).slice(-40);
  try {
    localStorage.setItem(PROCESSED_ROUNDS_KEY, JSON.stringify(trimmed));
  } catch {
    // Abaikan jika storage penuh / tidak tersedia
  }
}

function getStoredNickname(): string {
  try {
    return sanitizeNickname(localStorage.getItem(NICKNAME_STORAGE_KEY) ?? '');
  } catch {
    return '';
  }
}

const createEmptyBoard = (): Board => Array(9).fill(null);

export function useGame() {
  const [gameMode, setGameModeState] = useState<GameMode>('ai');
  const [aiDifficulty, setAiDifficultyState] = useState<AiDifficulty>('gm');
  const [board, setBoard] = useState<Board>(createEmptyBoard);
  const [currentPlayer, setCurrentPlayer] = useState<Player>('X');
  const [scores, setScores] = useState<{ X: number; O: number }>({ X: 0, O: 0 });
  const [gameOver, setGameOver] = useState(false);
  const [winner, setWinner] = useState<Player | null>(null);
  const [winningLine, setWinningLine] = useState<number[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [validMoves, setValidMoves] = useState<number[]>([]);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [isBreakingLoop, setIsBreakingLoop] = useState(false);
  const [evalResult, setEvalResult] = useState<EvalResult>({
    winner: null,
    scoreForX: 0,
  });

  // Animasi & feedback
  const [animTrigger, setAnimTrigger] = useState<AnimTrigger | null>(null);
  const [shakeTrigger, setShakeTrigger] = useState<ShakeTrigger | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  // State Multiplayer Online (Firebase Realtime Database)
  const [nickname, setNicknameState] = useState<string>(getStoredNickname);
  const [onlineNicknames, setOnlineNicknames] = useState<{
    X: string;
    O: string;
  }>({ X: '', O: '' });
  const [onlineRoomCode, setOnlineRoomCode] = useState<string | null>(null);
  const [onlineRole, setOnlineRole] = useState<Player | null>(null);
  const [onlineOpponentConnected, setOnlineOpponentConnected] = useState(false);
  const [onlineStatusLabel, setOnlineStatusLabel] = useState(
    isFirebaseConfigured ? 'Siap' : 'Config Belum Diisi',
  );
  const [onlineStatusTone, setOnlineStatusTone] = useState<OnlineStatusTone>(
    isFirebaseConfigured ? 'neutral' : 'amber',
  );
  const [lastOnlineResult, setLastOnlineResult] =
    useState<OnlineRoundResult | null>(null);
  const [playerStats, setPlayerStats] = useState<PlayerStats>(
    createEmptyPlayerStats,
  );
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [isLeaderboardLoading, setIsLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);

  // Refs untuk nilai yang dibaca callback async & worker
  const playerIdRef = useRef<string>(getOrCreatePlayerId());
  const nicknameRef = useRef<string>(nickname);
  const onlineRoleRef = useRef<Player | null>(null);
  const onlineRoundIdRef = useRef<number>(0);
  const onlineLastWinnerRef = useRef<Player | null>(null);
  const processedRoundsRef = useRef<Set<string>>(loadProcessedRoundKeys());
  const aiClientRef = useRef<AiWorkerClient | null>(null);
  const firebaseClientRef = useRef<FirebaseRoomClient | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastDeadlineRef = useRef<{ remaining: number; startedAt: number; nonce: number } | null>(null);
  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runAiTurnRef = useRef<
    | ((
        currentBoard: Board,
        difficulty: AiDifficulty,
        currentScores: { X: number; O: number },
      ) => Promise<void>)
    | null
  >(null);
  const gameGenRef = useRef(0);
  const evalGenRef = useRef(0);
  const nonceRef = useRef(0);

  // Pelacakan Anti-Repetition & Anti-Undo untuk GM Mode
  const positionCountsRef = useRef(new Map<string, number>());
  const lastGmMoveRef = useRef<Move | null>(null);
  const gmMoveHistoryRef = useRef<string[]>([]);
  const lastPlayerMoveRef = useRef<{ from: number; to: number } | null>(null);
  const playerJustUndidRef = useRef(false);

  const scheduleToastDismiss = useCallback((nonce: number, duration: number) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastDeadlineRef.current = {
      remaining: duration,
      startedAt: Date.now(),
      nonce,
    };
    toastTimerRef.current = setTimeout(() => {
      toastDeadlineRef.current = null;
      setToast((prev) => (prev?.nonce === nonce ? null : prev));
    }, duration);
  }, []);

  const showToast = useCallback(
    (message: string) => {
      const nonce = ++nonceRef.current;
      setToast({ message, nonce });
      if (document.hidden) {
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastDeadlineRef.current = {
          remaining: TOAST_DURATION_MS,
          startedAt: Date.now(),
          nonce,
        };
      } else {
        scheduleToastDismiss(nonce, TOAST_DURATION_MS);
      }
    },
    [scheduleToastDismiss],
  );

  const hideToast = useCallback(() => {
    setToast(null);
    toastDeadlineRef.current = null;
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
  }, []);

  // Pause timer toast saat tab disembunyikan (Sonner principle)
  useEffect(() => {
    const onVisibilityChange = () => {
      const state = toastDeadlineRef.current;
      if (!state) return;
      if (document.hidden) {
        if (toastTimerRef.current) {
          clearTimeout(toastTimerRef.current);
          toastTimerRef.current = null;
        }
        const elapsed = Date.now() - state.startedAt;
        state.remaining = Math.max(400, state.remaining - elapsed);
      } else {
        scheduleToastDismiss(state.nonce, state.remaining);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [scheduleToastDismiss]);

  const setNickname = useCallback((raw: string) => {
    const cleaned = raw.slice(0, 14);
    setNicknameState(cleaned);
    try {
      const trimmed = sanitizeNickname(cleaned);
      if (trimmed) {
        localStorage.setItem(NICKNAME_STORAGE_KEY, trimmed);
      } else {
        localStorage.removeItem(NICKNAME_STORAGE_KEY);
      }
    } catch {
      // Abaikan jika storage tidak tersedia
    }
  }, []);

  const triggerShake = useCallback((index: number) => {
    const nonce = ++nonceRef.current;
    setShakeTrigger({ index, nonce });
    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    shakeTimerRef.current = setTimeout(() => {
      setShakeTrigger((prev) => (prev?.nonce === nonce ? null : prev));
    }, 380);
  }, []);

  const requestEvaluation = useCallback(
    async (nextBoard: Board, nextPlayer: Player) => {
      const client = aiClientRef.current;
      if (!client) return;
      const token = ++evalGenRef.current;
      try {
        const result = await client.evaluatePosition([...nextBoard], nextPlayer);
        if (token !== evalGenRef.current) return;
        setEvalResult(result);
      } catch (err) {
        console.error('Error evaluasi posisi:', err);
      }
    },
    [],
  );

  // Inisialisasi & cleanup worker + firebase client
  useEffect(() => {
    const workerClient = new AiWorkerClient();
    const firebaseClient = new FirebaseRoomClient();
    aiClientRef.current = workerClient;
    firebaseClientRef.current = firebaseClient;

    void requestEvaluation(createEmptyBoard(), 'X');
    void firebaseClient
      .fetchPlayerStats(playerIdRef.current)
      .then((stats) => setPlayerStats(stats));

    return () => {
      workerClient.terminate();
      firebaseClient.dispose();
      aiClientRef.current = null;
      firebaseClientRef.current = null;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    };
  }, [requestEvaluation]);

  useEffect(() => {
    nicknameRef.current = nickname;
  }, [nickname]);

  useEffect(() => {
    onlineRoleRef.current = onlineRole;
  }, [onlineRole]);

  const refreshLeaderboard = useCallback(async () => {
    const client = firebaseClientRef.current;
    if (!client) return;
    setIsLeaderboardLoading(true);
    setLeaderboardError(null);
    try {
      const [stats, topList] = await Promise.all([
        client.fetchPlayerStats(playerIdRef.current),
        client.fetchLeaderboard(10),
      ]);
      setPlayerStats(stats);
      setLeaderboard(topList);
    } catch (err) {
      console.error('Gagal memuat leaderboard:', err);
      setLeaderboardError('Gagal memuat leaderboard. Cek koneksi & rules Firebase.');
    } finally {
      setIsLeaderboardLoading(false);
    }
  }, []);

  // Efek menang / kalah (confetti & poop shower)
  useEffect(() => {
    if (gameOver && winner) {
      const winnerName =
        gameMode === 'online' ? onlineNicknames[winner] || undefined : undefined;
      triggerEndgameFx(winner, gameMode, onlineRole, winnerName);
    }
  }, [gameOver, winner, gameMode, onlineRole, onlineNicknames]);

  const resetLocalState = useCallback(
    (options?: { keepScores?: boolean; pushOnline?: boolean }) => {
      const keepScores = options?.keepScores ?? true;
      gameGenRef.current++;
      const empty = createEmptyBoard();

      setBoard(empty);
      setSelectedIndex(null);
      setValidMoves([]);
      setWinningLine([]);
      setWinner(null);
      setGameOver(false);
      setIsAiThinking(false);
      setIsBreakingLoop(false);
      setCurrentPlayer('X');
      setAnimTrigger(null);
      setShakeTrigger(null);

      if (!keepScores) {
        setScores({ X: 0, O: 0 });
      }

      positionCountsRef.current.clear();
      lastGmMoveRef.current = null;
      gmMoveHistoryRef.current = [];
      lastPlayerMoveRef.current = null;
      playerJustUndidRef.current = false;

      resetWinFx();
      hideToast();
      void aiClientRef.current?.resetTable();
      void requestEvaluation(empty, 'X');

      if (options?.pushOnline) {
        // lastWinner & roundId tetap dipertahankan agar Reset Skor/Mulai Ulang tidak dipakai farming +25
        void firebaseClientRef.current?.pushGameState({
          board: empty,
          currentPlayer: 'X',
          scores: keepScores ? scores : { X: 0, O: 0 },
          gameOver: false,
          winningLine: [],
          lastPlacedOrMovedIndex: null,
          lastResult: null,
          onError: showToast,
        });
        setLastOnlineResult(null);
      }
    },
    [hideToast, requestEvaluation, scores, showToast],
  );

  const finalizeTurn = useCallback(
    (
      nextBoard: Board,
      movingPlayer: Player,
      movedIndex: number,
      mode: GameMode,
      difficulty: AiDifficulty,
      currentScores: { X: number; O: number },
    ) => {
      const winLine = checkWinner(movingPlayer, nextBoard);
      if (winLine) {
        const nextScores = {
          ...currentScores,
          [movingPlayer]: currentScores[movingPlayer] + 1,
        };
        setBoard(nextBoard);
        setWinningLine(winLine);
        setWinner(movingPlayer);
        setGameOver(true);
        setScores(nextScores);
        setIsAiThinking(false);
        setSelectedIndex(null);
        setValidMoves([]);

        if (mode === 'online') {
          const nextRoundId = onlineRoundIdRef.current + 1;
          const scoring = calculateOnlinePointsDelta(
            onlineLastWinnerRef.current,
            movingPlayer,
          );
          const roundResult: OnlineRoundResult = {
            roundId: nextRoundId,
            winner: movingPlayer,
            delta: scoring.delta,
            isRematch: scoring.isRematch,
            isRevenge: scoring.isRevenge,
          };
          onlineRoundIdRef.current = nextRoundId;
          onlineLastWinnerRef.current = movingPlayer;
          setLastOnlineResult(roundResult);

          void firebaseClientRef.current?.pushGameState({
            board: nextBoard,
            currentPlayer: movingPlayer,
            scores: nextScores,
            gameOver: true,
            winningLine: [...winLine],
            lastPlacedOrMovedIndex: movedIndex,
            roundId: nextRoundId,
            lastWinner: movingPlayer,
            lastResult: roundResult,
            onError: showToast,
          });
        }
        void requestEvaluation(nextBoard, movingPlayer);
        return;
      }

      const nextPlayer: Player = movingPlayer === 'X' ? 'O' : 'X';
      setBoard(nextBoard);
      setCurrentPlayer(nextPlayer);
      setSelectedIndex(null);
      setValidMoves([]);

      if (mode === 'online') {
        void firebaseClientRef.current?.pushGameState({
          board: nextBoard,
          currentPlayer: nextPlayer,
          scores: currentScores,
          gameOver: false,
          winningLine: [],
          lastPlacedOrMovedIndex: movedIndex,
          onError: showToast,
        });
      }

      const key = getPositionKey(nextBoard, nextPlayer);
      positionCountsRef.current.set(
        key,
        (positionCountsRef.current.get(key) ?? 0) + 1,
      );

      if (nextPlayer === 'O') {
        setIsBreakingLoop(false);
      }

      void requestEvaluation(nextBoard, nextPlayer);

      if (mode === 'ai' && nextPlayer === 'O') {
        void runAiTurnRef.current?.(nextBoard, difficulty, currentScores);
      }
    },
    [requestEvaluation, showToast],
  );

  const runAiTurn = useCallback(
    async (
      currentBoard: Board,
      difficulty: AiDifficulty,
      currentScores: { X: number; O: number },
    ) => {
      const client = aiClientRef.current;
      if (!client) return;

      const token = gameGenRef.current;
      setIsAiThinking(true);
      const minDelayMs = difficulty === 'gm' ? 280 : 220;
      const startedAt = performance.now();

      try {
        const decision = await client.computeMove({
          board: [...currentBoard],
          difficulty,
          positionCounts: Array.from(positionCountsRef.current.entries()),
          lastGmMove: lastGmMoveRef.current,
          gmMoveHistory: [...gmMoveHistoryRef.current],
          playerJustUndid: playerJustUndidRef.current,
        });

        const elapsed = performance.now() - startedAt;
        if (elapsed < minDelayMs) {
          await new Promise((resolve) =>
            setTimeout(resolve, minDelayMs - elapsed),
          );
        }

        if (token !== gameGenRef.current) return;
        setIsAiThinking(false);

        if (!decision.move) {
          if (decision.toastMessage) showToast(decision.toastMessage);
          setCurrentPlayer('X');
          return;
        }

        if (decision.isBreakingLoop) setIsBreakingLoop(true);
        if (decision.toastMessage) showToast(decision.toastMessage);

        if (difficulty === 'gm') {
          lastGmMoveRef.current = decision.move;
          if (decision.move.type === 'slide' && decision.moveSig) {
            gmMoveHistoryRef.current.push(decision.moveSig);
            if (gmMoveHistoryRef.current.length > 4) {
              gmMoveHistoryRef.current.shift();
            }
          }
        }

        const nextBoard = [...currentBoard];
        if (decision.move.type === 'place') {
          nextBoard[decision.move.to] = 'O';
          setAnimTrigger({
            type: 'place',
            to: decision.move.to,
            from: null,
            nonce: ++nonceRef.current,
          });
          finalizeTurn(
            nextBoard,
            'O',
            decision.move.to,
            'ai',
            difficulty,
            currentScores,
          );
        } else {
          nextBoard[decision.move.from] = null;
          nextBoard[decision.move.to] = 'O';
          setAnimTrigger({
            type: 'slide',
            to: decision.move.to,
            from: decision.move.from,
            nonce: ++nonceRef.current,
          });
          finalizeTurn(
            nextBoard,
            'O',
            decision.move.to,
            'ai',
            difficulty,
            currentScores,
          );
        }
      } catch (err) {
        console.error('Error saat AI berpikir:', err);
        if (token === gameGenRef.current) {
          setIsAiThinking(false);
        }
      }
    },
    [finalizeTurn, showToast],
  );

  useEffect(() => {
    runAiTurnRef.current = runAiTurn;
  }, [runAiTurn]);

  const handleCellClick = useCallback(
    (index: number) => {
      if (gameOver || isAiThinking) return;
      if (gameMode === 'ai' && currentPlayer === 'O') return;

      if (gameMode === 'online') {
        if (!onlineRoomCode) {
          showToast('Buat atau gabung room terlebih dahulu.');
          return;
        }
        if (!onlineOpponentConnected) {
          showToast('Menunggu lawan bergabung ke room...');
          return;
        }
        if (currentPlayer !== onlineRole) {
          showToast(`Sekarang giliran lawan (${currentPlayer}).`);
          return;
        }
      }

      const pieceCount = countPieces(currentPlayer, board);

      // Fase 1: Penempatan bidak baru (< 3 bidak)
      if (pieceCount < MAX_PIECES_PER_PLAYER) {
        if (board[index] !== null) {
          triggerShake(index);
          showToast('Kotak sudah terisi! Pilih kotak kosong.');
          return;
        }

        if (currentPlayer === 'X') {
          playerJustUndidRef.current = false;
        }

        const nextBoard = [...board];
        nextBoard[index] = currentPlayer;
        setAnimTrigger({
          type: 'place',
          to: index,
          from: null,
          nonce: ++nonceRef.current,
        });
        finalizeTurn(
          nextBoard,
          currentPlayer,
          index,
          gameMode,
          aiDifficulty,
          scores,
        );
        return;
      }

      // Fase 2: Geser bidak (sudah memiliki 3 bidak)
      if (board[index] === currentPlayer) {
        if (selectedIndex === index) {
          setSelectedIndex(null);
          setValidMoves([]);
          return;
        }

        const moves = getValidSlidesForCell(index, board);
        if (moves.length === 0) {
          triggerShake(index);
          showToast('Bidak ini terblokir! Tidak bisa melompati bidak lain.');
          return;
        }

        setSelectedIndex(index);
        setValidMoves(moves);
        return;
      }

      if (selectedIndex !== null) {
        if (validMoves.includes(index)) {
          if (currentPlayer === 'X') {
            playerJustUndidRef.current = Boolean(
              lastPlayerMoveRef.current &&
                lastPlayerMoveRef.current.from === index &&
                lastPlayerMoveRef.current.to === selectedIndex,
            );
            lastPlayerMoveRef.current = { from: selectedIndex, to: index };
          }

          const nextBoard = [...board];
          nextBoard[selectedIndex] = null;
          nextBoard[index] = currentPlayer;
          setAnimTrigger({
            type: 'slide',
            to: index,
            from: selectedIndex,
            nonce: ++nonceRef.current,
          });
          finalizeTurn(
            nextBoard,
            currentPlayer,
            index,
            gameMode,
            aiDifficulty,
            scores,
          );
        } else if (board[index] === null) {
          triggerShake(index);
          showToast(
            'Jalur terhalang atau tidak lurus/diagonal! Tidak bisa melompati bidak lain.',
          );
        } else {
          triggerShake(index);
          showToast('Tidak bisa melompati atau menimpa bidak lawan!');
        }
      } else {
        showToast('Pilih salah satu bidakmu terlebih dahulu untuk digeser.');
      }
    },
    [
      aiDifficulty,
      board,
      currentPlayer,
      finalizeTurn,
      gameMode,
      gameOver,
      isAiThinking,
      onlineOpponentConnected,
      onlineRole,
      onlineRoomCode,
      scores,
      selectedIndex,
      showToast,
      triggerShake,
      validMoves,
    ],
  );

  const resetOnlineUiState = useCallback(() => {
    setOnlineRoomCode(null);
    setOnlineRole(null);
    onlineRoleRef.current = null;
    onlineRoundIdRef.current = 0;
    onlineLastWinnerRef.current = null;
    setLastOnlineResult(null);
    setOnlineNicknames({ X: '', O: '' });
    setOnlineOpponentConnected(false);
    setOnlineStatusLabel(isFirebaseConfigured ? 'Siap' : 'Config Belum Diisi');
    setOnlineStatusTone(isFirebaseConfigured ? 'neutral' : 'amber');
  }, []);

  const buildFirebaseCallbacks = useCallback(
    (): FirebaseRoomCallbacks => ({
      onStatusChange: (label, tone) => {
        setOnlineStatusLabel(label);
        setOnlineStatusTone(tone);
      },
      onOpponentJoined: (message) => {
        showToast(message);
      },
      onOpponentLeft: () => {
        onlineLastWinnerRef.current = null;
        showToast('Koneksi lawan terputus.');
      },
      onRoomClosed: (code) => {
        showToast(`Room ${code} telah ditutup.`);
        void firebaseClientRef.current?.leaveRoom();
        resetOnlineUiState();
        resetLocalState({ keepScores: false });
      },
      onToast: showToast,
      onRoomUpdate: (snapshot) => {
        onlineRoundIdRef.current = snapshot.roundId;
        onlineLastWinnerRef.current = snapshot.lastWinner;
        setOnlineRoomCode(snapshot.roomCode);
        setOnlineOpponentConnected(snapshot.opponentConnected);
        setOnlineNicknames(snapshot.nicknames);
        setLastOnlineResult(snapshot.lastResult);
        setBoard(snapshot.board);
        setCurrentPlayer(snapshot.currentPlayer);
        setScores(snapshot.scores);
        setGameOver(snapshot.gameOver);
        setWinningLine(snapshot.winningLine);
        setWinner(
          snapshot.gameOver
            ? checkWinner('X', snapshot.board)
              ? 'X'
              : 'O'
            : null,
        );
        if (!snapshot.gameOver) {
          resetWinFx();
        } else if (snapshot.lastResult && onlineRoleRef.current) {
          const roundKey = `${snapshot.roomCode}:${snapshot.lastResult.roundId}`;
          if (!processedRoundsRef.current.has(roundKey)) {
            saveProcessedRoundKey(roundKey, processedRoundsRef.current);
            const myRole = onlineRoleRef.current;
            const won = snapshot.lastResult.winner === myRole;
            const myName =
              snapshot.nicknames[myRole] || nicknameRef.current || 'Pemain';
            showToast(formatOnlineResultToast(snapshot.lastResult, myRole));
            void firebaseClientRef.current
              ?.recordPlayerMatchResult({
                playerId: playerIdRef.current,
                nickname: myName,
                won,
                delta: snapshot.lastResult.delta,
              })
              .then((updated) => {
                if (updated) setPlayerStats(updated);
              });
          }
        }
        setSelectedIndex(null);
        setValidMoves([]);
        setIsAiThinking(false);
        setIsBreakingLoop(false);
        void requestEvaluation(snapshot.board, snapshot.currentPlayer);
      },
    }),
    [requestEvaluation, resetLocalState, resetOnlineUiState, showToast],
  );

  const setGameMode = useCallback(
    (mode: GameMode) => {
      if (gameMode === 'online' && mode !== 'online' && onlineRoomCode) {
        void firebaseClientRef.current?.leaveRoom();
        resetOnlineUiState();
      }
      setGameModeState(mode);
      resetLocalState({ keepScores: false });
    },
    [gameMode, onlineRoomCode, resetLocalState, resetOnlineUiState],
  );

  const setAiDifficulty = useCallback(
    (level: AiDifficulty) => {
      setAiDifficultyState(level);
      resetLocalState({ keepScores: true });
    },
    [resetLocalState],
  );

  const resetBoard = useCallback(() => {
    resetLocalState({
      keepScores: true,
      pushOnline: gameMode === 'online' && Boolean(onlineRoomCode),
    });
  }, [gameMode, onlineRoomCode, resetLocalState]);

  const resetScores = useCallback(() => {
    resetLocalState({
      keepScores: false,
      pushOnline: gameMode === 'online' && Boolean(onlineRoomCode),
    });
  }, [gameMode, onlineRoomCode, resetLocalState]);

  const createOnlineRoom = useCallback(async () => {
    const client = firebaseClientRef.current;
    if (!client) return;
    const result = await client.createRoom(nickname, buildFirebaseCallbacks());
    if (result) {
      setNicknameState(result.nickname);
      try {
        localStorage.setItem(NICKNAME_STORAGE_KEY, result.nickname);
      } catch {
        // Abaikan jika storage tidak tersedia
      }
      setOnlineRoomCode(result.roomCode);
      setOnlineRole(result.role);
      onlineRoleRef.current = result.role;
      onlineRoundIdRef.current = 0;
      onlineLastWinnerRef.current = null;
      setOnlineNicknames({ X: result.nickname, O: '' });
      setOnlineOpponentConnected(false);
    }
  }, [buildFirebaseCallbacks, nickname]);

  const joinOnlineRoom = useCallback(
    async (code: string) => {
      const client = firebaseClientRef.current;
      if (!client) return;
      const result = await client.joinRoom(
        code,
        nickname,
        buildFirebaseCallbacks(),
      );
      if (result) {
        setNicknameState(result.nickname);
        try {
          localStorage.setItem(NICKNAME_STORAGE_KEY, result.nickname);
        } catch {
          // Abaikan jika storage tidak tersedia
        }
        setOnlineRoomCode(result.roomCode);
        setOnlineRole(result.role);
        onlineRoleRef.current = result.role;
      }
    },
    [buildFirebaseCallbacks, nickname],
  );

  const leaveOnlineRoom = useCallback(async () => {
    await firebaseClientRef.current?.leaveRoom();
    resetOnlineUiState();
    resetLocalState({ keepScores: false });
    showToast('Kamu keluar dari room.');
  }, [resetLocalState, resetOnlineUiState, showToast]);

  const copyOnlineRoomCode = useCallback(() => {
    if (!onlineRoomCode) return;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(onlineRoomCode).then(() => {
        showToast(`Kode room ${onlineRoomCode} disalin!`);
      });
    } else {
      showToast(`Kode room: ${onlineRoomCode}`);
    }
  }, [onlineRoomCode, showToast]);

  return {
    gameMode,
    aiDifficulty,
    board,
    currentPlayer,
    scores,
    gameOver,
    winner,
    winningLine,
    selectedIndex,
    validMoves,
    isAiThinking,
    isBreakingLoop,
    evalResult,
    animTrigger,
    shakeTrigger,
    toast,
    playerId: playerIdRef.current,
    playerStats,
    leaderboard,
    isLeaderboardLoading,
    leaderboardError,
    lastOnlineResult,
    nickname,
    onlineNicknames,
    onlineRoomCode,
    onlineRole,
    onlineOpponentConnected,
    onlineStatusLabel,
    onlineStatusTone,
    setNickname,
    refreshLeaderboard,
    setGameMode,
    setAiDifficulty,
    handleCellClick,
    resetBoard,
    resetScores,
    createOnlineRoom,
    joinOnlineRoom,
    leaveOnlineRoom,
    copyOnlineRoomCode,
  };
}
