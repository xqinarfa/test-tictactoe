import type { ActiveGame } from '../types/game';

interface GameSwitcherProps {
  activeGame: ActiveGame;
  onChange: (game: ActiveGame) => void;
}

const GAMES: { id: ActiveGame; label: string }[] = [
  { id: 'tictactoe', label: 'Tic-Tac-Toe' },
  { id: 'abc', label: 'ABC 5 Dasar' },
  { id: 'snakes', label: 'Ular Tangga' },
];

export function GameSwitcher({ activeGame, onChange }: GameSwitcherProps) {
  const activeIndex = Math.max(
    0,
    GAMES.findIndex((g) => g.id === activeGame),
  );

  return (
    <nav
      className="desk-tray relative p-1.5 rounded-2xl w-full max-w-lg mx-auto"
      aria-label="Pilih Permainan"
    >
      <div className="relative grid grid-cols-3">
        <span
          aria-hidden="true"
          className="seg-pill pointer-events-none absolute inset-y-0 left-0 w-1/3 rounded-xl"
          style={{ transform: `translateX(${activeIndex * 100}%)` }}
        />
        {GAMES.map((game) => {
          const isActive = activeGame === game.id;
          return (
            <button
              key={game.id}
              type="button"
              onClick={() => onChange(game.id)}
              aria-pressed={isActive}
              className="relative z-10 min-h-[44px] py-2 px-2 rounded-xl text-[11px] sm:text-sm font-extrabold tracking-[-0.01em] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--x)]"
              style={{ color: isActive ? 'var(--ink)' : 'var(--ink-muted)' }}
            >
              {game.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
