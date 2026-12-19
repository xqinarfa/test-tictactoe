import gsap from 'gsap';
import { useEffect, useLayoutEffect, useRef } from 'react';
import type { AnimTrigger, ShakeTrigger } from '../hooks/useGame';
import type { Board as BoardType } from '../types/game';
import {
  animateBoardIntro,
  animateBoardUpdates,
  animateCellShake,
} from '../ui/fx';

interface BoardProps {
  board: BoardType;
  selectedIndex: number | null;
  validMoves: number[];
  winningLine: number[];
  animTrigger: AnimTrigger | null;
  shakeTrigger: ShakeTrigger | null;
  onCellClick: (index: number) => void;
}

export function Board({
  board,
  selectedIndex,
  validMoves,
  winningLine,
  animTrigger,
  shakeTrigger,
  onCellClick,
}: BoardProps) {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const cellRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const markRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const dotRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const introPlayedRef = useRef(false);

  // Intro animasi papan sekali saat mount
  useLayoutEffect(() => {
    if (!introPlayedRef.current && boardRef.current) {
      introPlayedRef.current = true;
      animateBoardIntro(boardRef.current);
    }
  }, []);

  // Animasi place / slide bidak baru
  useLayoutEffect(() => {
    const boardEl = boardRef.current;
    if (!boardEl || !animTrigger) return;
    const animatedMark = markRefs.current[animTrigger.to];
    if (!animatedMark) return;

    animateBoardUpdates({
      boardEl,
      animatedMark,
      animType: animTrigger.type,
      slideFrom: animTrigger.from,
      slideTo: animTrigger.to,
      validDots: [],
      winCells: [],
    });
  }, [animTrigger]);

  // Animasi titik hijau valid moves + cleanup tween saat pilihan berubah
  useEffect(() => {
    const boardEl = boardRef.current;
    if (!boardEl || validMoves.length === 0) return;
    const validDots = validMoves
      .map((idx) => dotRefs.current[idx])
      .filter((el): el is HTMLSpanElement => Boolean(el));
    if (validDots.length === 0) return;

    animateBoardUpdates({
      boardEl,
      animatedMark: null,
      animType: null,
      slideFrom: null,
      slideTo: null,
      validDots,
      winCells: [],
    });

    return () => {
      gsap.killTweensOf(validDots);
    };
  }, [validMoves]);

  // Animasi sel kemenangan
  useEffect(() => {
    const boardEl = boardRef.current;
    if (!boardEl || winningLine.length === 0) return;
    const winCells = winningLine
      .map((idx) => cellRefs.current[idx])
      .filter((el): el is HTMLButtonElement => Boolean(el));
    if (winCells.length === 0) return;

    animateBoardUpdates({
      boardEl,
      animatedMark: null,
      animType: null,
      slideFrom: null,
      slideTo: null,
      validDots: [],
      winCells,
    });

    return () => {
      gsap.killTweensOf(winCells);
    };
  }, [winningLine]);

  // Animasi shake saat klik tidak valid
  useEffect(() => {
    if (!shakeTrigger) return;
    const cellEl = cellRefs.current[shakeTrigger.index];
    if (cellEl) {
      animateCellShake(cellEl);
    }
  }, [shakeTrigger]);

  return (
    <div className="bg-white dark:bg-slate-900 p-3.5 sm:p-4 rounded-3xl shadow-lg shadow-slate-200/60 dark:shadow-black/40 border border-slate-100 dark:border-slate-800 transition-[background-color,border-color,box-shadow] duration-200">
      <div
        ref={boardRef}
        id="board"
        className="grid grid-cols-3 gap-2.5 sm:gap-3 aspect-square"
      >
        {board.map((val, i) => {
          const isSelected = selectedIndex === i;
          const isValidTarget = validMoves.includes(i);
          const isWinCell = winningLine.includes(i);
          const isShaking = shakeTrigger?.index === i;

          let classes =
            'cell-btn relative flex items-center justify-center rounded-2xl text-4xl sm:text-5xl font-extrabold border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 dark:focus-visible:ring-indigo-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 ';

          if (isWinCell) {
            classes +=
              val === 'X'
                ? 'bg-indigo-100 dark:bg-indigo-950/80 border-indigo-500 dark:border-indigo-400 text-indigo-600 dark:text-indigo-400 shadow-md '
                : 'bg-rose-100 dark:bg-rose-950/80 border-rose-500 dark:border-rose-400 text-rose-500 dark:text-rose-400 shadow-md ';
          } else if (isSelected) {
            classes +=
              'bg-slate-50 dark:bg-slate-800 border-slate-900 dark:border-amber-400 ring-2 ring-slate-900 dark:ring-amber-400 ring-offset-2 dark:ring-offset-slate-900 scale-[1.03] shadow-md ';
          } else if (isValidTarget) {
            classes +=
              'cell-valid-hover bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400 dark:border-emerald-500/80 cursor-pointer ';
          } else if (val !== null) {
            classes +=
              'cell-occupied-hover bg-slate-50/90 dark:bg-slate-800/90 border-slate-200 dark:border-slate-700 cursor-pointer ';
          } else {
            classes +=
              'cell-empty-hover bg-slate-50/50 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-700/70 cursor-pointer ';
          }

          if (isShaking) {
            classes +=
              'border-amber-400 dark:border-amber-400 bg-amber-50 dark:bg-amber-950/50 ';
          }

          return (
            <button
              key={i}
              ref={(el) => {
                cellRefs.current[i] = el;
              }}
              type="button"
              aria-label={`Kotak ${i + 1}`}
              onClick={() => onCellClick(i)}
              className={classes}
            >
              <span className="absolute top-1.5 left-2 text-[10px] font-semibold text-slate-300 dark:text-slate-600 pointer-events-none">
                {i + 1}
              </span>

              {val ? (
                <span
                  ref={(el) => {
                    markRefs.current[i] = el;
                  }}
                  className={`${
                    val === 'X'
                      ? 'text-indigo-600 dark:text-indigo-400'
                      : 'text-rose-500 dark:text-rose-400'
                  } pointer-events-none inline-block`}
                >
                  {val}
                </span>
              ) : isValidTarget ? (
                <span
                  ref={(el) => {
                    dotRefs.current[i] = el;
                  }}
                  className="w-3.5 h-3.5 rounded-full bg-emerald-400/80 dark:bg-emerald-400 pointer-events-none"
                />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
