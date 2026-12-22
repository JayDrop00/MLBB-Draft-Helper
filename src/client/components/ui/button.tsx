import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ally focus-visible:ring-offset-1 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-40',
  {
    variants: {
      variant: {
        default: 'bg-ally-strong text-white hover:bg-[#0369A1] border border-ally/40',
        ally: 'bg-ally/15 text-ally border border-ally/45 hover:bg-ally/25 hover:text-ink-primary',
        enemy: 'bg-enemy/15 text-enemy border border-enemy/45 hover:bg-enemy/25 hover:text-ink-primary',
        amber: 'bg-clock text-canvas font-semibold hover:bg-[#FBBF24]',
        destructive: 'bg-enemy-strong text-white hover:bg-[#BE123C]',
        outline: 'border border-tactical-border bg-panel text-ink-primary hover:bg-elevated hover:border-ally/50',
        secondary: 'bg-elevated text-ink-primary hover:bg-elevated/80 border border-tactical-border',
        ghost: 'text-ink-secondary hover:bg-elevated hover:text-ink-primary',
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
