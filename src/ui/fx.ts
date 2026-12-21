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

export function animDuration(seconds: number): number {
  return prefersReducedMotion ? 0 : seconds;
}

export function isReducedMotion(): boolean {
  return prefersReducedMotion;
}

export function animateBoardIntro(boardEl: HTMLElement): void {
  const cells = boardEl.children;
  if (cells.length === 0) return;
  gsap.from(cells, {
    scale: 0.92,
    autoAlpha: 0,
    duration: animDuration(0.26),
    stagger: { amount: 0.12, from: 'center' },
    ease: 'power3.out',
    clearProps: 'transform,opacity,visibility',
  });
}

export function animateToast(toastEl: HTMLElement): void {
  gsap.fromTo(
    toastEl,
    { y: -6, scale: 0.97, autoAlpha: 0 },
    {
      y: 0,
      scale: 1,
      autoAlpha: 1,
      duration: animDuration(0.2),
      ease: 'power3.out',
      clearProps: 'transform',
    },
  );
}

export function animateCellShake(cellEl: Element): void {
  gsap.fromTo(
    cellEl,
    { x: -6 },
    {
      x: 6,
      duration: animDuration(0.055),
      repeat: 5,
      yoyo: true,
      ease: 'power1.inOut',
      clearProps: 'x',
    },
  );
}

export function animateBoardUpdates(params: {
  boardEl: HTMLElement;
  animatedMark: HTMLElement | null;
  animType: 'place' | 'slide' | null;
  slideFrom: number | null;
  slideTo: number | null;
  validDots: HTMLElement[];
  winCells: HTMLElement[];
}): void {
  const {
    boardEl,
    animatedMark,
    animType,
    slideFrom,
    slideTo,
    validDots,
    winCells,
  } = params;

  if (
    animatedMark &&
    animType === 'slide' &&
    slideFrom !== null &&
    slideTo !== null
  ) {
    const cells = boardEl.children;
    const fromRect = cells[slideFrom]?.getBoundingClientRect();
    const toRect = cells[slideTo]?.getBoundingClientRect();
    if (fromRect && toRect) {
      const dx = fromRect.left - toRect.left;
      const dy = fromRect.top - toRect.top;
      gsap.killTweensOf(animatedMark);
      gsap.fromTo(
        animatedMark,
        { x: dx, y: dy, scale: 1.06 },
        {
          x: 0,
          y: 0,
          scale: 1,
          duration: animDuration(0.22),
          ease: 'power3.out',
          clearProps: 'transform',
        },
      );
    }
  } else if (animatedMark && animType === 'place') {
    gsap.fromTo(
      animatedMark,
      { scale: 0.86, autoAlpha: 0 },
      {
        scale: 1,
        autoAlpha: 1,
        duration: animDuration(0.19),
        ease: 'power3.out',
        clearProps: 'transform,opacity,visibility',
      },
    );
  }

  if (validDots.length > 0 && !isReducedMotion()) {
    gsap.killTweensOf(validDots);
    gsap.fromTo(
      validDots,
      { scale: 0.88, autoAlpha: 0 },
      {
        scale: 1,
        autoAlpha: 1,
        duration: 0.16,
        stagger: 0.03,
        ease: 'power3.out',
      },
    );
    gsap.to(validDots, {
      scale: 1.08,
      delay: 0.18,
      duration: 0.72,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
    });
  }

  if (winCells.length > 0) {
    gsap.killTweensOf(winCells);
    gsap.fromTo(
      winCells,
      { scale: 0.97 },
      {
        scale: 1.035,
        duration: animDuration(0.24),
        stagger: 0.05,
        repeat: 3,
        yoyo: true,
        ease: 'power2.inOut',
        clearProps: 'transform',
      },
    );
  }
}

export function resetWinFx(): void {
  winFxTriggered = false;
  const overlay = document.getElementById('fx-overlay');
  const banner = document.getElementById('fx-banner');
  if (overlay) {
    gsap.killTweensOf(overlay.children);
    overlay.innerHTML = '';
  }
  if (banner) {
    gsap.killTweensOf(banner);
    banner.classList.add('hidden');
  }
}

