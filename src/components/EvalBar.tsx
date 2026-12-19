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
    return { label: 'X WIN', ratio: 1 };
  }
  if (evalResult.winner === 'O') {
    return { label: 'O WIN', ratio: 0 };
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
    ratio: Math.max(0.08, Math.min(0.92, 0.5 + pawns * 0.1)),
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
        <span className="truncate" style={{ color: 'var(--x)' }}>
          {labelX}
        </span>
        <span
          className="font-mono-data shrink-0 px-2 py-0.5 rounded-md text-[11px] font-semibold tracking-tight"
          style={{
            backgroundColor: 'var(--ink)',
            color: 'var(--surface)',
          }}
        >
          {label}
        </span>
        <span className="truncate text-right" style={{ color: 'var(--o)' }}>
          {labelO}
        </span>
      </div>
      <div
        className="relative w-full h-3 rounded-full overflow-hidden"
        style={{ backgroundColor: 'var(--o)' }}
      >
        <div
          className="eval-fill absolute inset-0"
          style={{
            backgroundColor: 'var(--x)',
            transform: `scaleX(${ratio})`,
          }}
        />
        {/* Garis tengah 50% ala eval bar catur */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[2px]"
          style={{ backgroundColor: 'var(--surface)', opacity: 0.7 }}
        />
      </div>
    </div>
  );
}
