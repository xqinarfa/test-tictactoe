interface HeaderProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenLeaderboard: () => void;
}

export function Header({
  isDark,
  onToggleTheme,
  onOpenLeaderboard,
}: HeaderProps) {
  return (
    <header className="w-full flex items-center justify-between gap-3">
      <button
        id="leaderboard-open-btn"
        type="button"
        onClick={onOpenLeaderboard}
        aria-label="Buka progres dan leaderboard"
        title="Progres & Leaderboard"
        className="desk-card btn-ghost-hover inline-flex items-center gap-2 h-11 px-3.5 rounded-2xl shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber)]"
        style={{ color: 'var(--amber)' }}
      >
        <svg
          className="w-5 h-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
          <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
          <path d="M4 22h16" />
          <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
          <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
          <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
        </svg>
        <span
          className="hidden sm:inline text-xs font-bold tracking-tight"
          style={{ color: 'var(--ink)' }}
        >
          Peringkat
        </span>
      </button>

      <div className="min-w-0 text-center">
        <h1
          className="text-base sm:text-2xl lg:text-[26px] font-extrabold tracking-[-0.03em] leading-tight truncate"
          style={{ color: 'var(--ink)' }}
        >
          Game Gabut SiSieM Jekate
        </h1>
      </div>

      <button
        id="theme-toggle-btn"
        type="button"
        onClick={onToggleTheme}
        aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
        aria-pressed={isDark}
        title={isDark ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
        className="desk-card btn-ghost-hover relative inline-flex items-center justify-center w-11 h-11 rounded-2xl shrink-0 overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--x)]"
        style={{ color: isDark ? 'var(--amber)' : 'var(--ink-muted)' }}
      >
        <svg
          className={`theme-icon w-5 h-5 ${
            isDark ? 'theme-icon-active' : 'theme-icon-inactive'
          }`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2" />
          <path d="M12 20v2" />
          <path d="m4.93 4.93 1.41 1.41" />
          <path d="m17.66 17.66 1.41 1.41" />
          <path d="M2 12h2" />
          <path d="M20 12h2" />
          <path d="m6.34 17.66-1.41 1.41" />
          <path d="m19.07 4.93-1.41 1.41" />
        </svg>
        <svg
          className={`theme-icon w-5 h-5 ${
            !isDark ? 'theme-icon-active' : 'theme-icon-inactive'
          }`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
      </button>
    </header>
  );
}
