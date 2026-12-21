import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { animDuration } from '../ui/fx';

interface SnakesDice3DProps {
  value: number;
  rollNonce: number;
  disabled: boolean;
  label: string;
  onRoll: () => void;
}

/** Rotation angles that bring each die face (1..6) forward to the viewer. */
const FACE_ROTATIONS: Record<number, { x: number; y: number }> = {
  1: { x: 0, y: 0 },
  2: { x: 0, y: -90 },
  3: { x: -90, y: 0 },
  4: { x: 90, y: 0 },
  5: { x: 0, y: 90 },
  6: { x: 0, y: 180 },
};

const PIP_LAYOUTS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function DiceFace({ num, className }: { num: number; className: string }) {
  const pips = PIP_LAYOUTS[num] ?? [4];
  return (
    <div
      className={`dice-face ${className}`}
      aria-hidden="true"
    >
      <div className="grid grid-cols-3 grid-rows-3 gap-1 w-full h-full p-2.5">
        {Array.from({ length: 9 }, (_, idx) => (
          <span key={idx} className="flex items-center justify-center">
            {pips.includes(idx) && (
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{
                  backgroundColor: num === 1 || num === 6 ? 'var(--o)' : 'var(--ink)',
                }}
              />
            )}
          </span>
        ))}
      </div>
    </div>
  );
}

export function SnakesDice3D({
  value,
  rollNonce,
  disabled,
  label,
  onRoll,
}: SnakesDice3DProps) {
  const cubeRef = useRef<HTMLDivElement | null>(null);
  const spinCountRef = useRef(0);

  useEffect(() => {
    const el = cubeRef.current;
    if (!el) return;

    const target = FACE_ROTATIONS[value] ?? FACE_ROTATIONS[1];
    if (rollNonce === 0) {
      gsap.set(el, { rotationX: target.x - 14, rotationY: target.y + 18 });
      return;
    }

    spinCountRef.current += 1;
    const extraX = spinCountRef.current % 2 === 0 ? 720 : 360;
    const extraY = spinCountRef.current % 2 === 0 ? 360 : 720;

    gsap.killTweensOf(el);
    gsap.to(el, {
      rotationX: target.x + extraX - 14,
      rotationY: target.y + extraY + 18,
      duration: animDuration(0.52),
      ease: 'power3.out',
    });
  }, [value, rollNonce]);

  return (
    <div className="flex items-center gap-4">
      <div className="dice-scene shrink-0" aria-hidden="true">
        <div ref={cubeRef} className="dice-cube">
          <DiceFace num={1} className="dice-face-1" />
          <DiceFace num={2} className="dice-face-2" />
          <DiceFace num={3} className="dice-face-3" />
          <DiceFace num={4} className="dice-face-4" />
          <DiceFace num={5} className="dice-face-5" />
          <DiceFace num={6} className="dice-face-6" />
        </div>
      </div>

      <button
        type="button"
        disabled={disabled}
        onClick={onRoll}
        className="btn-primary-hover flex-1 min-h-[48px] px-4 py-3 rounded-2xl text-sm font-extrabold tracking-[-0.01em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--x)] disabled:opacity-45"
        style={{
          backgroundColor: 'var(--ink)',
          color: 'var(--surface)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        {label}
      </button>
    </div>
  );
}
