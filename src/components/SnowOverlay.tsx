import { useEffect, useRef, useState } from 'react';

interface SnowOverlayProps {
  enabled: boolean;
  isDark: boolean;
}

interface Snowflake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftPhase: number;
  driftFreq: number;
  driftAmp: number;
  opacity: number;
  depth: number; // 0 (jauh) .. 1 (dekat)
}

const BIN_WIDTH = 4; // px per kolom akumulasi
const FADE_DURATION_MS = 380;

function getMaxHeight(viewportWidth: number): number {
  return viewportWidth >= 640 ? 85 : 50;
}

function getFlakeCount(viewportWidth: number): number {
  if (viewportWidth < 640) {
    return Math.round(30 + Math.min(1, viewportWidth / 640) * 15);
  }
  const t = Math.min(1, (viewportWidth - 640) / (1440 - 640));
  return Math.round(60 + t * 30);
}

function createInitialMounds(binCount: number, maxHeight: number): Float32Array {
  const heights = new Float32Array(binCount);
  const baseLevel = maxHeight * 0.25;
  const p1 = 0.7;
  const p2 = 2.1;
  const p3 = 4.3;

  for (let i = 0; i < binCount; i++) {
    const u = i / Math.max(1, binCount - 1);
    const wave =
      Math.sin(u * Math.PI * 2 + p1) * 0.42 +
      Math.sin(u * Math.PI * 4.5 + p2) * 0.34 +
      Math.cos(u * Math.PI * 7.5 + p3) * 0.16;
    // Sedikit lebih tinggi di sisi kiri/kanan seperti tumpukan alami di sudut layar
    const edgeBoost = Math.pow(Math.abs(u - 0.5) * 2, 2.2) * 0.35;
    heights[i] = Math.max(
      maxHeight * 0.08,
      Math.min(maxHeight * 0.52, baseLevel * (1 + wave * 0.48 + edgeBoost)),
    );
  }
  return heights;
}

function resampleHeights(
  prev: Float32Array,
  nextCount: number,
  prevMaxHeight: number,
  nextMaxHeight: number,
): Float32Array {
  if (prev.length === 0 || nextCount <= 0) {
    return createInitialMounds(Math.max(1, nextCount), nextMaxHeight);
  }
  const scaleY = prevMaxHeight > 0 ? nextMaxHeight / prevMaxHeight : 1;
  const next = new Float32Array(nextCount);
  for (let i = 0; i < nextCount; i++) {
    const srcPos = (i / Math.max(1, nextCount - 1)) * (prev.length - 1);
    const i0 = Math.floor(srcPos);
    const i1 = Math.min(prev.length - 1, i0 + 1);
    const frac = srcPos - i0;
    const interpolated = prev[i0] * (1 - frac) + prev[i1] * frac;
    next[i] = Math.min(nextMaxHeight, Math.max(0, interpolated * scaleY));
  }
  return next;
}

function createFlake(
  width: number,
  height: number,
  randomY: boolean,
): Snowflake {
  const depth = Math.random(); // 0 = jauh/kecil, 1 = dekat/besar
  const radius = 1.2 + depth * 2.8;
  const speedY = 20 + depth * 46 + Math.random() * 14;
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -radius - Math.random() * 24,
    radius,
    speedY,
    driftPhase: Math.random() * Math.PI * 2,
    driftFreq: 0.55 + Math.random() * 0.85,
    driftAmp: 8 + depth * 18,
    opacity: 0.35 + depth * 0.55,
    depth,
  };
}

function depositSnow(
  heights: Float32Array,
  x: number,
  radius: number,
  maxHeight: number,
) {
  const centerBin = Math.round(x / BIN_WIDTH);
  const spread = Math.max(3, Math.round(radius * 2.4));
  const amount = 0.24 + radius * 0.085;

  for (let offset = -spread; offset <= spread; offset++) {
    const idx = centerBin + offset;
    if (idx < 0 || idx >= heights.length) continue;
    const falloff = Math.exp(-(offset * offset) / (spread * spread * 0.48));
    const current = heights[idx];
    // Perlambat pertumbuhan saat mendekati tinggi maksimal agar tetap stabil alami
    const headroom = Math.max(0, 1 - current / maxHeight);
    heights[idx] = Math.min(maxHeight, current + amount * falloff * (0.18 + headroom * 0.82));
  }
}

function smoothHeights(heights: Float32Array, maxHeight: number) {
  const len = heights.length;
  if (len < 3) return;
  let prev = heights[0];
  for (let i = 1; i < len - 1; i++) {
    const cur = heights[i];
    const next = heights[i + 1];
    // Diffusi halus meniru salju yang memadat dan merata perlahan
    const avg = (prev + cur * 2 + next) * 0.25;
    let updated = cur + (avg - cur) * 0.14;
    if (updated > maxHeight * 0.94) {
      updated -= (updated - maxHeight * 0.94) * 0.06;
    }
    heights[i] = updated;
    prev = cur;
  }
}

