import { Board } from './components/Board';
import { Controls } from './components/Controls';
import { DifficultySelector } from './components/DifficultySelector';
import { EvalBar } from './components/EvalBar';
import { FxOverlay } from './components/FxOverlay';
import { Header } from './components/Header';
import { ModeSelector } from './components/ModeSelector';
import { OnlinePanel } from './components/OnlinePanel';
import { ScoreBoard } from './components/ScoreBoard';
import { StatusBar } from './components/StatusBar';
import { MAX_PIECES_PER_PLAYER, countPieces } from './engine/rules';
import { useGame } from './hooks/useGame';
import { useTheme } from './hooks/useTheme';

export function App() {
  const { isDark, toggleTheme } = useTheme();
  const game = useGame();

  const countX = countPieces('X', game.board);
  const countO = countPieces('O', game.board);
  const activePieceCount = countPieces(game.currentPlayer, game.board);

  let labelX = 'Kamu';
  let labelO = 'GM AI (Hikaru/Gukesh)';
  if (game.gameMode === 'ai') {
    if (game.aiDifficulty === 'easy') labelO = 'AI Santai';
    else if (game.aiDifficulty === 'medium') labelO = 'AI Menengah';
    else labelO = 'GM AI (Hikaru/Gukesh)';
  } else if (game.gameMode === 'pvp') {
    labelX = 'Pemain 1';
    labelO = 'Pemain 2';
  } else {
    if (game.onlineRole === 'X') {
      labelX = 'Kamu (Host)';
      labelO = game.onlineOpponentConnected ? 'Lawan (Online)' : 'Menunggu...';
    } else if (game.onlineRole === 'O') {
      labelX = game.onlineOpponentConnected ? 'Lawan (Host)' : 'Menunggu...';
      labelO = 'Kamu (Online)';
    } else {
      labelX = 'Pemain 1 (X)';
      labelO = 'Pemain 2 (O)';
    }
  }

  let phaseLabel = 'Fase Penempatan';
  let phaseBadgeClass =
    'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300';
  let statusText = 'Giliranmu (X): Pilih kotak kosong';

  if (game.gameMode === 'online' && !game.onlineRoomCode) {
    phaseLabel = 'Mode Online (Firebase)';
    phaseBadgeClass =
      'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300';
    statusText = 'Buat room baru atau masukkan kode 4 huruf untuk mulai.';
  } else if (game.gameMode === 'online' && !game.onlineOpponentConnected) {
    phaseLabel = `Room ${game.onlineRoomCode}`;
    phaseBadgeClass =
      'bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 animate-pulse';
    statusText = 'Bagikan kode room ke temanmu untuk mulai bermain.';
  } else if (game.gameOver && game.winner) {
    phaseLabel = 'Permainan Selesai';
    phaseBadgeClass =
      'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300';
    if (game.gameMode === 'ai') {
      statusText =
        game.winner === 'X'
          ? '🎉 Luar biasa! Kamu berhasil mengalahkan AI!'
          : '🤖 AI Menang! Coba strategi baru.';
    } else if (game.gameMode === 'online') {
      statusText =
        game.winner === game.onlineRole
          ? '🎉 Kamu Menang di duel Online!'
          : `Pemain ${game.winner} (Lawan) Menang!`;
    } else {
      statusText = `🎉 Pemain ${game.winner} Menang!`;
    }
  } else if (game.isAiThinking) {
    phaseLabel = game.aiDifficulty === 'gm' ? 'GM Thinking...' : 'AI Berpikir...';
    phaseBadgeClass =
      'bg-slate-900 dark:bg-slate-800 text-amber-400 dark:ring-1 dark:ring-amber-400/40 animate-pulse';
    statusText =
      game.aiDifficulty === 'gm'
        ? 'GM sedang menghitung variasi terbaik...'
        : 'AI sedang menentukan langkah...';
  } else {
    const isSlidePhase = activePieceCount >= MAX_PIECES_PER_PLAYER;
    phaseLabel = isSlidePhase ? 'Fase Geser' : 'Fase Penempatan';
    phaseBadgeClass = isSlidePhase
      ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
      : 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300';

    const isMyOnlineTurn =
      game.gameMode === 'online' && game.currentPlayer === game.onlineRole;
    if (game.gameMode === 'online' && !isMyOnlineTurn) {
      statusText = `Menunggu langkah lawan (${game.currentPlayer})...`;
    } else {
      const playerLabel =
        (game.gameMode === 'ai' && game.currentPlayer === 'X') || isMyOnlineTurn
          ? `Giliranmu (${game.currentPlayer})`
          : `Giliran ${game.currentPlayer}`;

      if (!isSlidePhase) {
        statusText = `${playerLabel}: Pilih kotak kosong`;
      } else if (game.selectedIndex !== null) {
        statusText = `${playerLabel}: Pilih kotak hijau tujuan geser`;
      } else {
        statusText = `${playerLabel}: Pilih bidakmu untuk digeser`;
      }
    }
  }

  const showLoopBadge =
    game.isBreakingLoop &&
    !game.gameOver &&
    game.gameMode === 'ai' &&
    game.aiDifficulty === 'gm';

  return (
    <>
      <FxOverlay />
      <main className="w-full max-w-md mx-auto flex flex-col gap-5 sm:gap-6">
        <Header isDark={isDark} onToggleTheme={toggleTheme} />

        <ModeSelector mode={game.gameMode} onChange={game.setGameMode} />

        {game.gameMode === 'online' && (
          <OnlinePanel
            roomCode={game.onlineRoomCode}
            role={game.onlineRole}
            opponentConnected={game.onlineOpponentConnected}
            statusLabel={game.onlineStatusLabel}
            statusTone={game.onlineStatusTone}
            onCreateRoom={() => void game.createOnlineRoom()}
            onJoinRoom={(code) => void game.joinOnlineRoom(code)}
            onLeaveRoom={() => void game.leaveOnlineRoom()}
            onCopyCode={game.copyOnlineRoomCode}
          />
        )}

        {game.gameMode === 'ai' && (
          <DifficultySelector
            difficulty={game.aiDifficulty}
            onChange={game.setAiDifficulty}
          />
        )}

        <ScoreBoard
          currentPlayer={game.currentPlayer}
          gameOver={game.gameOver}
          scores={game.scores}
          countX={countX}
          countO={countO}
          labelX={labelX}
          labelO={labelO}
        />

        <StatusBar
          phaseLabel={phaseLabel}
          phaseBadgeClass={phaseBadgeClass}
          showLoopBadge={showLoopBadge}
          statusText={statusText}
          toast={game.toast}
        />

        <EvalBar evalResult={game.evalResult} />

        <Board
          board={game.board}
          selectedIndex={game.selectedIndex}
          validMoves={game.validMoves}
          winningLine={game.winningLine}
          animTrigger={game.animTrigger}
          shakeTrigger={game.shakeTrigger}
          onCellClick={game.handleCellClick}
        />

        <Controls
          onResetBoard={game.resetBoard}
          onResetScores={game.resetScores}
        />
      </main>
    </>
  );
}
