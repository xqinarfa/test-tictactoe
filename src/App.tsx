import { Analytics } from '@vercel/analytics/react';
import { useState } from 'react';
import { AbcGame } from './components/AbcGame';
import { Board } from './components/Board';
import { Controls } from './components/Controls';
import { DifficultySelector } from './components/DifficultySelector';
import { EvalBar } from './components/EvalBar';
import { FxOverlay } from './components/FxOverlay';
import { GameSwitcher } from './components/GameSwitcher';
import { Header } from './components/Header';
import { LeaderboardModal } from './components/LeaderboardModal';
import { ModeSelector } from './components/ModeSelector';
import { OnlinePanel } from './components/OnlinePanel';
import { ScoreBoard } from './components/ScoreBoard';
import { SnakesGame } from './components/SnakesGame';
import { SnowOverlay } from './components/SnowOverlay';
import { StatusBar, type PhaseTone } from './components/StatusBar';
import { MAX_PIECES_PER_PLAYER, countPieces } from './engine/rules';
import { useAbcGame } from './hooks/useAbcGame';
import { useGame } from './hooks/useGame';
import { useSnakesGame } from './hooks/useSnakesGame';
import { useSnow } from './hooks/useSnow';
import { useTheme } from './hooks/useTheme';
import type { ActiveGame } from './types/game';

