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
      className="desk-tray relative p-1.5 rounded-2xl"
      role="group"
      aria-label="Mode Permainan"
    >
      <div className="relative grid grid-cols-3">
        <span
          aria-hidden="true"
          className="seg-pill pointer-events-none absolute inset-y-0 left-0 w-1/3 rounded-xl"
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
              className="relative z-10 min-h-[42px] py-2 px-2 rounded-xl text-xs sm:text-sm font-bold tracking-[-0.01em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--x)]"
              style={{ color: isActive ? 'var(--ink)' : 'var(--ink-muted)' }}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
