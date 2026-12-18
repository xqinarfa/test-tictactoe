import type { EvalResult } from '../types/game';

interface EvalBarProps {
  evalResult: EvalResult;
}

function formatEvaluation(evalResult: EvalResult): {
  label: string;
  widthPct: number;
} {
  if (evalResult.winner === 'X') {
    return { label: 'X Menang', widthPct: 100 };
  }
  if (evalResult.winner === 'O') {
    return { label: 'O Menang', widthPct: 0 };
  }

  const scoreForX = evalResult.scoreForX;
  if (scoreForX >= 900) {
    const plies = Math.max(1, Math.round((1000 - scoreForX) / 10));
    return { label: `+M${Math.ceil(plies / 2)}`, widthPct: 96 };
  }
  if (scoreForX <= -900) {
    const plies = Math.max(1, Math.round((1000 + scoreForX) / 10));
    return { label: `-M${Math.ceil(plies / 2)}`, widthPct: 4 };
  }

  const pawns = scoreForX / 20;
  const formatted = (pawns > 0.05 ? '+' : '') + pawns.toFixed(1);
  return {
    label: formatted === '-0.0' ? '0.0' : formatted,
    widthPct: Math.max(10, Math.min(90, 50 + pawns * 10)),
  };
}

export function EvalBar({ evalResult }: EvalBarProps) {
  const { label, widthPct } = formatEvaluation(evalResult);

  return (
    <div className="w-full space-y-1.5" aria-label="Evaluasi Posisi Mesin GM">
      <div className="flex items-center justify-between text-[11px] font-bold">
        <span className="text-indigo-600 dark:text-indigo-400">X (Kamu)</span>
        <span className="px-2 py-0.5 rounded bg-slate-900 dark:bg-slate-800 text-white dark:text-slate-100 border border-transparent dark:border-slate-700 font-mono tracking-tight">
          {label}
        </span>
        <span className="text-rose-500 dark:text-rose-400">O (Mesin)</span>
      </div>
      <div className="w-full h-3 rounded-full bg-rose-500 overflow-hidden shadow-inner border border-slate-300/70 dark:border-slate-700 flex">
        <div
          className="h-full bg-indigo-500 transition-all duration-500 ease-out"
          style={{ width: `${widthPct}%` }}
        />
      </div>
    </div>
  );
}
