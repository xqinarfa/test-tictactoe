import { useEffect, useRef } from 'react';
import type { ToastState } from '../hooks/useGame';
import { animateToast } from '../ui/fx';

export type PhaseTone = 'indigo' | 'emerald' | 'amber' | 'neutral' | 'gm';

interface StatusBarProps {
  phaseLabel: string;
  phaseTone: PhaseTone;
  showLoopBadge: boolean;
  statusText: string;
  toast: ToastState | null;
}

const PHASE_STYLES: Record<PhaseTone, { bg: string; color: string }> = {
  indigo: { bg: 'var(--x-soft)', color: 'var(--x)' },
  emerald: { bg: 'var(--valid-soft)', color: 'var(--valid)' },
  amber: { bg: 'var(--amber-soft)', color: 'var(--amber-ink)' },
  neutral: { bg: 'var(--surface-sunk)', color: 'var(--ink-muted)' },
  gm: { bg: 'var(--ink)', color: '#f5b83d' },
};

export function StatusBar({
  phaseLabel,
  phaseTone,
  showLoopBadge,
  statusText,
  toast,
}: StatusBarProps) {
  const toastRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (toast && toastRef.current) {
      animateToast(toastRef.current);
    }
  }, [toast]);

  const badgeStyle = PHASE_STYLES[phaseTone];

  return (
    <div className="space-y-2">
      <div className="desk-card rounded-2xl p-3.5 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full transition-[background-color,color] duration-200 ${
              phaseTone === 'gm' || phaseTone === 'amber' ? 'animate-pulse' : ''
            }`}
            style={{ backgroundColor: badgeStyle.bg, color: badgeStyle.color }}
          >
            {phaseLabel}
          </span>
          {showLoopBadge && (
            <span
              className="panel-enter inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full animate-pulse"
              style={{
                backgroundColor: 'var(--amber-soft)',
                color: 'var(--amber-ink)',
              }}
            >
              <svg
                className="w-3 h-3"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
              </svg>
              Breaking the Loop
            </span>
          )}
        </div>
        <p
          className="text-sm font-semibold leading-snug"
          style={{ color: 'var(--ink)' }}
        >
          {statusText}
        </p>
      </div>

      {toast && (
        <div
          ref={toastRef}
          role="status"
          aria-live="polite"
          className="text-xs font-semibold px-3.5 py-2.5 rounded-xl"
          style={{
            backgroundColor: 'var(--amber-soft)',
            color: 'var(--amber-ink)',
          }}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
