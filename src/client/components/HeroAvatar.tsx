import { useState } from 'react';
import { cn } from '@/lib/utils';
import type { HeroRecord, HeroRole } from '@shared/types';

const ROLE_ACCENT_STYLES: Record<HeroRole, string> = {
  Tank: 'from-amber-500/30 to-orange-900/50 text-amber-200 border-amber-500/40',
  Fighter: 'from-red-500/30 to-rose-900/50 text-rose-200 border-rose-500/40',
  Assassin: 'from-fuchsia-500/30 to-purple-900/50 text-fuchsia-200 border-fuchsia-500/40',
  Mage: 'from-sky-500/30 to-indigo-900/50 text-sky-200 border-sky-500/40',
  Marksman: 'from-yellow-400/30 to-amber-900/50 text-yellow-200 border-yellow-400/40',
  Support: 'from-emerald-500/30 to-teal-900/50 text-emerald-200 border-emerald-500/40',
};

function getInitials(name: string): string {
  const parts = name.replace(/[^a-zA-Z0-9\s]/g, '').trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export interface HeroAvatarProps {
  hero?: HeroRecord | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  banned?: boolean;
  className?: string;
}

export function HeroAvatar({ hero, size = 'md', banned = false, className }: HeroAvatarProps) {
  // Track the specific URL that failed so a new portraitUrl on the same mounted slot retries loading
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const sizeClass =
    size === 'sm'
      ? 'h-8 w-8 text-[11px]'
      : size === 'lg'
        ? 'h-12 w-12 text-sm'
        : size === 'xl'
          ? 'h-24 w-24 text-xl'
          : 'h-10 w-10 text-xs';

  if (!hero) {
    return (
      <div
        className={cn(
          'flex items-center justify-center rounded-md border border-dashed border-[#1E2D4A] bg-[#060B16]/60 text-[#475569]',
          sizeClass,
          className
        )}
      />
    );
  }

  const primaryRole = hero.roles[0] ?? 'Fighter';
  const roleStyle = ROLE_ACCENT_STYLES[primaryRole];
  const showImg = Boolean(hero.portraitUrl) && failedUrl !== hero.portraitUrl;

  return (
    <div
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden rounded-md border bg-gradient-to-br font-display font-bold select-none',
        roleStyle,
        sizeClass,
        banned && 'grayscale opacity-75',
        className
      )}
    >
      {showImg ? (
        <img
          src={hero.portraitUrl}
          alt={hero.name}
          onError={() => setFailedUrl(hero.portraitUrl)}
          className="h-full w-full object-cover"
          loading="lazy"
        />
      ) : (
        <span>{getInitials(hero.name)}</span>
      )}
      {banned && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35"
        >
          <span className="h-[2px] w-[130%] -rotate-45 bg-[#F43F5E]" />
        </span>
      )}
    </div>
  );
}
