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
  const baseCard =
    'bg-white dark:bg-slate-900 rounded-2xl p-4 border-2 shadow-sm transition-[border-color,opacity,box-shadow] duration-200 flex items-center justify-between gap-2 min-w-0';

  const cardXClass = !gameOver
    ? currentPlayer === 'X'
      ? `${baseCard} border-indigo-500 dark:border-indigo-400`
      : `${baseCard} border-transparent opacity-75`
    : `${baseCard} border-slate-200 dark:border-slate-800`;

  const cardOClass = !gameOver
    ? currentPlayer === 'O'
      ? `${baseCard} border-rose-500 dark:border-rose-400`
      : `${baseCard} border-transparent opacity-75`
    : `${baseCard} border-slate-200 dark:border-slate-800`;

  return (
    <section className="grid grid-cols-2 gap-3">
      <div id="card-x" className={cardXClass}>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="shrink-0 w-2.5 h-2.5 rounded-full bg-indigo-500 dark:bg-indigo-400" />
            <span className="truncate text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {titleX}
            </span>
          </div>
          <p className="truncate text-xs text-slate-400 mt-0.5">{labelX}</p>
          <p className="text-[11px] font-semibold tabular-nums text-indigo-500 dark:text-indigo-400 mt-1">
            Bidak: {countX} / 3
          </p>
        </div>
        <span className="shrink-0 text-3xl font-extrabold tabular-nums text-indigo-600 dark:text-indigo-400">
          {scores.X}
        </span>
      </div>

      <div id="card-o" className={cardOClass}>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="shrink-0 w-2.5 h-2.5 rounded-full bg-rose-500 dark:bg-rose-400" />
            <span className="truncate text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {titleO}
            </span>
          </div>
          <p className="truncate text-xs text-slate-400 mt-0.5">{labelO}</p>
          <p className="text-[11px] font-semibold tabular-nums text-rose-500 dark:text-rose-400 mt-1">
            Bidak: {countO} / 3
          </p>
        </div>
        <span className="shrink-0 text-3xl font-extrabold tabular-nums text-rose-500 dark:text-rose-400">
          {scores.O}
        </span>
      </div>
    </section>
  );
}