function drawMounds(
  ctx: CanvasRenderingContext2D,
  heights: Float32Array,
  width: number,
  height: number,
  maxHeight: number,
  isDark: boolean,
) {
  const len = heights.length;
  if (len < 2) return;

  const tracePath = (yOffset = 0, scaleY = 1) => {
    ctx.beginPath();
    ctx.moveTo(0, height);
    const firstY = height - heights[0] * scaleY + yOffset;
    ctx.lineTo(0, firstY);

    for (let i = 1; i < len - 1; i++) {
      const x0 = i * BIN_WIDTH;
      const y0 = height - heights[i] * scaleY + yOffset;
      const x1 = (i + 1) * BIN_WIDTH;
      const y1 = height - heights[i + 1] * scaleY + yOffset;
      const midX = (x0 + x1) * 0.5;
      const midY = (y0 + y1) * 0.5;
      ctx.quadraticCurveTo(x0, y0, midX, midY);
    }

    const lastY = height - heights[len - 1] * scaleY + yOffset;
    ctx.lineTo(width, lastY);
    ctx.lineTo(width, height);
    ctx.closePath();
  };

  // Lapisan gundukan belakang (efek kedalaman lembut)
  ctx.save();
  tracePath(2, 1.18);
  const backGrad = ctx.createLinearGradient(0, height - maxHeight * 1.2, 0, height);
  if (isDark) {
    backGrad.addColorStop(0, 'rgba(195, 214, 238, 0.22)');
    backGrad.addColorStop(1, 'rgba(148, 175, 210, 0.34)');
  } else {
    backGrad.addColorStop(0, 'rgba(186, 209, 238, 0.42)');
    backGrad.addColorStop(1, 'rgba(148, 179, 218, 0.52)');
  }
  ctx.fillStyle = backGrad;
  ctx.fill();
  ctx.restore();

  // Bayangan tipis di bawah tepi atas gundukan utama (penting untuk kontras di mode terang)
  ctx.save();
  tracePath(0, 1);
  ctx.shadowColor = isDark
    ? 'rgba(200, 224, 255, 0.22)'
    : 'rgba(100, 130, 170, 0.28)';
  ctx.shadowBlur = isDark ? 14 : 10;
  ctx.shadowOffsetY = isDark ? -2 : -3;

  const mainGrad = ctx.createLinearGradient(0, height - maxHeight, 0, height);
  if (isDark) {
    mainGrad.addColorStop(0, 'rgba(248, 251, 255, 0.94)');
    mainGrad.addColorStop(0.55, 'rgba(220, 232, 248, 0.88)');
    mainGrad.addColorStop(1, 'rgba(188, 207, 232, 0.84)');
  } else {
    mainGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    mainGrad.addColorStop(0.5, 'rgba(226, 237, 251, 0.95)');
    mainGrad.addColorStop(1, 'rgba(195, 214, 238, 0.92)');
  }
  ctx.fillStyle = mainGrad;
  ctx.fill();
  ctx.restore();

  // Garis tepi es halus di puncak gundukan agar terlihat tajam di background krem
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, height - heights[0]);
  for (let i = 1; i < len - 1; i++) {
    const x0 = i * BIN_WIDTH;
    const y0 = height - heights[i];
    const x1 = (i + 1) * BIN_WIDTH;
    const y1 = height - heights[i + 1];
    ctx.quadraticCurveTo(x0, y0, (x0 + x1) * 0.5, (y0 + y1) * 0.5);
  }
  ctx.lineTo(width, height - heights[len - 1]);
  ctx.strokeStyle = isDark
    ? 'rgba(255, 255, 255, 0.65)'
    : 'rgba(148, 179, 218, 0.58)';
  ctx.lineWidth = isDark ? 1.25 : 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawFlakes(
  ctx: CanvasRenderingContext2D,
  flakes: Snowflake[],
  isDark: boolean,
) {
  for (let i = 0; i < flakes.length; i++) {
    const f = flakes[i];
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);

    if (isDark) {
      ctx.fillStyle = `rgba(255, 255, 255, ${f.opacity.toFixed(3)})`;
      if (f.depth > 0.72) {
        ctx.shadowColor = 'rgba(210, 230, 255, 0.55)';
        ctx.shadowBlur = 6;
      } else {
        ctx.shadowBlur = 0;
      }
      ctx.fill();
    } else {
      // Di mode terang, beri warna putih-kebiruan + outline tipis agar jelas di krem hangat
      const alpha = Math.min(1, f.opacity + 0.14);
      ctx.shadowBlur = 0;
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
      ctx.fill();
      if (f.radius >= 1.8) {
        ctx.strokeStyle = `rgba(148, 179, 218, ${(alpha * 0.5).toFixed(3)})`;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }
  }
  ctx.shadowBlur = 0;
}