export function App() {
  const { isDark, toggleTheme } = useTheme();
  const { snowEnabled, toggleSnow } = useSnow();
  const game = useGame();
  const [activeGame, setActiveGame] = useState<ActiveGame>('tictactoe');
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState(false);

  const abc = useAbcGame({
    playerId: game.playerId,
    nickname: game.nickname,
    onNicknamePersist: game.setNickname,
  });

  const snakes = useSnakesGame({
    playerId: game.playerId,
    nickname: game.nickname,
    onNicknamePersist: game.setNickname,
  });

  const handleSwitchGame = (nextGame: ActiveGame) => {
    if (nextGame === activeGame) return;
    if (activeGame === 'abc' && abc.room) {
      void abc.leaveRoom();
    } else if (activeGame === 'snakes' && snakes.onlineRoom) {
      void snakes.leaveOnlineRoom();
    } else if (activeGame === 'tictactoe' && game.onlineRoomCode) {
      void game.leaveOnlineRoom();
    }
    setActiveGame(nextGame);
  };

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
  let labelO = 'GM AI';
  let evalLabelX = 'X (Kamu)';
  let evalLabelO = 'O (Mesin)';

  if (game.gameMode === 'ai') {
    if (game.aiDifficulty === 'easy') labelO = 'AI Santai';
    else if (game.aiDifficulty === 'medium') labelO = 'AI Menengah';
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
      labelX = 'Kamu • Host';
      labelO = game.onlineOpponentConnected ? 'Lawan Online' : 'Menunggu...';
    } else if (game.onlineRole === 'O') {
      labelX = game.onlineOpponentConnected ? 'Lawan • Host' : 'Menunggu...';
      labelO = 'Kamu Online';
    } else {
      labelX = 'Pemain 1 (X)';
      labelO = 'Pemain 2 (O)';
    }
    evalLabelX = nameX ? `${nameX} (X)` : 'X (Host)';
    evalLabelO = nameO ? `${nameO} (O)` : 'O (Tamu)';
  }

  let phaseLabel = 'Fase Penempatan';
  let phaseTone: PhaseTone = 'indigo';
  let statusText = 'Giliranmu (X): Pilih kotak kosong.';

  if (game.gameMode === 'online' && !game.onlineRoomCode) {
    phaseLabel = 'Mode Online';
    phaseTone = 'neutral';
    statusText = 'Isi nickname, lalu buat atau gabung room 4 huruf.';
  } else if (game.gameMode === 'online' && !game.onlineOpponentConnected) {
    phaseLabel = `Room ${game.onlineRoomCode}`;
    phaseTone = 'amber';
    statusText = 'Bagikan kode room ke temanmu untuk mulai duel.';
  } else if (game.gameOver && game.winner) {
    phaseLabel = 'Selesai';
    phaseTone = 'emerald';
    if (game.gameMode === 'ai') {
      statusText =
        game.winner === 'X'
          ? 'Luar biasa! Kamu berhasil mengalahkan AI.'
          : 'AI menang ronde ini. Coba strategi baru.';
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
          ? `${winnerName} menang!${pointTag}`
          : `${winnerName} menang.${pointTag}`;
    } else {
      statusText = `Pemain ${game.winner} menang ronde ini.`;
    }
  } else if (game.isAiThinking) {
    phaseLabel =
      game.aiDifficulty === 'gm' ? 'GM Thinking...' : 'AI Berpikir...';
    phaseTone = 'gm';
    statusText =
      game.aiDifficulty === 'gm'
        ? 'GM sedang menghitung variasi terbaik...'
        : 'AI sedang menentukan langkah...';
  } else {
    const isSlidePhase = activePieceCount >= MAX_PIECES_PER_PLAYER;
    phaseLabel = isSlidePhase ? 'Fase Geser' : 'Fase Penempatan';
    phaseTone = isSlidePhase ? 'emerald' : 'indigo';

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
        statusText = `${playerLabel}: pilih kotak kosong.`;
      } else if (game.selectedIndex !== null) {
        statusText = `${playerLabel}: geser ke kotak hijau yang terhubung.`;
      } else {
        statusText = `${playerLabel}: pilih bidakmu untuk digeser.`;
      }
    }
  }

  const showLoopBadge =
    game.isBreakingLoop &&
    !game.gameOver &&
    game.gameMode === 'ai' &&
    game.aiDifficulty === 'gm';

  return (
    <div className="relative min-h-screen w-full px-4 py-4 sm:px-6 sm:py-5 lg:py-6 flex flex-col items-center justify-center">
      <SnowOverlay enabled={snowEnabled} isDark={isDark} />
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

      <div
        className={`relative z-10 w-full max-w-md flex flex-col gap-4 lg:gap-4 ${
          activeGame === 'snakes' ? 'lg:max-w-[1360px]' : 'lg:max-w-[920px]'
        }`}
      >
        <Header
          isDark={isDark}
          onToggleTheme={toggleTheme}
          snowEnabled={snowEnabled}
          onToggleSnow={toggleSnow}
          onOpenLeaderboard={handleOpenLeaderboard}
        />

        <GameSwitcher activeGame={activeGame} onChange={handleSwitchGame} />

        {activeGame === 'abc' ? (
          <AbcGame
            abc={abc}
            playerId={game.playerId}
            nickname={game.nickname}
            onNicknameChange={game.setNickname}
          />
        ) : activeGame === 'snakes' ? (
          <SnakesGame
            snakes={snakes}
            playerId={game.playerId}
            initialNickname={game.nickname}
          />
        ) : (
        <main className="game-layout">
          {/* Desk Kontrol (Atas di HP, Kanan di Desktop) */}
          <aside className="layout-desk space-y-3" aria-label="Panel Kendali Pertandingan">
            <ModeSelector mode={game.gameMode} onChange={game.setGameMode} />

            {game.gameMode === 'ai' && (
              <DifficultySelector
                difficulty={game.aiDifficulty}
                onChange={game.setAiDifficulty}
              />
            )}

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
              phaseTone={phaseTone}
              showLoopBadge={showLoopBadge}
              statusText={statusText}
              toast={game.toast}
            />
          </aside>

          {/* Papan Permainan (Tengah di HP, Kiri Utama di Desktop) */}
          <section className="layout-board space-y-4" aria-label="Papan Permainan">
            <Board
              board={game.board}
              selectedIndex={game.selectedIndex}
              validMoves={game.validMoves}
              winningLine={game.winningLine}
              animTrigger={game.animTrigger}
              shakeTrigger={game.shakeTrigger}
              onCellClick={game.handleCellClick}
            />

            <EvalBar
              evalResult={game.evalResult}
              labelX={evalLabelX}
              labelO={evalLabelO}
            />

            <div
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[11px] font-semibold px-1"
              style={{ color: 'var(--ink-muted)' }}
            >
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block w-3 h-3 rounded"
                    style={{
                      backgroundColor: 'var(--valid-soft)',
                      border: '1.5px solid var(--valid)',
                    }}
                  />
                  Tujuan geser valid
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block w-3 h-3 rounded"
                    style={{
                      backgroundColor: 'var(--surface)',
                      border: '2px solid var(--line-strong)',
                    }}
                  />
                  Bidak terpilih
                </span>
              </div>
              <span style={{ color: 'var(--ink-faint)' }}>
                Maks 3 bidak · 1 langkah · 8 arah
              </span>
            </div>
          </section>

          {/* Tombol Aksi (Bawah di HP dekat ibu jari, Kanan Bawah di Desktop) */}
          <div className="layout-controls">
            <Controls
              onResetBoard={game.resetBoard}
              onResetScores={game.resetScores}
            />
          </div>
        </main>
        )}
      </div>
      <Analytics />
    </div>
  );
}
