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
      className={`rounded-sm border border-rose-200 bg-rose-50/90 px-5 py-4 text-rose-950 ${className}`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-cancelled-ink" strokeWidth={1.75} />
          <div>
            <p className="text-sm font-semibold text-cancelled-ink">{title}</p>
            <p className="mt-0.5 text-sm leading-relaxed text-rose-900/90">{message}</p>
          </div>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-sm border border-rose-300 bg-white px-3.5 py-2 text-xs font-medium uppercase tracking-[0.12em] text-cancelled-ink transition-colors hover:bg-rose-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {retryLabel}
          </button>
        )}
      </div>
    </div>
  );
}
