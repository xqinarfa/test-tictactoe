import { useEffect, useRef } from 'react';
import type { ToastState } from '../hooks/useGame';
import { animateToast } from '../ui/fx';

interface StatusBarProps {
  phaseLabel: string;
  phaseBadgeClass: string;
  showLoopBadge: boolean;
  statusText: string;
  toast: ToastState | null;
}

export function StatusBar({
  phaseLabel,
  phaseBadgeClass,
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

  return (
    <>
      <div className="flex flex-col items-center gap-2 min-h-[56px] justify-center">
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <span
            className={`text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full transition-[background-color,color] duration-200 ${phaseBadgeClass}`}
          >
            {phaseLabel}
          </span>
          {showLoopBadge && (
            <span className="panel-enter text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-amber-500 text-white shadow-sm animate-pulse">
              ⚡ Breaking the Loop
            </span>
          )}
        </div>
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 px-4 py-1.5 rounded-full shadow-sm border border-slate-100 dark:border-slate-800 text-center transition-[background-color,border-color,color] duration-200">
          {statusText}
        </p>
      </div>

      {toast && (
        <div
          ref={toastRef}
          role="status"
          aria-live="polite"
          className="text-center text-xs font-semibold text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/80 px-4 py-2 rounded-xl"
        >
          {toast.message}
        </div>
      )}
    </>
  );
}
