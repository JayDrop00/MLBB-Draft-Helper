import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap border transition-colors duration-150',
  {
    variants: {
      variant: {
        default: 'bg-elevated text-ink-primary border-tactical-border',
        ally: 'bg-ally/15 text-ally border-ally/40',
        enemy: 'bg-enemy/15 text-enemy border-enemy/40',
        positive: 'bg-positive/15 text-positive border-positive/40',
        warning: 'bg-warning/15 text-[#FDBA74] border-warning/45',
        clock: 'bg-clock/20 text-[#FCD34D] border-clock/50',
        outline: 'bg-transparent text-ink-secondary border-tactical-border',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
