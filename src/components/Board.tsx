import gsap from 'gsap';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { DIRECTIONS } from '../engine/rules';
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

const CELL_CENTERS: readonly { x: number; y: number }[] = Array.from(
  { length: 9 },
  (_, i) => ({
    x: (i % 3) * 100 + 50,
    y: Math.floor(i / 3) * 100 + 50,
  }),
);

// Daftar unik semua segmen jalur 1-langkah (lurus & diagonal) antar 9 node
const BASE_RAILS: readonly [number, number][] = (() => {
  const seen = new Set<string>();
  const edges: [number, number][] = [];
  for (let i = 0; i < 9; i++) {
    const row = Math.floor(i / 3);
    const col = i % 3;
    for (const [dr, dc] of DIRECTIONS) {
      const r = row + dr;
      const c = col + dc;
      if (r < 0 || r >= 3 || c < 0 || c >= 3) continue;
      const j = r * 3 + c;
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (!seen.has(key)) {
        seen.add(key);
        edges.push([i, j]);
      }
    }
  }
  return edges;
})();

function PieceGlyph({ player }: { player: 'X' | 'O' }) {
  return (
    <span
      className={`piece-puck inline-flex items-center justify-center aspect-square w-[68%] max-h-[72%] rounded-full ${
        player === 'X' ? 'piece-puck-x' : 'piece-puck-o'
      }`}
    >
      {player === 'X' ? (
        <svg
          className="w-[46%] h-[46%]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M5 5l14 14" />
          <path d="M19 5L5 19" />
        </svg>
      ) : (
        <svg
          className="w-[48%] h-[48%]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.5"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="7.5" />
        </svg>
      )}
    </span>
  );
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

  useLayoutEffect(() => {
    if (!introPlayedRef.current && boardRef.current) {
      introPlayedRef.current = true;
      animateBoardIntro(boardRef.current);
    }
  }, []);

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
      gsap.set(validDots, { clearProps: 'transform,opacity,visibility' });
    };
  }, [validMoves]);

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

  useEffect(() => {
    if (!shakeTrigger) return;
    const cellEl = cellRefs.current[shakeTrigger.index];
    if (cellEl) {
      animateCellShake(cellEl);
    }
  }, [shakeTrigger]);

  const winStart = winningLine.length === 3 ? CELL_CENTERS[winningLine[0]] : null;
  const winEnd = winningLine.length === 3 ? CELL_CENTERS[winningLine[2]] : null;
  const winPlayer = winningLine.length === 3 ? board[winningLine[0]] : null;

  return (
    <div className="board-stage relative p-4 sm:p-6 rounded-3xl">
      <div className="relative aspect-square w-full">
        {/* Layer SVG: Jalur 8-arah permanen + highlight arah geser valid */}
        <svg
          className="pointer-events-none absolute inset-0 w-full h-full z-0"
          viewBox="0 0 300 300"
          aria-hidden="true"
        >
          {BASE_RAILS.map(([a, b]) => (
            <line
              key={`${a}-${b}`}
              x1={CELL_CENTERS[a].x}
              y1={CELL_CENTERS[a].y}
              x2={CELL_CENTERS[b].x}
              y2={CELL_CENTERS[b].y}
              strokeWidth="2.5"
              strokeLinecap="round"
              className="board-rail-base opacity-65"
            />
          ))}

          {selectedIndex !== null &&
            validMoves.map((target) => (
              <line
                key={`active-${selectedIndex}-${target}`}
                x1={CELL_CENTERS[selectedIndex].x}
                y1={CELL_CENTERS[selectedIndex].y}
                x2={CELL_CENTERS[target].x}
                y2={CELL_CENTERS[target].y}
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray="6 6"
                className="board-rail-active"
              />
            ))}
        </svg>

        {/* Grid 9 Node Kotak */}
        <div
          ref={boardRef}
          id="board"
          className="relative z-10 grid grid-cols-3 grid-rows-3 gap-3 sm:gap-4 h-full w-full"
        >
          {board.map((val, i) => {
            const isSelected = selectedIndex === i;
            const isValidTarget = validMoves.includes(i);
            const isWinCell = winningLine.includes(i);
            const isShaking = shakeTrigger?.index === i;

            let classes =
              'cell-btn relative aspect-square flex items-center justify-center rounded-2xl min-w-0 min-h-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--x)] focus-visible:ring-offset-[var(--surface)] ';

            if (isWinCell) {
              classes += val === 'X' ? 'cell-win-x ' : 'cell-win-o ';
            } else if (isSelected) {
              classes += 'cell-selected ';
            } else if (isValidTarget) {
              classes += 'cell-valid cell-valid-hover ';
            } else {
              classes += 'cell-idle-hover ';
            }

            if (isShaking) {
              classes += 'cell-shake ';
            }

            return (
              <button
                key={i}
                ref={(el) => {
                  cellRefs.current[i] = el;
                }}
                type="button"
                aria-label={`Kotak ${i + 1}${val ? `, terisi ${val}` : isValidTarget ? ', tujuan geser valid' : ', kosong'}`}
                onClick={() => onCellClick(i)}
                className={classes}
              >
                <span
                  className="font-mono-data absolute top-1.5 left-2 text-[10px] font-semibold pointer-events-none"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  {i + 1}
                </span>

                {val ? (
                  <span
                    key={`piece-${val}`}
                    ref={(el) => {
                      markRefs.current[i] = el;
                    }}
                    className="absolute inset-0 pointer-events-none flex items-center justify-center"
                  >
                    <PieceGlyph player={val} />
                  </span>
                ) : isValidTarget ? (
                  <span
                    key="valid-dot"
                    ref={(el) => {
                      dotRefs.current[i] = el;
                    }}
                    className="w-4 h-4 rounded-full pointer-events-none"
                    style={{ backgroundColor: 'var(--valid)' }}
                  />
                ) : (
                  <span
                    key="empty-dot"
                    className="w-1.5 h-1.5 rounded-full pointer-events-none opacity-45"
                    style={{ backgroundColor: 'var(--rail)' }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Garis Kemenangan SVG di atas papan */}
        {winStart && winEnd && winPlayer && (
          <svg
            className="pointer-events-none absolute inset-0 w-full h-full z-20"
            viewBox="0 0 300 300"
            aria-hidden="true"
          >
            <line
              x1={winStart.x}
              y1={winStart.y}
              x2={winEnd.x}
              y2={winEnd.y}
              stroke={winPlayer === 'X' ? 'var(--x)' : 'var(--o)'}
              strokeWidth="8"
              strokeLinecap="round"
              opacity="0.82"
            />
          </svg>
        )}
      </div>
    </div>
  );
}
