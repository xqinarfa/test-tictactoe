import type { Player } from '../types/game';

interface ScoreBoardProps {
  currentPlayer: Player;
  gameOver: boolean;
  scores: { X: number; O: number };
  countX: number;
  countO: number;
  titleX?: string;
  titleO?: string;
  labelX: string;
  labelO: string;
}

function PiecePips({ count, color }: { count: number; color: string }) {
  return (
    <div
      className="flex items-center gap-1.5 mt-2"
      aria-label={`${count} dari 3 bidak terpasang`}
    >
      {[0, 1, 2].map((pip) => {
        const filled = pip < count;
        return (
          <span
            key={pip}
            className="w-2.5 h-2.5 rounded-full transition-[background-color,transform] duration-200"
            style={{
              backgroundColor: filled ? color : 'transparent',
              border: filled ? `1.5px solid ${color}` : '1.5px solid var(--rail)',
              transform: filled ? 'scale(1)' : 'scale(0.9)',
            }}
          />
        );
      })}
      <span
        className="font-mono-data text-[10px] font-semibold ml-0.5"
        style={{ color: 'var(--ink-muted)' }}
      >
        {count}/3
      </span>
    </div>
  );
}

interface ScoreCardProps {
  id: string;
  active: boolean;
  dimmed: boolean;
  color: string;
  title: string;
  label: string;
  count: number;
  score: number;
}

function ScoreCard({
  id,
  active,
  dimmed,
  color,
  title,
  label,
  count,
  score,
}: ScoreCardProps) {
  return (
    <div
      id={id}
      className="desk-card rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-2 min-w-0 transition-[box-shadow,opacity,border-color] duration-200"
      style={{
        border: `2px solid ${active ? color : 'transparent'}`,
        opacity: dimmed ? 0.68 : 1,
      }}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className="shrink-0 w-2.5 h-2.5 rounded-full"
            style={{ backgroundColor: color }}
          />
          <span
            className="truncate text-xs font-extrabold tracking-[-0.01em]"
            style={{ color: 'var(--ink)' }}
          >
            {title}
          </span>
        </div>
        <p
          className="truncate text-[11px] font-medium mt-0.5"
          style={{ color: 'var(--ink-muted)' }}
        >
          {label}
        </p>
        <PiecePips count={count} color={color} />
      </div>
      <span
        className="font-mono-data shrink-0 text-3xl font-bold leading-none"
        style={{ color }}
      >
        {score}
      </span>
    </div>
  );
}

export function ScoreBoard({
  currentPlayer,
  gameOver,
  scores,
  countX,
  countO,
  titleX = 'Pemain X',
  titleO = 'Pemain O',
  labelX,
  labelO,
}: ScoreBoardProps) {
  const isXActive = !gameOver && currentPlayer === 'X';
  const isOActive = !gameOver && currentPlayer === 'O';

  return (
    <section className="grid grid-cols-2 gap-3" aria-label="Papan Skor">
      <ScoreCard
        id="card-x"
        active={isXActive}
        dimmed={!gameOver && !isXActive}
        color="var(--x)"
        title={titleX}
        label={labelX}
        count={countX}
        score={scores.X}
      />
      <ScoreCard
        id="card-o"
        active={isOActive}
        dimmed={!gameOver && !isOActive}
        color="var(--o)"
        title={titleO}
        label={labelO}
        count={countO}
        score={scores.O}
      />
    </section>
  );
}
