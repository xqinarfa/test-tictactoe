import type { AiDifficulty } from '../types/game';

interface DifficultySelectorProps {
  difficulty: AiDifficulty;
  onChange: (difficulty: AiDifficulty) => void;
}

const LEVELS: { id: AiDifficulty; label: string }[] = [
  { id: 'easy', label: 'Santai' },
  { id: 'medium', label: 'Menengah' },
  { id: 'gm', label: 'GM Mode' },
];

export function DifficultySelector({
  difficulty,
  onChange,
}: DifficultySelectorProps) {
  const activeIndex = Math.max(
    0,
    LEVELS.findIndex((level) => level.id === difficulty),
  );
  const isGm = difficulty === 'gm';

  return (
    <div
      className="panel-enter relative bg-slate-200/55 dark:bg-slate-800/60 p-1 rounded-xl"
      role="group"
      aria-label="Tingkat Kesulitan AI"
    >
      <div className="relative grid grid-cols-3">
        <span
          aria-hidden="true"
          className={`seg-pill pointer-events-none absolute inset-y-0 left-0 w-1/3 rounded-lg shadow-sm ${
            isGm
              ? 'bg-slate-900 dark:bg-slate-950 ring-1 ring-amber-400/50'
              : 'bg-white dark:bg-slate-700'
          }`}
          style={{ transform: `translateX(${activeIndex * 100}%)` }}
        />
        {LEVELS.map((level) => {
          const isActive = difficulty === level.id;
          return (
            <button
              key={level.id}
              type="button"
              onClick={() => onChange(level.id)}
              aria-pressed={isActive}
              className={`relative z-10 py-2 px-2 rounded-lg text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 dark:focus-visible:ring-amber-400 ${
                isActive && level.id === 'gm'
                  ? 'font-bold text-amber-400'
                  : isActive
                    ? 'font-semibold text-slate-900 dark:text-white'
                    : 'font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {level.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
