// src/shared/ui/FatalErrorScreen.tsx
import type { StorageError } from '../../db/errors';
import { Button } from './Button';

export interface FatalErrorScreenProps {
  error: StorageError;
  onRetry: () => void;
  retrying?: boolean;
}

export function FatalErrorScreen({
  error,
  onRetry,
  retrying = false,
}: FatalErrorScreenProps) {
  return (
    <main className="min-h-screen flex items-center justify-center bg-kiosk-bg px-6 py-12 text-kiosk-text">
      <section
        role="alert"
        className="w-full max-w-lg rounded-2xl border border-status-alert/30 bg-kiosk-surface p-8 shadow-sm space-y-5"
      >
        <div className="space-y-2">
          <span className="inline-block rounded-full bg-status-alert-soft px-3 py-1 text-xs font-semibold uppercase tracking-wide text-status-alert">
            Storage Error ({error.kind})
          </span>
          <h1 className="text-2xl font-bold">Unable to Start Kiosk Storage</h1>
          <p className="text-sm text-kiosk-text">{error.message}</p>
        </div>

        <ul className="list-disc pl-5 space-y-1.5 text-xs text-kiosk-muted">
          <li>Open the kiosk in a normal browser profile (not Incognito or Guest mode).</li>
          <li>Keep the kiosk open in a single browser tab on localhost.</li>
          <li>If browser storage is full, clear site data for this origin and try again.</li>
        </ul>

        <div className="pt-2">
          <Button
            variant="primary"
            size="md"
            onClick={onRetry}
            disabled={retrying}
          >
            {retrying ? 'Retrying…' : 'Retry'}
          </Button>
        </div>
      </section>
    </main>
  );
}
