import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] focus-visible:ring-offset-1 focus-visible:ring-offset-[#060B16] disabled:pointer-events-none disabled:opacity-40',
  {
    variants: {
      variant: {
        default: 'bg-[#0284C7] text-white hover:bg-[#0369A1] border border-[#38BDF8]/40',
        ally: 'bg-[#38BDF8]/15 text-[#7DD3FC] border border-[#38BDF8]/50 hover:bg-[#38BDF8]/25',
        enemy: 'bg-[#F43F5E]/15 text-[#FDA4AF] border border-[#F43F5E]/50 hover:bg-[#F43F5E]/25',
        amber: 'bg-[#F59E0B] text-[#060B16] font-semibold hover:bg-[#FBBF24]',
        destructive: 'bg-[#E11D48] text-white hover:bg-[#BE123C]',
        outline: 'border border-[#1E2D4A] bg-[#0E1628] text-[#E2E8F0] hover:bg-[#162038] hover:border-[#334155]',
        secondary: 'bg-[#162038] text-[#E2E8F0] hover:bg-[#1E2D4A] border border-[#1E2D4A]',
        ghost: 'text-[#94A3B8] hover:bg-[#162038] hover:text-[#F8FAFC]',
      },
      size: {
        default: 'h-8 px-3 py-1.5',
        xs: 'h-6 px-2 text-[11px] rounded',
        sm: 'h-7 px-2.5 text-xs',
        lg: 'h-9 px-4 text-sm',
        icon: 'h-8 w-8',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        type={props.type ?? (asChild ? undefined : 'button')}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
