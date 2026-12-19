import type { EvalResult } from '../types/game';

interface EvalBarProps {
  evalResult: EvalResult;
  labelX?: string;
  labelO?: string;
}

function formatEvaluation(evalResult: EvalResult): {
  label: string;
  ratio: number;
} {
  if (evalResult.winner === 'X') {
    return { label: 'X Menang', ratio: 1 };
  }
  if (evalResult.winner === 'O') {
    return { label: 'O Menang', ratio: 0 };
  }

  const scoreForX = evalResult.scoreForX;
  if (scoreForX >= 900) {
    const plies = Math.max(1, Math.round((1000 - scoreForX) / 10));
    return { label: `+M${Math.ceil(plies / 2)}`, ratio: 0.96 };
  }
  if (scoreForX <= -900) {
    const plies = Math.max(1, Math.round((1000 + scoreForX) / 10));
    return { label: `-M${Math.ceil(plies / 2)}`, ratio: 0.04 };
  }

  const pawns = scoreForX / 20;
  const formatted = (pawns > 0.05 ? '+' : '') + pawns.toFixed(1);
  return {
    label: formatted === '-0.0' ? '0.0' : formatted,
    ratio: Math.max(0.1, Math.min(0.9, 0.5 + pawns * 0.1)),
  };
}

export function EvalBar({
  evalResult,
  labelX = 'X (Kamu)',
  labelO = 'O (Mesin)',
}: EvalBarProps) {
  const { label, ratio } = formatEvaluation(evalResult);

  return (
    <div className="w-full space-y-1.5" aria-label="Evaluasi Posisi Mesin GM">
      <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
        <span className="truncate text-indigo-600 dark:text-indigo-400">
          {labelX}
        </span>
        <span className="shrink-0 px-2 py-0.5 rounded bg-slate-900 dark:bg-slate-800 text-white dark:text-slate-100 border border-transparent dark:border-slate-700 font-mono tabular-nums tracking-tight">
          {label}
        </span>
        <span className="truncate text-right text-rose-500 dark:text-rose-400">
          {labelO}
        </span>
      </div>
      <div className="relative w-full h-3 rounded-full bg-rose-500 overflow-hidden shadow-inner border border-slate-300/70 dark:border-slate-700">
        <div
          className="eval-fill absolute inset-0 bg-indigo-500"
          style={{ transform: `scaleX(${ratio})` }}
        />
      </div>
    </div>
  );
}