function showFxBanner(text: string, isWin: boolean): void {
  const banner = document.getElementById('fx-banner');
  if (!banner) return;
  gsap.killTweensOf(banner);
  banner.textContent = text;
  banner.className = isWin
    ? 'fixed top-5 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-5 py-2.5 rounded-2xl shadow-lg font-extrabold text-sm sm:text-base tracking-tight text-center whitespace-nowrap bg-[#0a6e4c] text-white'
    : 'fixed top-5 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-5 py-2.5 rounded-2xl shadow-lg font-extrabold text-sm sm:text-base tracking-tight text-center whitespace-nowrap bg-[#2a1f16] text-[#fcd988]';

  gsap.fromTo(
    banner,
    { y: -14, scale: 0.94, autoAlpha: 0 },
    {
      y: 0,
      scale: 1,
      autoAlpha: 1,
      duration: animDuration(0.22),
      ease: 'power3.out',
      clearProps: 'transform',
    },
  );
  gsap.to(banner, {
    autoAlpha: 0,
    y: -10,
    delay: 2.5,
    duration: animDuration(0.2),
    ease: 'power2.out',
    onComplete: () => banner.classList.add('hidden'),
  });
}

function launchConfetti(bannerText: string): void {
  showFxBanner(bannerText, true);
  if (prefersReducedMotion) return;
  const overlay = document.getElementById('fx-overlay');
  if (!overlay) return;

  const colors = ['#2355e0', '#d93e2b', '#0f855e', '#e39d14', '#6695ff', '#ff715c'];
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
  onlineRole: Player | null,
  winnerName?: string,
): void {
  if (winFxTriggered) return;
  winFxTriggered = true;

  if (gameMode === 'ai') {
    if (winner === 'X') {
      launchConfetti('🎉 Selamat! Kamu Menang!');
    } else {
      launchPoopShower('💩 Yah Kalah! Disiram Poop!');
    }
  } else if (gameMode === 'online') {
    const name = winnerName?.trim();
    if (winner === onlineRole) {
      launchConfetti(name ? `🎉 ${name} Menang!` : '🎉 Selamat! Kamu Menang!');
    } else {
      launchPoopShower(
        name
          ? `💩 Kalah dari ${name}! Disiram Poop!`
          : '💩 Kalah Duel! Disiram Poop!',
      );
    }
  } else {
    const loserCardId = winner === 'X' ? 'card-o' : 'card-x';
    launchConfetti(`🎉 Selamat Pemain ${winner} Menang!`);
    launchPoopShower(null, loserCardId);
  }
}

export function triggerAbcEndgameFx(
  didWin: boolean,
  winnerName: string | null,
): void {
  if (winFxTriggered) return;
  winFxTriggered = true;

  if (didWin) {
    launchConfetti(
      winnerName
        ? `🎉 ${winnerName} bertahan sampai akhir!`
        : '🎉 Kamu bertahan sampai akhir!',
    );
  } else {
    launchPoopShower(
      winnerName
        ? `💩 Kalah! ${winnerName} pemenangnya!`
        : '💩 Semua gugur! Disiram Poop!',
    );
  }
}

export function triggerSnakesEndgameFx(params: {
  winnerName: string;
  isLocalMode: boolean;
  didViewerWin: boolean;
  loserCardId?: string;
  endReason?: 'finish' | 'timeout';
}): void {
  if (winFxTriggered) return;
  winFxTriggered = true;

  const isTimeout = params.endReason === 'timeout';
  const winMsg = isTimeout
    ? `Waktu habis! ${params.winnerName} Juara 1!`
    : `${params.winnerName} Juara 1!`;
  const loseMsg = isTimeout
    ? `Waktu habis! ${params.winnerName} memimpin!`
    : `Kalah! ${params.winnerName} duluan ke 100!`;

  if (params.isLocalMode) {
    launchConfetti(`🎉 ${winMsg}`);
    launchPoopShower(null, params.loserCardId);
  } else if (params.didViewerWin) {
    launchConfetti(`🎉 ${winMsg}`);
  } else {
    launchPoopShower(`💩 ${loseMsg}`);
  }
}
