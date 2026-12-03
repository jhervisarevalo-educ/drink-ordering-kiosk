// src/app/App.tsx
import { useState } from 'react';
import { HashRouter } from 'react-router-dom';
import { Notice } from '../shared/ui/Notice';
import { AppRoutes } from './routes';
import { ServicesContext } from './serviceContext';
import type { AppServices } from './services';
import { StorageErrorBoundary } from './StorageErrorBoundary';

export interface AppProps {
  services: AppServices;
  persistenceOk: boolean;
  onFatalRetry: () => void;
}

export function App({ services, persistenceOk, onFatalRetry }: AppProps) {
  const [dismissedWarning, setDismissedWarning] = useState(false);

  return (
    <StorageErrorBoundary onRetry={onFatalRetry}>
      <ServicesContext.Provider value={services}>
        {!persistenceOk && !dismissedWarning && (
          <div className="bg-kiosk-bg px-4 pt-3">
            <Notice
              tone="warning"
              message="Browser storage persistence check failed. Orders may not survive refresh (avoid Incognito/Guest mode)."
              onDismiss={() => setDismissedWarning(true)}
            />
          </div>
        )}
        <HashRouter>
          <AppRoutes />
        </HashRouter>
      </ServicesContext.Provider>
    </StorageErrorBoundary>
  );
}

export default App;
