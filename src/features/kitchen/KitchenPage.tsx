// src/features/kitchen/KitchenPage.tsx
import { Link, useNavigate } from 'react-router-dom';
import { useServices } from '../../app/serviceContext';
import { Notice } from '../../shared/ui/Notice';
import { ProductTotalsPanel } from './components/ProductTotalsPanel';
import { TicketBoard } from './components/TicketBoard';
import { useTickets } from './hooks/useTickets';

export function KitchenPage() {
  const { authService, kitchenService } = useServices();
  const navigate = useNavigate();

  const session = authService.getSession();
  const {
    tickets,
    productTotals,
    nowMs,
    notice,
    clearNotice,
    toggleLine,
    approveTicket,
  } = useTickets(kitchenService);

  const handleLogout = () => {
    authService.logout();
    navigate('/kitchen/login', { replace: true });
  };

  return (
    <main className="flex h-dvh flex-col overflow-hidden bg-kitchen-bg px-4 py-6 text-black sm:px-6">
      <div className="mx-auto flex min-h-0 w-full max-w-[1201px] flex-1 flex-col gap-4">
        {/* Compact utility header outside the Figma board frame */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-lg font-bold tracking-tight text-black">
              Kitchen Board
            </h1>
            {session && (
              <span className="rounded-full border border-black/20 bg-white px-2.5 py-0.5 text-xs font-semibold text-neutral-700">
                Staff: {session.username}
              </span>
            )}
          </div>

          <nav
            aria-label="Kitchen navigation"
            className="flex items-center gap-3 text-xs font-medium text-neutral-700"
          >
            <Link
              to="/"
              className="underline-offset-4 hover:text-black hover:underline"
            >
              Home
            </Link>
            <span aria-hidden="true">&middot;</span>
            <Link
              to="/customer"
              className="underline-offset-4 hover:text-black hover:underline"
            >
              Customer Kiosk
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="ml-1 cursor-pointer rounded-full border border-black bg-white px-3 py-1 text-xs font-semibold text-black transition hover:bg-black hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-black"
            >
              Logout
            </button>
          </nav>
        </header>

        {/* Error / action notice banner */}
        {notice && (
          <div className="shrink-0">
            <Notice
              message={notice.message}
              tone={notice.tone}
              onDismiss={clearNotice}
            />
          </div>
        )}

        {/* Main rounded board container*/}
        <div className="flex min-h-0 flex-1 flex-row gap-6 overflow-hidden rounded-[20px] border border-black p-4">
          <ProductTotalsPanel totals={productTotals} />
          <TicketBoard
            tickets={tickets}
            nowMs={nowMs}
            onToggleLine={toggleLine}
            onApprove={approveTicket}
          />
        </div>
      </div>
    </main>
  );
}
