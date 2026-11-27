import { AlertCircle, PackageOpen } from 'lucide-react';
import { ApiError, errorMessage } from '../api/errors';
import { Button } from './Button';

export function ErrorPanel({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <section className="error-panel" role="alert">
      <AlertCircle size={20} aria-hidden="true" />
      <div className="min-w-0 space-y-2">
        <p className="font-medium">{errorMessage(error)}</p>
        {error instanceof ApiError && Object.keys(error.fields).length > 0 && (
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {Object.entries(error.fields).map(([field, messages]) => (
              <li key={field}>{messages.join(' ')}</li>
            ))}
          </ul>
        )}
        {onRetry && (
          <Button variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    </section>
  );
}

export function EmptyState({
  title = 'No matching products',
  description = 'Try removing a filter.',
  action,
}: {
  title?: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty-state">
      <PackageOpen size={32} strokeWidth={1.25} aria-hidden="true" />
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="text-muted">{description}</p>
      {action}
    </div>
  );
}

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="space-y-4 py-8" role="status">
      <span className="sr-only">{label}</span>
      {[1, 2, 3].map((n) => (
        <div key={n} className="h-16 rounded-card bg-line/60 motion-safe:animate-pulse" />
      ))}
    </div>
  );
}
