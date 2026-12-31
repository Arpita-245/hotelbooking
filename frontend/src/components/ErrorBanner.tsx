import { AlertCircle, RotateCcw } from 'lucide-react';

interface ErrorBannerProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorBanner({
  title = 'Unable to complete request',
  message,
  onRetry,
  retryLabel = 'Try again',
  className = '',
}: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className={`border border-cancelled-ink/25 bg-cancelled-bg px-5 py-4 text-cancelled-ink ${className}`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-cancelled-ink" strokeWidth={1.6} />
          <div>
            <p className="text-sm font-semibold">{title}</p>
            <p className="mt-0.5 text-sm leading-relaxed text-bark">{message}</p>
          </div>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex shrink-0 items-center gap-1.5 self-start border border-cancelled-ink/30 bg-chalk px-3.5 py-2 text-[11px] font-medium uppercase tracking-[0.14em] text-cancelled-ink transition-colors hover:bg-cancelled-ink hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {retryLabel}
          </button>
        )}
      </div>
    </div>
  );
}
