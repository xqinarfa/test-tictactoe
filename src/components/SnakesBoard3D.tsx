import { useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import {
  getBoardSquaresTopToBottom,
  getEffectiveBoardMaps,
  squareToGrid,
  squareToPercent,
} from '../engine/snakesRules';
import type {
  SnakesCardEvent,
  SnakesColorKey,
  SnakesPlayerState,
} from '../types/game';
import { animDuration, isReducedMotion } from '../ui/fx';

export interface SnakesBoardCardFx {
  event: SnakesCardEvent;
  nonce: number;
  actorPos: number;
  targetPos: number | null;
}

interface SnakesBoard3DProps {
  players: SnakesPlayerState[];
  displayPositions: Record<string, number>;
  activePlayerId: string | null;
  kickedIds: string[];
  jumpingIds?: string[];
  highlightedSquare: number | null;
  isBoardSwapped?: boolean;
  quakeNonce?: number;
  activeCardFx?: SnakesBoardCardFx | null;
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
  jumpingIds = [],
  highlightedSquare,
  isBoardSwapped = false,
  quakeNonce = 0,
  activeCardFx = null,
}: SnakesBoard3DProps) {
  const squares = useMemo(() => getBoardSquaresTopToBottom(), []);
  const zigZagPath = useMemo(() => buildZigZagPath(), []);
  const boardMaps = useMemo(
    () => getEffectiveBoardMaps(isBoardSwapped),
    [isBoardSwapped],
  );
  const ladders = useMemo(
    () => Object.entries(boardMaps.ladders).map(([f, t]) => [Number(f), t] as const),
    [boardMaps],
  );
  const snakes = useMemo(
    () =>
      Object.entries(boardMaps.snakes).map(([f, t], idx) => ({
        from: Number(f),
        to: t,
        theme: SNAKE_THEMES[idx % SNAKE_THEMES.length],
        ...buildSnakeGeometry(Number(f), t, idx),
      })),
    [boardMaps],
  );

  const boardFrameRef = useRef<HTMLDivElement | null>(null);
  const fxLayerRef = useRef<SVGGElement | null>(null);
  const pawnRefs = useRef<Record<string, SVGGElement | null>>({});

  useEffect(() => {
    const el = boardFrameRef.current;
    if (!el || quakeNonce === 0 || isReducedMotion()) return;
    gsap.killTweensOf(el);
    gsap.fromTo(
      el,
      { x: 0, y: 0, rotation: 0 },
      {
        keyframes: [
          { x: -9, y: 3, rotation: -0.95, duration: 0.06 },
          { x: 9, y: -3, rotation: 0.95, duration: 0.06 },
          { x: -7, y: -2, rotation: -0.65, duration: 0.065 },
          { x: 7, y: 2, rotation: 0.65, duration: 0.065 },
          { x: -4, y: 1, rotation: -0.35, duration: 0.065 },
          { x: 0, y: 0, rotation: 0, duration: 0.085 },
        ],
        ease: 'power2.out',
      },
    );
  }, [quakeNonce]);

  useEffect(() => {
    if (!activeCardFx) return;
    const reduced = isReducedMotion();
    const frameEl = boardFrameRef.current;
    const fxEl = fxLayerRef.current;

    if (
      activeCardFx.event.cardId === 'swap_snakes_ladders' &&
      frameEl &&
      !reduced
    ) {
      gsap.killTweensOf(frameEl);
      gsap.fromTo(
        frameEl,
        { scale: 0.968 },
        { scale: 1, duration: 0.38, ease: 'power2.out', clearProps: 'transform' },
      );
    }

    if (!fxEl) return;
    const rings = fxEl.querySelectorAll('.fx-pulse-ring');
    const windLines = fxEl.querySelectorAll('.fx-wind-streak');
    const arc = fxEl.querySelector('.fx-swap-arc');

    if (rings.length > 0) {
      gsap.killTweensOf(rings);
      gsap.fromTo(
        rings,
        { scale: 0.72, opacity: 0.88, transformOrigin: 'center center' },
        {
          scale: reduced ? 1 : 2.15,
          opacity: 0,
          duration: reduced ? 0.25 : 0.72,
          stagger: 0.085,
          ease: 'power2.out',
        },
      );
    }

    if (windLines.length > 0) {
      gsap.killTweensOf(windLines);
      gsap.fromTo(
        windLines,
        { x: reduced ? 0 : 280, opacity: 0 },
        {
          x: reduced ? 0 : -280,
          opacity: 0.82,
          duration: reduced ? 0.22 : 0.46,
          stagger: 0.05,
          ease: 'power2.out',
          onComplete: () => {
            gsap.to(windLines, { opacity: 0, duration: 0.24, ease: 'power2.out' });
          },
        },
      );
    }

    if (arc instanceof SVGPathElement) {
      const length = arc.getTotalLength ? arc.getTotalLength() : 600;
      gsap.killTweensOf(arc);
      gsap.fromTo(
        arc,
        { strokeDasharray: length, strokeDashoffset: reduced ? 0 : length, opacity: 0.95 },
        {
          strokeDashoffset: 0,
          opacity: 0.95,
          duration: reduced ? 0.16 : 0.5,
          ease: 'power2.out',
          onComplete: () => {
            gsap.to(arc, { opacity: 0, duration: 0.3, delay: 0.36, ease: 'power2.out' });
          },
        },
      );
    }
  }, [activeCardFx]);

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
        ref={boardFrameRef}
        className="w-full rounded-[22px] p-2 sm:p-2.5"
        style={{
          backgroundColor: isBoardSwapped ? 'var(--area)' : 'var(--rail)',
          boxShadow: isBoardSwapped
            ? '0 0 0 2px var(--area), inset 0 2px 4px rgba(255,255,255,0.22), inset 0 -3px 6px rgba(15,18,24,0.24)'
            : 'inset 0 2px 4px rgba(255,255,255,0.22), inset 0 -3px 6px rgba(15,18,24,0.18)',
          transition: 'background-color 260ms var(--ease-out), box-shadow 260ms var(--ease-out)',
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
              const isLadderStart = num in boardMaps.ladders;
              const isSnakeHead = num in boardMaps.snakes;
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

          {/* Tactile Enamel Pawn Chips + Status Auras */}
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
              const isFrozen = (p.frozenTurns ?? 0) > 0;
              const isGliding = jumpingIds.includes(p.id) || kickedIds.includes(p.id);
              const initial = p.nickname.trim().slice(0, 1).toUpperCase() || 'P';

              return (
                <g
                  key={p.id}
                  className={isGliding ? 'iso-svg-pawn iso-svg-pawn-glide' : 'iso-svg-pawn'}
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
                    {/* Perisai Ular aura */}
                    {p.shielded && (
                      <circle
                        cx="0"
                        cy="-1.5"
                        r="34"
                        fill="rgba(35, 85, 224, 0.14)"
                        stroke="#2355e0"
                        strokeWidth="3.5"
                        strokeDasharray="10 6"
                      />
                    )}
                    {/* Beku aura */}
                    {isFrozen && (
                      <circle
                        cx="0"
                        cy="-1.5"
                        r="30"
                        fill="rgba(125, 211, 252, 0.24)"
                        stroke="#0ea5e9"
                        strokeWidth="3.5"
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
                    {/* Reverse-roll crimson chevron pip */}
                    {p.reversedNextRoll && (
                      <g transform="translate(19, -20)">
                        <circle r="10.5" fill="#c83523" stroke="#ffffff" strokeWidth="2.2" />
                        <path
                          d="M 1 -4 L -3 0 L 1 4 M 5 -4 L 1 0 L 5 4"
                          fill="none"
                          stroke="#ffffff"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </g>
                    )}
                    {/* Shield mini crest pip */}
                    {p.shielded && (
                      <g transform="translate(-19, -20)">
                        <circle r="10.5" fill="#2355e0" stroke="#ffffff" strokeWidth="2.2" />
                        <path
                          d="M 0 -5 L -4.5 -3 L -4.5 0.5 C -4.5 3.2 -2.4 5 0 6 C 2.4 5 4.5 3.2 4.5 0.5 L 4.5 -3 Z"
                          fill="none"
                          stroke="#ffffff"
                          strokeWidth="1.9"
                          strokeLinejoin="round"
                        />
                      </g>
                    )}
                  </g>
                </g>
              );
            })}
          </g>

          {/* Signature Power-Up Card FX Layer */}
          {activeCardFx && (
            <g key={activeCardFx.nonce} ref={fxLayerRef} pointerEvents="none">
              {activeCardFx.event.cardId === 'board_quake' && (
                <>
                  <circle
                    className="fx-pulse-ring"
                    cx="500"
                    cy="500"
                    r="210"
                    fill="none"
                    stroke="var(--area)"
                    strokeWidth="12"
                  />
                  <circle
                    className="fx-pulse-ring"
                    cx="500"
                    cy="500"
                    r="130"
                    fill="none"
                    stroke="var(--amber)"
                    strokeWidth="8"
                  />
                </>
              )}

              {activeCardFx.event.cardId === 'swap_snakes_ladders' && (
                <circle
                  className="fx-pulse-ring"
                  cx="500"
                  cy="500"
                  r="240"
                  fill="none"
                  stroke="var(--area)"
                  strokeWidth="16"
                />
              )}

              {activeCardFx.event.cardId === 'wind_storm' && (
                <g>
                  {[160, 300, 440, 580, 720, 860].map((y, idx) => (
                    <line
                      key={y}
                      className="fx-wind-streak"
                      x1={idx % 2 === 0 ? 180 : 120}
                      y1={y}
                      x2={idx % 2 === 0 ? 860 : 780}
                      y2={y}
                      stroke="var(--area)"
                      strokeWidth={idx % 2 === 0 ? 10 : 6}
                      strokeLinecap="round"
                      opacity="0"
                    />
                  ))}
                </g>
              )}

              {activeCardFx.event.cardId === 'swap_position' &&
                activeCardFx.targetPos !== null && (() => {
                  const a = sqCenter(activeCardFx.actorPos);
                  const b = sqCenter(activeCardFx.targetPos);
                  const mx = (a.x + b.x) / 2;
                  const my = (a.y + b.y) / 2 - 90;
                  return (
                    <>
                      <path
                        className="fx-swap-arc"
                        d={`M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`}
                        fill="none"
                        stroke="var(--o)"
                        strokeWidth="10"
                        strokeLinecap="round"
                      />
                      <circle
                        className="fx-pulse-ring"
                        cx={a.x}
                        cy={a.y}
                        r="38"
                        fill="none"
                        stroke="var(--o)"
                        strokeWidth="7"
                      />
                      <circle
                        className="fx-pulse-ring"
                        cx={b.x}
                        cy={b.y}
                        r="38"
                        fill="none"
                        stroke="var(--o)"
                        strokeWidth="7"
                      />
                    </>
                  );
                })()}

              {(activeCardFx.event.cardId === 'freeze_turn' ||
                activeCardFx.event.cardId === 'reverse_roll') &&
                activeCardFx.targetPos !== null && (() => {
                  const t = sqCenter(activeCardFx.targetPos);
                  const stroke =
                    activeCardFx.event.cardId === 'freeze_turn'
                      ? '#0ea5e9'
                      : 'var(--o)';
                  return (
                    <circle
                      className="fx-pulse-ring"
                      cx={t.x}
                      cy={t.y}
                      r="42"
                      fill="none"
                      stroke={stroke}
                      strokeWidth="9"
                    />
                  );
                })()}

              {(activeCardFx.event.cardId === 'double_dice' ||
                activeCardFx.event.cardId === 'high_roll' ||
                activeCardFx.event.cardId === 'snake_shield') && (() => {
                  const a = sqCenter(activeCardFx.actorPos);
                  return (
                    <circle
                      className="fx-pulse-ring"
                      cx={a.x}
                      cy={a.y}
                      r="42"
                      fill="none"
                      stroke="var(--x)"
                      strokeWidth="9"
                    />
                  );
                })()}
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
