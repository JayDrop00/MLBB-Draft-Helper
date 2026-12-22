import * as React from 'react';
import { cn } from '@/lib/utils';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type = 'text', ...props }, ref) => (
    <input
      type={type}
      ref={ref}
      className={cn(
        'flex h-8 w-full rounded-md border border-tactical-border bg-canvas px-2.5 py-1 text-xs text-ink-primary placeholder:text-ink-secondary/65 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ally disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  )
);
Input.displayName = 'Input';
