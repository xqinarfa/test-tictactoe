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
  const inactiveClass =
    'py-2 px-2 rounded-lg text-xs font-semibold transition-all text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100';

  return (
    <div
      className="bg-slate-200/50 dark:bg-slate-800/60 p-1 rounded-xl grid grid-cols-3 gap-1"
      role="group"
      aria-label="Tingkat Kesulitan AI"
    >
      {LEVELS.map((level) => {
        const isActive = difficulty === level.id;
        let className = inactiveClass;
        if (isActive && level.id === 'gm') {
          className =
            'py-2 px-2 rounded-lg text-xs font-bold transition-all bg-slate-900 dark:bg-slate-950 text-amber-400 dark:ring-1 dark:ring-amber-400/50 shadow-sm';
        } else if (isActive) {
          className =
            'py-2 px-2 rounded-lg text-xs font-semibold transition-all bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm';
        }
        return (
          <button
            key={level.id}
            type="button"
            onClick={() => onChange(level.id)}
            aria-pressed={isActive}
            className={className}
          >
            {level.label}
          </button>
        );
      })}
    </div>
  );
}
