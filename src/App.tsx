import { useState } from 'react';
import { Board } from './components/Board';
import { Controls } from './components/Controls';
import { DifficultySelector } from './components/DifficultySelector';
import { EvalBar } from './components/EvalBar';
import { FxOverlay } from './components/FxOverlay';
import { Header } from './components/Header';
import { LeaderboardModal } from './components/LeaderboardModal';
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
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState(false);

  const handleOpenLeaderboard = () => {
    setIsLeaderboardOpen(true);
    void game.refreshLeaderboard();
  };

  const countX = countPieces('X', game.board);
  const countO = countPieces('O', game.board);
  const activePieceCount = countPieces(game.currentPlayer, game.board);

  let titleX = 'Pemain X';
  let titleO = 'Pemain O';
  let labelX = 'Kamu';
  let labelO = 'GM AI (Hikaru/Gukesh)';
  let evalLabelX = 'X (Kamu)';
  let evalLabelO = 'O (Mesin)';

  if (game.gameMode === 'ai') {
    if (game.aiDifficulty === 'easy') labelO = 'AI Santai';
    else if (game.aiDifficulty === 'medium') labelO = 'AI Menengah';
    else labelO = 'GM AI (Hikaru/Gukesh)';
  } else if (game.gameMode === 'pvp') {
    labelX = 'Pemain 1';
    labelO = 'Pemain 2';
    evalLabelX = 'X (P1)';
    evalLabelO = 'O (P2)';
  } else {
    const nameX = game.onlineNicknames.X;
    const nameO = game.onlineNicknames.O;
    if (nameX) titleX = nameX;
    if (nameO) titleO = nameO;

    if (game.onlineRole === 'X') {
      labelX = 'Kamu (X • Host)';
      labelO = game.onlineOpponentConnected
        ? 'Lawan (O)'
        : 'Menunggu...';
    } else if (game.onlineRole === 'O') {
      labelX = game.onlineOpponentConnected
        ? 'Lawan (X • Host)'
        : 'Menunggu...';
      labelO = 'Kamu (O)';
    } else {
      labelX = 'Pemain 1 (X)';
      labelO = 'Pemain 2 (O)';
    }
    evalLabelX = nameX ? `${nameX} (X)` : 'X (Host)';
    evalLabelO = nameO ? `${nameO} (O)` : 'O (Tamu)';
  }

  let phaseLabel = 'Fase Penempatan';
  let phaseBadgeClass =
    'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300';
  let statusText = 'Giliranmu (X): Pilih kotak kosong';

  if (game.gameMode === 'online' && !game.onlineRoomCode) {
    phaseLabel = 'Mode Online (Firebase)';
    phaseBadgeClass =
      'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300';
    statusText = 'Isi nickname, lalu buat atau gabung room 4 huruf.';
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
      const winnerName =
        game.onlineNicknames[game.winner] || `Pemain ${game.winner}`;
      const result = game.lastOnlineResult;
      const pointTag =
        result && game.onlineRole
          ? result.winner === game.onlineRole
            ? ` (+${result.delta}${result.isRevenge ? ' Revenge' : result.isRematch ? ' Rematch' : ''})`
            : ` (-${result.delta})`
          : '';
      statusText =
        game.winner === game.onlineRole
          ? `🎉 ${winnerName} menang!${pointTag}`
          : `${winnerName} (Lawan) menang!${pointTag}`;
    } else {
      statusText = `🎉 Pemain ${game.winner} Menang!`;
    }
  } else if (game.isAiThinking) {
    phaseLabel =
      game.aiDifficulty === 'gm' ? 'GM Thinking...' : 'AI Berpikir...';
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
      const oppName = game.onlineNicknames[game.currentPlayer] || 'lawan';
      statusText = `Menunggu langkah ${oppName} (${game.currentPlayer})...`;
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
      <LeaderboardModal
        isOpen={isLeaderboardOpen}
        onClose={() => setIsLeaderboardOpen(false)}
        playerId={game.playerId}
        nickname={game.nickname}
        playerStats={game.playerStats}
        leaderboard={game.leaderboard}
        isLoading={game.isLeaderboardLoading}
        error={game.leaderboardError}
        onRefresh={() => void game.refreshLeaderboard()}
      />
      <main className="w-full max-w-md mx-auto flex flex-col gap-5 sm:gap-6">
        <Header
          isDark={isDark}
          onToggleTheme={toggleTheme}
          onOpenLeaderboard={handleOpenLeaderboard}
        />

        <ModeSelector mode={game.gameMode} onChange={game.setGameMode} />

        {game.gameMode === 'online' && (
          <OnlinePanel
            nickname={game.nickname}
            onNicknameChange={game.setNickname}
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
          titleX={titleX}
          titleO={titleO}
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

        <EvalBar
          evalResult={game.evalResult}
          labelX={evalLabelX}
          labelO={evalLabelO}
        />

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
