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
      className="panel-enter desk-tray relative p-1 rounded-2xl"
      role="group"
      aria-label="Tingkat Kesulitan AI"
    >
      <div className="relative grid grid-cols-3">
        <span
          aria-hidden="true"
          className={`seg-pill pointer-events-none absolute inset-y-0 left-0 w-1/3 rounded-xl ${
            isGm ? 'seg-pill-gm' : ''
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
              className="relative z-10 min-h-[38px] py-1.5 px-2 rounded-xl text-xs font-bold tracking-[-0.01em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber)]"
              style={{
                color:
                  isActive && level.id === 'gm'
                    ? '#f5b83d'
                    : isActive
                      ? 'var(--ink)'
                      : 'var(--ink-muted)',
              }}
            >
              {level.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
