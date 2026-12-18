import gsap from 'gsap';
import type { GameMode, Player } from '../types/game';

let prefersReducedMotion = false;
let winFxTriggered = false;

gsap.defaults({ ease: 'power2.out', overwrite: 'auto' });
const mm = gsap.matchMedia();
mm.add('(prefers-reduced-motion: reduce)', () => {
  prefersReducedMotion = true;
  return () => {
    prefersReducedMotion = false;
  };
});

function animDuration(seconds: number): number {
  return prefersReducedMotion ? 0 : seconds;
}

export function resetWinFx(): void {
  winFxTriggered = false;
  const overlay = document.getElementById('fx-overlay');
  const banner = document.getElementById('fx-banner');
  if (overlay) overlay.innerHTML = '';
  if (banner) banner.classList.add('hidden');
}

function showFxBanner(text: string, isWin: boolean): void {
  const banner = document.getElementById('fx-banner');
  if (!banner) return;
  banner.textContent = text;
  banner.className = isWin
    ? 'fixed top-5 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-5 py-2.5 rounded-2xl shadow-lg font-extrabold text-sm sm:text-base tracking-tight text-center whitespace-nowrap bg-emerald-600 text-white'
    : 'fixed top-5 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-5 py-2.5 rounded-2xl shadow-lg font-extrabold text-sm sm:text-base tracking-tight text-center whitespace-nowrap bg-amber-900 text-amber-100';

  gsap.fromTo(
    banner,
    { y: -24, scale: 0.8, autoAlpha: 0 },
    {
      y: 0,
      scale: 1,
      autoAlpha: 1,
      duration: animDuration(0.35),
      ease: 'back.out(1.7)',
      clearProps: 'transform',
    },
  );
  gsap.to(banner, {
    autoAlpha: 0,
    y: -12,
    delay: 2.6,
    duration: animDuration(0.35),
    onComplete: () => banner.classList.add('hidden'),
  });
}

function launchConfetti(bannerText: string): void {
  showFxBanner(bannerText, true);
  if (prefersReducedMotion) return;
  const overlay = document.getElementById('fx-overlay');
  if (!overlay) return;

  const colors = ['#6366f1', '#f43f5e', '#10b981', '#f59e0b', '#0ea5e9', '#a855f7'];
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  for (let i = 0; i < 55; i++) {
    const piece = document.createElement('span');
    const size = 7 + Math.random() * 7;
    piece.style.position = 'absolute';
    piece.style.width = `${size}px`;
    piece.style.height = `${size * (Math.random() > 0.5 ? 0.6 : 1.3)}px`;
    piece.style.backgroundColor = colors[i % colors.length];
    piece.style.borderRadius = Math.random() > 0.4 ? '2px' : '9999px';
    piece.style.left = `${vw * 0.1 + Math.random() * (vw * 0.8)}px`;
    piece.style.top = '-20px';
    overlay.appendChild(piece);

    gsap.to(piece, {
      x: (Math.random() - 0.5) * 220,
      y: vh + 60,
      rotation: (Math.random() - 0.5) * 720,
      rotationX: Math.random() * 360,
      autoAlpha: 0.9,
      duration: 1.5 + Math.random() * 1.4,
      delay: Math.random() * 0.45,
      ease: 'power1.in',
      onComplete: () => piece.remove(),
    });
  }
}

function launchPoopShower(bannerText: string | null, targetCardId?: string): void {
  if (bannerText) showFxBanner(bannerText, false);
  if (prefersReducedMotion) return;
  const overlay = document.getElementById('fx-overlay');
  if (!overlay) return;

  let minX = 20;
  let maxX = window.innerWidth - 40;
  let startY = -40;
  let endY = window.innerHeight + 60;
  let count = 42;

  if (targetCardId) {
    const cardEl = document.getElementById(targetCardId);
    if (cardEl) {
      const rect = cardEl.getBoundingClientRect();
      minX = Math.max(8, rect.left - 10);
      maxX = Math.min(window.innerWidth - 36, rect.right - 16);
      startY = Math.max(-40, rect.top - 90);
      endY = rect.bottom + 40;
      count = 22;

      gsap.fromTo(
        cardEl,
        { rotation: -2.5 },
        {
          rotation: 2.5,
          duration: 0.08,
          repeat: 7,
          yoyo: true,
          ease: 'power1.inOut',
          clearProps: 'rotation',
        },
      );
    }
  }

  for (let i = 0; i < count; i++) {
    const poop = document.createElement('span');
    poop.textContent = '💩';
    poop.style.position = 'absolute';
    poop.style.fontSize = `${22 + Math.random() * 18}px`;
    poop.style.left = `${minX + Math.random() * Math.max(20, maxX - minX)}px`;
    poop.style.top = `${startY}px`;
    poop.style.lineHeight = '1';
    overlay.appendChild(poop);

    gsap.to(poop, {
      x: (Math.random() - 0.5) * 60,
      y: endY - startY,
      rotation: (Math.random() - 0.5) * 160,
      duration: 1.15 + Math.random() * 0.95,
      delay: Math.random() * 0.55,
      ease: 'power1.in',
      onComplete: () => poop.remove(),
    });
  }
}

export function triggerEndgameFx(
  winner: Player,
  gameMode: GameMode,
  lanRole: Player | null,
): void {
  if (winFxTriggered) return;
  winFxTriggered = true;

  if (gameMode === 'ai') {
    if (winner === 'X') {
      launchConfetti('🎉 Selamat! Kamu Menang!');
    } else {
      launchPoopShower('💩 Yah Kalah! Disiram Poop!');
    }
  } else if (gameMode === 'lan') {
    if (winner === lanRole) {
      launchConfetti('🎉 Selamat! Kamu Menang!');
    } else {
      launchPoopShower('💩 Kalah Duel! Disiram Poop!');
    }
  } else {
    const loserCardId = winner === 'X' ? 'card-o' : 'card-x';
    launchConfetti(`🎉 Selamat Pemain ${winner} Menang!`);
    launchPoopShower(null, loserCardId);
  }
}
