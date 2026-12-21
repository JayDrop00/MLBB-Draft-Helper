import { cn } from '@/lib/utils';
import type { Lane } from '@shared/types';

/**
 * Official in-game lane logos (Moonton assets, 50x50 WebP with alpha).
 * Served from public/assets/roles/, so the path derives straight from the Lane union.
 */
export const LANE_ASSETS: Record<Lane, string> = {
  EXP: '/assets/roles/exp.webp',
  Jungle: '/assets/roles/jungle.webp',
  Mid: '/assets/roles/mid.webp',
  Gold: '/assets/roles/gold.webp',
  Roam: '/assets/roles/roam.webp',
};

export const LANE_LABELS: Record<Lane, string> = {
  EXP: 'EXP Lane',
  Jungle: 'Jungle',
  Mid: 'Mid Lane',
  Gold: 'Gold Lane',
  Roam: 'Roam',
};

interface LaneIconProps {
  lane: Lane;
  /** Rendered size in px. Defaults to 14. */
  size?: number;
  /** Off state dims + desaturates the logo so active filters still read clearly. */
  active?: boolean;
  className?: string;
}

/**
 * A single lane logo. The image is decorative (`alt=""`), so the accessible name
 * comes from the optional `sr-only` label and the `title` tooltip.
 */
export function LaneIcon({ lane, size = 14, active, className }: LaneIconProps) {
  const label = LANE_LABELS[lane];
  return (
    <>
      <img
        src={LANE_ASSETS[lane]}
        alt=""
        title={label}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        aria-hidden="true"
        className={cn(
          'shrink-0 object-contain select-none',
          active !== undefined && (active ? 'opacity-100 grayscale-0' : 'opacity-45 grayscale')
        )}
        style={{ width: size, height: size }}
      />
      <span className="sr-only">{label}</span>
    </>
  );
}

interface LaneIconRowProps {
  lanes: readonly Lane[];
  /** Rendered size in px. Defaults to 12. */
  size?: number;
  className?: string;
  /** Prefix shown before the logos, e.g. "Lanes:". */
  label?: string;
}

/** Replaces joined lane text (`EXP/Roam`) with a compact row of lane logos. */
export function LaneIconRow({ lanes, size = 12, className, label }: LaneIconRowProps) {
  if (lanes.length === 0) return null;
  return (
    <span
      className={cn('inline-flex items-center gap-1 align-middle', className)}
      title={lanes.map((l) => LANE_LABELS[l]).join(', ')}
    >
      {label && <span>{label}</span>}
      {lanes.map((lane) => (
        <LaneIcon key={lane} lane={lane} size={size} />
      ))}
    </span>
  );
}
