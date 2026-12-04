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
    waitingCount,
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
    <main className="min-h-screen bg-kitchen-bg px-4 py-6 text-black sm:px-6">
      <div className="mx-auto max-w-[1201px] space-y-4">
        {/* Compact utility header outside the Figma board frame */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-lg font-bold tracking-tight text-black">
              Kitchen Board
            </h1>
            {session && (
              <span className="rounded-full border border-black/20 bg-white px-2.5 py-0.5 text-xs font-semibold text-neutral-700">
                Staff: {session.username}
              </span>
            )}
            {waitingCount > 0 && (
              <span className="rounded-full bg-kitchen-ticket-red px-2.5 py-0.5 text-xs font-bold text-white">
                +{waitingCount} waiting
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
          <Notice
            message={notice.message}
            tone={notice.tone}
            onDismiss={clearNotice}
          />
        )}

        {/* Main rounded board container matching Figma Kitchen Side (10:40) */}
        <div className="flex flex-col gap-6 rounded-[25px] border border-black p-4 lg:min-h-[730px] lg:flex-row lg:items-start">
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
