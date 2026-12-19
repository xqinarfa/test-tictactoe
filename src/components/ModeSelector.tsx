import type { GameMode } from '../types/game';

interface ModeSelectorProps {
  mode: GameMode;
  onChange: (mode: GameMode) => void;
}

const MODES: { id: GameMode; label: string }[] = [
  { id: 'ai', label: 'Lawan AI' },
  { id: 'pvp', label: '2 Pemain' },
  { id: 'online', label: 'Online' },
];

export function ModeSelector({ mode, onChange }: ModeSelectorProps) {
  const activeIndex = Math.max(
    0,
    MODES.findIndex((item) => item.id === mode),
  );

  return (
    <div
      className="relative bg-slate-200/75 dark:bg-slate-800/80 p-1 rounded-xl"
      role="group"
      aria-label="Mode Permainan"
    >
      <div className="relative grid grid-cols-3">
        <span
          aria-hidden="true"
          className="seg-pill pointer-events-none absolute inset-y-0 left-0 w-1/3 rounded-lg bg-white dark:bg-slate-700 shadow-sm"
          style={{ transform: `translateX(${activeIndex * 100}%)` }}
        />
        {MODES.map((item) => {
          const isActive = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              aria-pressed={isActive}
              className={`relative z-10 min-h-[44px] py-2 px-2 rounded-lg text-xs sm:text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 dark:focus-visible:ring-indigo-400 ${
                isActive
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
