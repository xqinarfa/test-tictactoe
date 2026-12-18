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
  const activeTab =
    'min-h-[44px] py-2 px-2 rounded-lg text-xs sm:text-sm font-semibold transition-all bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm';
  const inactiveTab =
    'min-h-[44px] py-2 px-2 rounded-lg text-xs sm:text-sm font-semibold transition-all text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100';

  return (
    <div
      className="bg-slate-200/70 dark:bg-slate-800/80 p-1 rounded-xl grid grid-cols-3 gap-1"
      role="group"
      aria-label="Mode Permainan"
    >
      {MODES.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onChange(item.id)}
          aria-pressed={mode === item.id}
          className={mode === item.id ? activeTab : inactiveTab}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
