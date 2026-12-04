// src/app/MockUpPage.tsx
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CustomerPage } from '../features/customer/CustomerPage';
import { KitchenPage } from '../features/kitchen/KitchenPage';
import { LoginPage } from '../features/kitchen/LoginPage';
import { ServicesContext } from './serviceContext';
import { createMockServices } from './services';

type MockView = 'customer' | 'kitchen' | 'login';

/**
 * Isolated in-memory mockup sandbox mounted at `/#/mockUp` (I1).
 * Keeps pre-seeded fixture previews accessible without touching real SQLite
 * or leaving `VITE_USE_MOCKS` wired into live production startup.
 */
export function MockUpPage() {
  const [view, setView] = useState<MockView>('customer');
  const [resetKey, setResetKey] = useState(0);
  const [services, setServices] = useState(() =>
    createMockServices({ startLoggedIn: true }),
  );

  const handleResetFixtures = () => {
    setServices(createMockServices({ startLoggedIn: true }));
    setResetKey((k) => k + 1);
  };

  return (
    <ServicesContext.Provider value={services}>
      {/* Floating mockup switcher pill — stays clear of both Customer & Kitchen viewport frames */}
      <aside
        aria-label="Mockup preview controls"
        className="fixed bottom-3 left-1/2 z-50 flex -translate-x-1/2 flex-wrap items-center gap-1.5 rounded-full border border-amber-400/50 bg-neutral-900/95 px-3 py-1.5 text-xs text-white shadow-lg backdrop-blur-xs"
      >
        <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-neutral-950">
          MockUp
        </span>

        <div className="flex items-center gap-1" role="group" aria-label="Mockup screens">
          {(
            [
              ['customer', 'Customer'],
              ['kitchen', 'Kitchen'],
              ['login', 'Login'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              aria-pressed={view === id}
              className={[
                'cursor-pointer rounded-full px-2.5 py-0.5 font-semibold transition',
                view === id
                  ? 'bg-white text-neutral-950'
                  : 'text-neutral-300 hover:bg-white/10 hover:text-white',
              ].join(' ')}
            >
              {label}
            </button>
          ))}
        </div>

        <span aria-hidden="true" className="text-neutral-600">
          |
        </span>

        <button
          type="button"
          onClick={handleResetFixtures}
          className="cursor-pointer rounded-full px-2 py-0.5 font-medium text-amber-200 transition hover:bg-white/10 hover:text-amber-100"
        >
          Reset Fixtures
        </button>

        <Link
          to="/"
          className="rounded-full bg-white/15 px-2.5 py-0.5 font-semibold text-white transition hover:bg-white/25"
        >
          Live App &rarr;
        </Link>
      </aside>

      <div key={resetKey}>
        {view === 'customer' && <CustomerPage />}
        {view === 'kitchen' && <KitchenPage />}
        {view === 'login' && <LoginPage />}
      </div>
    </ServicesContext.Provider>
  );
}
