import { AlertTriangle, CheckCircle2, Sparkles, X } from '@/components/icons';
import { cn } from '@/lib/utils';

export type ToastVariant = 'success' | 'info' | 'error';

export interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
}

export interface ToastViewportProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastViewport({ toasts, onDismiss }: ToastViewportProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => {
        const isError = toast.variant === 'error';
        const isSuccess = toast.variant === 'success';

        return (
          <div
            key={toast.id}
            role={isError ? 'alert' : 'status'}
            className={cn(
              'pointer-events-auto flex items-center gap-2.5 rounded-lg border bg-panel px-3 py-2 text-xs text-ink-primary shadow-xl transition-all duration-150',
              isError
                ? 'border-enemy/60 bg-panel'
                : isSuccess
                  ? 'border-positive/60 bg-panel'
                  : 'border-ally/60 bg-panel'
            )}
          >
            {isError ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-enemy" aria-hidden="true" />
            ) : isSuccess ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-positive" aria-hidden="true" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-ally" aria-hidden="true" />
            )}

            <span className="min-w-0 flex-1 leading-snug">{toast.message}</span>

            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="shrink-0 cursor-pointer rounded p-0.5 text-ink-secondary transition-colors hover:bg-elevated hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ally"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
