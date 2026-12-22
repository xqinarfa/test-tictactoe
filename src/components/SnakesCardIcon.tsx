import type { SnakesCardId } from '../types/game';

interface IconProps {
  size?: number;
  className?: string;
}

const common = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export function SnakesCardIcon({
  id,
  size = 18,
  className,
}: { id: SnakesCardId } & IconProps) {
  switch (id) {
    case 'double_dice':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          className={className}
          aria-hidden="true"
          {...common}
        >
          <rect x="3" y="7" width="11" height="11" rx="2.5" />
          <path d="M10 4h8a2.5 2.5 0 0 1 2.5 2.5v8" opacity="0.65" />
          <circle cx="6.5" cy="10.5" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="10.5" cy="14.5" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'snake_shield':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          className={className}
          aria-hidden="true"
          {...common}
        >
          <path d="M12 3 5 6v5.5c0 4.6 3 8.1 7 9.5 4-1.4 7-4.9 7-9.5V6l-7-3Z" />
          <path d="M9 12.2 11 14.2 15.2 10" />
        </svg>
      );
    case 'high_roll':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          className={className}
          aria-hidden="true"
          {...common}
        >
          <rect x="4" y="4" width="16" height="16" rx="3.5" />
          <circle cx="9" cy="9" r="1.2" fill="currentColor" stroke="none" />
          <circle cx="15" cy="9" r="1.2" fill="currentColor" stroke="none" />
          <circle cx="9" cy="15" r="1.2" fill="currentColor" stroke="none" />
          <circle cx="15" cy="15" r="1.2" fill="currentColor" stroke="none" />
          <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'reverse_roll':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          className={className}
          aria-hidden="true"
          {...common}
        >
          <path d="M11 6 5 12l6 6" />
          <path d="M19 6 13 12l6 6" />
        </svg>
      );
    case 'swap_position':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          className={className}
          aria-hidden="true"
          {...common}
        >
          <path d="M7 8h12" />
          <path d="m16 5 3 3-3 3" />
          <path d="M17 16H5" />
          <path d="m8 13-3 3 3 3" />
        </svg>
      );
    case 'freeze_turn':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          className={className}
          aria-hidden="true"
          {...common}
        >
          <path d="M12 3v18" />
          <path d="M4.2 7.5 19.8 16.5" />
          <path d="M19.8 7.5 4.2 16.5" />
          <path d="m9.5 5 2.5 2.5L14.5 5" />
          <path d="m9.5 19 2.5-2.5 2.5 2.5" />
        </svg>
      );
    case 'board_quake':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          className={className}
          aria-hidden="true"
          {...common}
        >
          <path d="M2 12h4l2.5-6 3 12 2.8-9 2.2 5 1.5-2H22" />
        </svg>
      );
    case 'swap_snakes_ladders':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          className={className}
          aria-hidden="true"
          {...common}
        >
          <path d="M17 4a7 7 0 0 1 1.5 10.5" />
          <path d="m17.5 10.5-1 4 4 .5" />
          <path d="M7 20a7 7 0 0 1-1.5-10.5" />
          <path d="m6.5 13.5 1-4-4-.5" />
        </svg>
      );
    case 'wind_storm':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          className={className}
          aria-hidden="true"
          {...common}
        >
          <path d="M20 8H7.5a2.5 2.5 0 1 1 2.2-3.7" />
          <path d="M21 12H5.5a2.5 2.5 0 1 0 2.2 3.7" />
          <path d="M18 16h-6.5" />
        </svg>
      );
  }
}

export function StatusMiniIcon({
  kind,
  size = 12,
  className,
}: {
  kind: 'shield' | 'reverse' | 'freeze' | 'card' | 'double' | 'high' | 'swap';
} & IconProps) {
  switch (kind) {
    case 'shield':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true" {...common} strokeWidth={2.2}>
          <path d="M12 3 5 6v5.5c0 4.6 3 8.1 7 9.5 4-1.4 7-4.9 7-9.5V6l-7-3Z" />
        </svg>
      );
    case 'reverse':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true" {...common} strokeWidth={2.3}>
          <path d="M11 6 5 12l6 6" />
          <path d="M19 6 13 12l6 6" />
        </svg>
      );
    case 'freeze':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true" {...common} strokeWidth={2.1}>
          <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" />
        </svg>
      );
    case 'card':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true" {...common} strokeWidth={2.1}>
          <rect x="6" y="3" width="12" height="18" rx="2.5" />
          <path d="M9.5 8.5h5" />
        </svg>
      );
    case 'double':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true" {...common} strokeWidth={2.3}>
          <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
        </svg>
      );
    case 'high':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true" {...common} strokeWidth={2.2}>
          <path d="M12 5v14M6 11l6-6 6 6" />
        </svg>
      );
    case 'swap':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true" {...common} strokeWidth={2.2}>
          <path d="M17 4a7 7 0 0 1 1.5 10.5M7 20a7 7 0 0 1-1.5-10.5" />
        </svg>
      );
  }
}
