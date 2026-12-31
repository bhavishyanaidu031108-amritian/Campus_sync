import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from './Button';

export function ErrorBanner({ title = 'Unable to load live data', error, onRetry, retrying = false }) {
  if (!error) return null;
  const message =
    typeof error === 'string'
      ? error
      : error?.message || 'An unexpected error occurred while contacting the backend API.';

  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
        <div className="min-w-0">
          <p className="text-xs font-semibold text-rose-900">{title}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-rose-800">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button
          variant="secondary"
          size="sm"
          onClick={onRetry}
          loading={retrying}
          className="self-start border-rose-200 text-rose-800 hover:bg-rose-100 sm:self-center"
        >
          {!retrying && <RefreshCw className="h-3.5 w-3.5" />}
          Retry
        </Button>
      )}
    </div>
  );
}
