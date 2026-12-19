interface ControlsProps {
  onResetBoard: () => void;
  onResetScores: () => void;
}

export function Controls({ onResetBoard, onResetScores }: ControlsProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <button
        type="button"
        onClick={onResetBoard}
        className="btn-primary-hover min-h-[46px] py-3 px-4 rounded-2xl text-sm font-bold tracking-[-0.01em]"
        style={{ backgroundColor: 'var(--ink)', color: 'var(--surface)' }}
      >
        Mulai Ulang
      </button>
      <button
        type="button"
        onClick={onResetScores}
        className="desk-card btn-ghost-hover min-h-[46px] py-3 px-4 rounded-2xl text-sm font-bold tracking-[-0.01em]"
        style={{ color: 'var(--ink)' }}
      >
        Reset Skor
      </button>
    </div>
  );
}
