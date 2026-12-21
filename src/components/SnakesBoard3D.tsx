import { useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import {
  SNAKES_LADDERS,
  SNAKES_SNAKES,
  getBoardSquaresTopToBottom,
  squareToGrid,
  squareToPercent,
} from '../engine/snakesRules';
import type { SnakesColorKey, SnakesPlayerState } from '../types/game';
import { animDuration } from '../ui/fx';

interface SnakesBoard3DProps {
  players: SnakesPlayerState[];
  displayPositions: Record<string, number>;
  activePlayerId: string | null;
  kickedIds: string[];
  highlightedSquare: number | null;
}

const COLOR_STYLES: Record<
  SnakesColorKey,
  { fill: string; shade: string; light: string; ring: string; ink: string }
> = {
  blue: {
    fill: '#2355e0',
    shade: '#16358c',
    light: '#7da3ff',
    ring: '#93b4ff',
    ink: '#ffffff',
  },
  red: {
    fill: '#c83523',
    shade: '#861f12',
    light: '#ff9687',
    ring: '#ffb3a8',
    ink: '#ffffff',
  },
  emerald: {
    fill: '#0a6e4c',
    shade: '#064530',
    light: '#52d6a6',
    ring: '#6ee7b7',
    ink: '#ffffff',
  },
  amber: {
    fill: '#b47406',
    shade: '#784c02',
    light: '#f7c96a',
    ring: '#fcd34d',
    ink: '#ffffff',
  },
};

const SNAKE_THEMES = [
  { body: '#b03a2e', stripe: '#f2c1b6', dark: '#6d1f17' },
  { body: '#2e6f56', stripe: '#b8e2ce', dark: '#1a4232' },
  { body: '#6c497c', stripe: '#e0cce8', dark: '#3f284a' },
  { body: '#a85a24', stripe: '#f5d4b8', dark: '#633312' },
  { body: '#943550', stripe: '#ecc0cc', dark: '#571c2d' },
  { body: '#37627a', stripe: '#bad5e3', dark: '#1e3947' },
  { body: '#7c5d23', stripe: '#e8d6ae', dark: '#483511' },
  { body: '#4b4b75', stripe: '#cccce6', dark: '#292945' },
];

const SHARE_OFFSETS: readonly { dx: number; dy: number }[] = [
  { dx: 0, dy: 0 },
  { dx: -20, dy: 12 },
  { dx: 20, dy: -12 },
  { dx: -18, dy: -14 },
];

const BOARD_SIZE = 1000;
const CELL = BOARD_SIZE / 10;

function sqCenter(num: number): { x: number; y: number } {
  const p = squareToPercent(num);
  return { x: p.x * 10, y: p.y * 10 };
}

function buildZigZagPath(): string {
  const pts: string[] = [];
  for (let n = 1; n <= 100; n++) {
    const c = sqCenter(n);
    pts.push(`${n === 1 ? 'M' : 'L'} ${c.x} ${c.y}`);
  }
  return pts.join(' ');
}

function buildSnakeGeometry(fromSq: number, toSq: number, seed: number) {
  const a = sqCenter(fromSq);
  const b = sqCenter(toSq);
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const len = Math.hypot(vx, vy) || 1;
  const nx = -vy / len;
  const ny = vx / len;
  const wave = (seed % 2 === 0 ? 1 : -1) * Math.min(72, len * 0.21);

  const c1x = a.x + vx * 0.3 + nx * wave;
  const c1y = a.y + vy * 0.3 + ny * wave;
  const c2x = a.x + vx * 0.7 - nx * wave;
  const c2y = a.y + vy * 0.7 - ny * wave;

  const d = `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  const headAngle = (Math.atan2(a.y - c1y, a.x - c1x) * 180) / Math.PI;
  return { d, head: a, tail: b, headAngle };
}

function CraftedLadder({ fromSq, toSq }: { fromSq: number; toSq: number }) {
  const a = sqCenter(fromSq);
  const b = sqCenter(toSq);
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const len = Math.hypot(vx, vy) || 1;
  const nx = (-vy / len) * 13;
  const ny = (vx / len) * 13;
  const steps = Math.max(4, Math.round(len / 40));

  return (
    <g>
      {/* Directional board shadow */}
      <line
        x1={a.x - nx + 5}
        y1={a.y - ny + 7}
        x2={b.x - nx + 5}
        y2={b.y - ny + 7}
        stroke="rgba(15, 18, 24, 0.18)"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <line
        x1={a.x + nx + 5}
        y1={a.y + ny + 7}
        x2={b.x + nx + 5}
        y2={b.y + ny + 7}
        stroke="rgba(15, 18, 24, 0.18)"
        strokeWidth="10"
        strokeLinecap="round"
      />
      {/* Wooden rungs */}
      {Array.from({ length: steps - 1 }, (_, i) => {
        const t = (i + 1) / steps;
        const rx = a.x + vx * t;
        const ry = a.y + vy * t;
        return (
          <g key={i}>
            <line
              x1={rx - nx}
              y1={ry - ny + 2.5}
              x2={rx + nx}
              y2={ry + ny + 2.5}
              stroke="#6f4510"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
            <line
              x1={rx - nx}
              y1={ry - ny}
              x2={rx + nx}
              y2={ry + ny}
              stroke="#d69e43"
              strokeWidth="6.5"
              strokeLinecap="round"
            />
          </g>
        );
      })}
      {/* Left rail (dark edge + oak fill + highlight) */}
      <line
        x1={a.x - nx}
        y1={a.y - ny}
        x2={b.x - nx}
        y2={b.y - ny}
        stroke="#633c0d"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <line
        x1={a.x - nx}
        y1={a.y - ny}
        x2={b.x - nx}
        y2={b.y - ny}
        stroke="#a86d20"
        strokeWidth="6.8"
        strokeLinecap="round"
      />
      <line
        x1={a.x - nx - 1.2}
        y1={a.y - ny - 1.2}
        x2={b.x - nx - 1.2}
        y2={b.y - ny - 1.2}
        stroke="#eab968"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.7"
      />
      {/* Right rail */}
      <line
        x1={a.x + nx}
        y1={a.y + ny}
        x2={b.x + nx}
        y2={b.y + ny}
        stroke="#633c0d"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <line
        x1={a.x + nx}
        y1={a.y + ny}
        x2={b.x + nx}
        y2={b.y + ny}
        stroke="#a86d20"
        strokeWidth="6.8"
        strokeLinecap="round"
      />
      <line
        x1={a.x + nx - 1.2}
        y1={a.y + ny - 1.2}
        x2={b.x + nx - 1.2}
        y2={b.y + ny - 1.2}
        stroke="#eab968"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.7"
      />
      {/* Small brass joint pins */}
      {Array.from({ length: steps - 1 }, (_, i) => {
        const t = (i + 1) / steps;
        const rx = a.x + vx * t;
        const ry = a.y + vy * t;
        return (
          <g key={`pin-${i}`}>
            <circle cx={rx - nx} cy={ry - ny} r="2.1" fill="#fde3a7" />
            <circle cx={rx + nx} cy={ry + ny} r="2.1" fill="#fde3a7" />
          </g>
        );
      })}
    </g>
  );
}

export function SnakesBoard3D({
  players,
  displayPositions,
  activePlayerId,
  kickedIds,
  highlightedSquare,
}: SnakesBoard3DProps) {
  const squares = useMemo(() => getBoardSquaresTopToBottom(), []);
  const zigZagPath = useMemo(() => buildZigZagPath(), []);
  const ladders = useMemo(
    () => Object.entries(SNAKES_LADDERS).map(([f, t]) => [Number(f), t] as const),
    [],
  );
  const snakes = useMemo(
    () =>
      Object.entries(SNAKES_SNAKES).map(([f, t], idx) => ({
        from: Number(f),
        to: t,
        theme: SNAKE_THEMES[idx % SNAKE_THEMES.length],
        ...buildSnakeGeometry(Number(f), t, idx),
      })),
    [],
  );

  const pawnRefs = useRef<Record<string, SVGGElement | null>>({});

  useEffect(() => {
    for (const id of kickedIds) {
      const el = pawnRefs.current[id];
      if (!el) continue;
      gsap.fromTo(
        el,
        { scale: 1.18, transformOrigin: 'center center' },
        { scale: 1, duration: animDuration(0.22), ease: 'power3.out' },
      );
    }
  }, [kickedIds]);

  const occupancy = useMemo(() => {
    const map = new Map<number, string[]>();
    for (const p of players) {
      const pos = displayPositions[p.id] ?? p.position;
      const list = map.get(pos) ?? [];
      list.push(p.id);
      map.set(pos, list);
    }
    return map;
  }, [players, displayPositions]);

  return (
    <div className="w-full flex items-center justify-center">
      <div
        className="w-full rounded-[22px] p-2 sm:p-2.5"
        style={{
          backgroundColor: 'var(--rail)',
          boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.22), inset 0 -3px 6px rgba(15,18,24,0.18)',
        }}
      >
        <svg
          viewBox="0 0 1000 1000"
          className="w-full h-auto aspect-square block rounded-[14px] overflow-hidden select-none"
          role="img"
          aria-label="Papan Ular Tangga 10x10 dari petak 1 hingga 100"
        >
          {/* 10x10 board surface */}
          <g>
            {squares.map((num, idx) => {
              const vRow = Math.floor(idx / 10);
              const col = idx % 10;
              const x = col * CELL;
              const y = vRow * CELL;
              const { row } = squareToGrid(num);
              const isAlt = (vRow + col) % 2 === 1;
              const isStart = num === 1;
              const isFinish = num === 100;
              const isHighlight = highlightedSquare === num;
              const isLadderStart = num in SNAKES_LADDERS;
              const isSnakeHead = num in SNAKES_SNAKES;
              const isRowEndRight = row % 2 === 0 && col === 9 && num < 100;
              const isRowEndLeft = row % 2 === 1 && col === 0 && num < 100;

              const fill = isFinish
                ? 'var(--amber-soft)'
                : isStart
                  ? 'var(--valid-soft)'
                  : isAlt
                    ? 'var(--surface-cell)'
                    : 'var(--surface)';

              const numColor = isFinish
                ? 'var(--amber-ink)'
                : isStart
                  ? 'var(--valid)'
                  : isSnakeHead
                    ? 'var(--o)'
                    : isLadderStart
                      ? 'var(--x)'
                      : 'var(--ink-faint)';

              return (
                <g key={num}>
                  <rect
                    x={x}
                    y={y}
                    width={CELL}
                    height={CELL}
                    fill={fill}
                    stroke="var(--line-subtle)"
                    strokeWidth="1.5"
                  />
                  {/* Subtle marker dot for ladder base / snake head */}
                  {isLadderStart && (
                    <circle
                      cx={x + CELL - 15}
                      cy={y + 18}
                      r="5"
                      fill="var(--x)"
                      opacity="0.65"
                    />
                  )}
                  {isSnakeHead && (
                    <circle
                      cx={x + CELL - 15}
                      cy={y + 18}
                      r="5"
                      fill="var(--o)"
                      opacity="0.7"
                    />
                  )}
                  {isHighlight && (
                    <rect
                      x={x + 4}
                      y={y + 4}
                      width={CELL - 8}
                      height={CELL - 8}
                      rx="12"
                      fill="none"
                      stroke="var(--x)"
                      strokeWidth="5"
                    />
                  )}
                  <text
                    x={x + 11}
                    y={y + 26}
                    className="font-mono-data"
                    fontSize={isStart || isFinish ? '23' : '20'}
                    fontWeight="800"
                    fill={numColor}
                  >
                    {num}
                  </text>
                  {/* Row-turn upward hint */}
                  {(isRowEndRight || isRowEndLeft) && (
                    <path
                      d={`M ${x + CELL - 18} ${y + CELL - 12} L ${x + CELL - 13} ${y + CELL - 19} L ${x + CELL - 8} ${y + CELL - 12}`}
                      fill="none"
                      stroke="var(--ink-faint)"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity="0.45"
                    />
                  )}
                  {isStart && (
                    <text
                      x={x + 11}
                      y={y + CELL - 12}
                      fontSize="13"
                      fontWeight="800"
                      letterSpacing="0.9"
                      fill="var(--valid)"
                    >
                      MULAI
                    </text>
                  )}
                  {isFinish && (
                    <g>
                      {/* Clean geometric 3-point crown */}
                      <path
                        d={`M ${x + 30} ${y + 62} L ${x + 36} ${y + 40} L ${x + 50} ${y + 52} L ${x + 64} ${y + 40} L ${x + 70} ${y + 62} Z`}
                        fill="var(--amber)"
                      />
                      <text
                        x={x + 11}
                        y={y + CELL - 12}
                        fontSize="13"
                        fontWeight="800"
                        letterSpacing="0.9"
                        fill="var(--amber-ink)"
                      >
                        FINIS
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>

          {/* Subtle dashed boustrophedon flow guide */}
          <path
            d={zigZagPath}
            fill="none"
            stroke="var(--rail)"
            strokeWidth="3"
            strokeDasharray="6 14"
            opacity="0.32"
            pointerEvents="none"
          />

          {/* Crafted Ladders & Snakes */}
          <g pointerEvents="none">
            {ladders.map(([from, to]) => (
              <CraftedLadder key={`lad-${from}`} fromSq={from} toSq={to} />
            ))}

            {snakes.map((s) => (
              <g key={`snk-${s.from}`}>
                {/* Soft ground shadow */}
                <path
                  d={s.d}
                  fill="none"
                  stroke="rgba(15, 18, 24, 0.2)"
                  strokeWidth="22"
                  strokeLinecap="round"
                  transform="translate(5, 7)"
                />
                {/* Dark outline */}
                <path
                  d={s.d}
                  fill="none"
                  stroke={s.theme.dark}
                  strokeWidth="19"
                  strokeLinecap="round"
                />
                {/* Main snake skin */}
                <path
                  d={s.d}
                  fill="none"
                  stroke={s.theme.body}
                  strokeWidth="14"
                  strokeLinecap="round"
                />
                {/* Diamond scale stripe */}
                <path
                  d={s.d}
                  fill="none"
                  stroke={s.theme.stripe}
                  strokeWidth="5.5"
                  strokeDasharray="8 16"
                  strokeLinecap="round"
                  opacity="0.72"
                />
                {/* Tail tip */}
                <circle cx={s.tail.x} cy={s.tail.y} r="6.5" fill={s.theme.dark} />
                <circle cx={s.tail.x} cy={s.tail.y} r="4.2" fill={s.theme.body} />
                {/* Head */}
                <g transform={`translate(${s.head.x}, ${s.head.y}) rotate(${s.headAngle})`}>
                  <path
                    d="M 14 0 L 26 -6 M 14 0 L 26 6"
                    stroke="#dc2626"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <ellipse
                    cx="0"
                    cy="0"
                    rx="17"
                    ry="13"
                    fill={s.theme.dark}
                  />
                  <ellipse
                    cx="0"
                    cy="0"
                    rx="14.5"
                    ry="10.8"
                    fill={s.theme.body}
                  />
                  <circle cx="6.2" cy="-4.8" r="3.2" fill="#ffffff" />
                  <circle cx="6.2" cy="4.8" r="3.2" fill="#ffffff" />
                  <circle cx="7.4" cy="-4.8" r="1.6" fill="#111419" />
                  <circle cx="7.4" cy="4.8" r="1.6" fill="#111419" />
                </g>
              </g>
            ))}
          </g>

          {/* Tactile Enamel Pawn Chips */}
          <g pointerEvents="none">
            {players.map((p) => {
              const pos = displayPositions[p.id] ?? p.position;
              const c = sqCenter(pos);
              const shared = occupancy.get(pos) ?? [p.id];
              const slotIdx = Math.max(0, shared.indexOf(p.id));
              const offset =
                shared.length > 1
                  ? SHARE_OFFSETS[slotIdx % SHARE_OFFSETS.length]
                  : { dx: 0, dy: 0 };
              const st = COLOR_STYLES[p.color];
              const isActive = activePlayerId === p.id;
              const initial = p.nickname.trim().slice(0, 1).toUpperCase() || 'P';

              return (
                <g
                  key={p.id}
                  className="iso-svg-pawn"
                  style={{
                    transform: `translate(${c.x + offset.dx}px, ${c.y + offset.dy}px)`,
                  }}
                >
                  <g
                    ref={(el) => {
                      pawnRefs.current[p.id] = el;
                    }}
                  >
                    <circle
                      cx="0"
                      cy="6"
                      r={isActive ? 28 : 24}
                      fill="rgba(15,18,24,0.3)"
                    />
                    {isActive && (
                      <circle
                        cx="0"
                        cy="-1"
                        r="32"
                        fill="none"
                        stroke={st.ring}
                        strokeWidth="5"
                      />
                    )}
                    <circle cx="0" cy="0" r="24.5" fill={st.shade} />
                    <circle
                      cx="0"
                      cy="-2.5"
                      r="21.5"
                      fill={st.fill}
                      stroke="#ffffff"
                      strokeWidth="2.8"
                    />
                    <path
                      d="M -13 -11 A 16 16 0 0 1 13 -11"
                      fill="none"
                      stroke={st.light}
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      opacity="0.65"
                    />
                    <text
                      x="0"
                      y="6"
                      textAnchor="middle"
                      fontSize="22"
                      fontWeight="800"
                      fill={st.ink}
                    >
                      {initial}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    </div>
  );
}