export function SnowOverlay({ enabled, isDark }: SnowOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  const [shouldRender, setShouldRender] = useState(enabled);
  const [visible, setVisible] = useState(enabled);

  // Kelola mount/unmount dengan fade-out halus saat dimatikan
  useEffect(() => {
    if (enabled) {
      setShouldRender(true);
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    }

    setVisible(false);
    const timer = window.setTimeout(() => {
      setShouldRender(false);
    }, FADE_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [enabled]);

  useEffect(() => {
    if (!shouldRender) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let maxHeight = getMaxHeight(width);
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const setCanvasSize = () => {
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    setCanvasSize();

    let heights = createInitialMounds(
      Math.ceil(width / BIN_WIDTH) + 1,
      maxHeight,
    );
    let flakes: Snowflake[] = Array.from(
      { length: getFlakeCount(width) },
      () => createFlake(width, height, true),
    );

    // State hembusan angin acak berkala (kiri <-> kanan)
    let gustCooldown = 3 + Math.random() * 5;
    let gustDuration = 0;
    let gustElapsed = 0;
    let gustStrength = 0;
    let currentGustWind = 0;

    const handleResize = () => {
      const nextWidth = window.innerWidth;
      const nextHeight = window.innerHeight;
      const nextMaxHeight = getMaxHeight(nextWidth);
      const nextBinCount = Math.ceil(nextWidth / BIN_WIDTH) + 1;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      heights = resampleHeights(heights, nextBinCount, maxHeight, nextMaxHeight);
      const scaleX = width > 0 ? nextWidth / width : 1;
      const scaleY = height > 0 ? nextHeight / height : 1;
      for (let i = 0; i < flakes.length; i++) {
        flakes[i].x *= scaleX;
        flakes[i].y *= scaleY;
      }

      width = nextWidth;
      height = nextHeight;
      maxHeight = nextMaxHeight;

      const targetCount = getFlakeCount(width);
      while (flakes.length < targetCount) {
        flakes.push(createFlake(width, height, true));
      }
      if (flakes.length > targetCount) {
        flakes.length = targetCount;
      }

      setCanvasSize();
      if (prefersReducedMotion) {
        ctx.clearRect(0, 0, width, height);
        drawMounds(ctx, heights, width, height, maxHeight, isDarkRef.current);
        drawFlakes(ctx, flakes, isDarkRef.current);
      }
    };

    window.addEventListener('resize', handleResize);

    if (prefersReducedMotion) {
      ctx.clearRect(0, 0, width, height);
      drawMounds(ctx, heights, width, height, maxHeight, isDarkRef.current);
      drawFlakes(ctx, flakes, isDarkRef.current);
      return () => {
        window.removeEventListener('resize', handleResize);
      };
    }

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let frameCount = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;
      frameCount++;

      // Angin latar tenang + hembusan angin acak kiri/kanan pada interval tertentu
      if (gustDuration > 0) {
        gustElapsed += dt;
        if (gustElapsed >= gustDuration) {
          gustDuration = 0;
          gustStrength = 0;
          gustCooldown = 5 + Math.random() * 7;
          currentGustWind = 0;
        } else {
          // Kurva naik-turun halus (0 -> 1 -> 0) agar terasa alami dan tidak bikin pusing
          const progress = gustElapsed / gustDuration;
          currentGustWind = Math.sin(progress * Math.PI) * gustStrength;
        }
      } else {
        gustCooldown -= dt;
        if (gustCooldown <= 0) {
          const direction = Math.random() < 0.5 ? -1 : 1;
          gustStrength = direction * (28 + Math.random() * 34);
          gustDuration = 2.5 + Math.random() * 3;
          gustElapsed = 0;
        }
      }

      const ambientWind = Math.sin(elapsed * 0.35) * 10 + Math.cos(elapsed * 0.17) * 5;
      const wind = ambientWind + currentGustWind;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        const depthFactor = 0.45 + f.depth * 0.75;
        const sway = Math.sin(elapsed * f.driftFreq + f.driftPhase) * f.driftAmp;

        f.x += (wind * depthFactor + sway * 0.45) * dt;
        f.y += f.speedY * dt;

        // Bungkus horizontal supaya kepingan selalu memenuhi layar
        if (f.x < -f.radius * 2) f.x = width + f.radius * 2;
        else if (f.x > width + f.radius * 2) f.x = -f.radius * 2;

        const bin = Math.max(0, Math.min(heights.length - 1, Math.round(f.x / BIN_WIDTH)));
        const groundY = height - heights[bin];

        if (f.y + f.radius >= groundY) {
          depositSnow(heights, f.x, f.radius, maxHeight);
          flakes[i] = createFlake(width, height, false);
        }
      }

      if (frameCount % 3 === 0) {
        smoothHeights(heights, maxHeight);
      }

      drawMounds(ctx, heights, width, height, maxHeight, isDarkRef.current);
      drawFlakes(ctx, flakes, isDarkRef.current);

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, [shouldRender]);

  if (!shouldRender) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none select-none transition-opacity duration-[380ms] ease-out"
      style={{ opacity: visible ? 1 : 0 }}
    />
  );
}
