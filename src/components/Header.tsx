interface HeaderProps {
  isDark: boolean;
  onToggleTheme: () => void;
}

export function Header({ isDark, onToggleTheme }: HeaderProps) {
  return (
    <header className="relative text-center space-y-1.5">
      <button
        id="theme-toggle-btn"
        type="button"
        onClick={onToggleTheme}
        aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
        aria-pressed={isDark}
        title={isDark ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
        className="hover-surface absolute right-0 top-0 inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-amber-300 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 dark:focus-visible:ring-indigo-400 overflow-hidden"
      >
        <svg
          className={`theme-icon w-5 h-5 ${
            isDark ? 'theme-icon-active' : 'theme-icon-inactive'
          }`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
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
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
      </button>
      <h1 className="px-11 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
        Game Gabut CCMUK
      </h1>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Maksimal 3 bidak. Geser 1 langkah (lurus atau diagonal) ke kotak kosong bersebelahan.
      </p>
    </header>
  );
}
