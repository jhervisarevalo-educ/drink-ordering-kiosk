// src/app/BootstrapGate.tsx
import { useEffect, useState } from 'react';
import { closeDatabase } from '../db/sqlite';
import { FatalErrorScreen } from '../shared/ui/FatalErrorScreen';
import { App } from './App';
import { bootstrap, type BootstrapResult } from './bootstrap';

export function BootstrapGate() {
  const [result, setResult] = useState<BootstrapResult | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    bootstrap().then((res) => {
      if (active) {
        setResult(res);
      }
    });

    return () => {
      active = false;
    };
  }, [attempt]);

  const handleRetry = () => {
    try {
      closeDatabase();
    } catch {
      // Ignore close errors while recovering from a failed startup.
    }
    setResult(null);
    setAttempt((n) => n + 1);
  };

  if (result === null) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-kiosk-bg text-kiosk-muted">
        <p className="text-sm font-medium">Starting kiosk database…</p>
      </main>
    );
  }

  if (!result.ok) {
    return <FatalErrorScreen error={result.error} onRetry={handleRetry} />;
  }

  return (
    <App
      services={result.services}
      persistenceOk={result.persistenceOk}
      onFatalRetry={handleRetry}
    />
  );
}
