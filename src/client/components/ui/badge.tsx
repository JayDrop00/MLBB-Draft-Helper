import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap border transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-[#162038] text-[#E2E8F0] border-[#1E2D4A]',
        ally: 'bg-[#0284C7]/20 text-[#7DD3FC] border-[#38BDF8]/40',
        enemy: 'bg-[#E11D48]/20 text-[#FDA4AF] border-[#F43F5E]/40',
        positive: 'bg-[#10B981]/15 text-[#6EE7B7] border-[#10B981]/40',
        warning: 'bg-[#FB923C]/15 text-[#FDBA74] border-[#FB923C]/45',
        clock: 'bg-[#F59E0B]/20 text-[#FCD34D] border-[#F59E0B]/50',
        outline: 'bg-transparent text-[#94A3B8] border-[#1E2D4A]',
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
