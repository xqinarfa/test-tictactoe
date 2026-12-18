interface ControlsProps {
  onResetBoard: () => void;
  onResetScores: () => void;
}

export function Controls({ onResetBoard, onResetScores }: ControlsProps) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-1.5">
          <span className="inline-block w-3.5 h-3.5 rounded bg-emerald-100 dark:bg-emerald-950/70 border-2 border-emerald-500 dark:border-emerald-400" />
          <span>Langkah geser valid</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-block w-3.5 h-3.5 rounded ring-2 ring-slate-900 dark:ring-amber-400 bg-white dark:bg-slate-800" />
          <span>Bidak terpilih</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 pt-1">
        <button
          type="button"
          onClick={onResetBoard}
          className="min-h-[44px] py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 active:scale-95 text-white text-sm font-semibold transition-all shadow-sm"
        >
          Mulai Ulang
        </button>
        <button
          type="button"
          onClick={onResetScores}
          className="min-h-[44px] py-3 px-4 rounded-xl bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 active:scale-95 text-slate-700 dark:text-slate-200 text-sm font-semibold border border-slate-200 dark:border-slate-700 transition-all"
        >
          Reset Skor
        </button>
      </div>
    </>
  );
}
