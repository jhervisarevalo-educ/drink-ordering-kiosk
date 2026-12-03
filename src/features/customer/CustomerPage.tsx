// src/features/customer/CustomerPage.tsx
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useServices } from '../../app/serviceContext';
import { Notice } from '../../shared/ui/Notice';
import { CartBar } from './components/CartBar';
import { CartView } from './components/CartView';
import { CategoryRail } from './components/CategoryRail';
import { ClaimPanel } from './components/ClaimPanel';
import { MenuGrid } from './components/MenuGrid';
import { OrderStatusView } from './components/OrderStatusView';
import { StatusPanel } from './components/StatusPanel';
import { useCurrentOrder } from './hooks/useCurrentOrder';
import { useStatusBoard } from './hooks/useStatusBoard';

type DraftView = 'menu' | 'cart';

export function CustomerPage() {
  const { menuRepo, customerOrderService } = useServices();
  const { board, refresh: refreshBoard } = useStatusBoard(customerOrderService);
  const {
    order,
    notice,
    clearNotice,
    addItem,
    setQuantity,
    confirm,
    cancel,
    collect,
  } = useCurrentOrder(customerOrderService, refreshBoard);

  const categories = useMemo(() => menuRepo.listCategories(), [menuRepo]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(
    () => categories[0]?.id ?? null,
  );
  const [draftView, setDraftView] = useState<DraftView>('menu');

  const activeCategoryId = selectedCategoryId ?? categories[0]?.id ?? null;
  const items = useMemo(
    () => (activeCategoryId !== null ? menuRepo.listItems(activeCategoryId) : []),
    [menuRepo, activeCategoryId],
  );

  const quantitiesByItemId = useMemo(() => {
    const map: Record<number, number> = {};
    if (!order || order.status !== 'ORDERING') return map;
    for (const line of order.lines) {
      map[line.menuItemId] = line.quantity;
    }
    return map;
  }, [order]);

  const totalCartItems = useMemo(() => {
    if (!order) return 0;
    return order.lines.reduce((sum, line) => sum + line.quantity, 0);
  }, [order]);

  // Automatically show OrderStatusView once an order is PREPARING or READY
  const effectiveMode: 'menu' | 'cart' | 'status' =
    order !== null && order.status !== 'ORDERING' ? 'status' : draftView;

  const handleConfirm = (orderId: number) => {
    const res = confirm(orderId);
    if (res.ok) {
      setDraftView('menu');
    }
  };

  const handleCancel = (orderId: number) => {
    const res = cancel(orderId);
    if (res.ok) {
      setDraftView('menu');
    }
  };

  const handleCollect = (orderId: number) => {
    const res = collect(orderId);
    if (res.ok) {
      setDraftView('menu');
    }
  };

  return (
    <main className="min-h-screen bg-kiosk-bg px-4 py-6 text-kiosk-text sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1260px] space-y-4">
        {/* Compact kiosk header */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-bold tracking-tight text-kiosk-text">
              Customer Kiosk
            </h1>
            {order && (
              <span className="rounded-full bg-kiosk-surface border border-kiosk-border px-2.5 py-0.5 font-mono text-xs font-semibold text-kiosk-muted">
                Active: {order.code}
              </span>
            )}
          </div>

          <nav aria-label="Kiosk navigation" className="flex items-center gap-3 text-xs font-medium text-kiosk-muted">
            <Link to="/" className="hover:text-kiosk-text underline-offset-4 hover:underline">
              Home
            </Link>
            <span aria-hidden="true">&middot;</span>
            <Link to="/kitchen" className="hover:text-kiosk-text underline-offset-4 hover:underline">
              Kitchen Board
            </Link>
          </nav>
        </header>

        {/* Notice banner for DFA rejections & confirmations */}
        {notice && (
          <Notice
            message={notice.message}
            tone={notice.tone}
            onDismiss={clearNotice}
          />
        )}

        {/* Three-panel landscape kiosk matching Figma Wireframe (6:13) */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[282px_minmax(0,1fr)_282px] items-start">
          {/* Left Panel: Preparing & Now Serving */}
          <StatusPanel
            preparing={board.preparing}
            nowServing={board.nowServing}
            activeOrderCode={order?.code ?? null}
          />

          {/* Center Panel: Menu / Cart / Order Status */}
          <section
            aria-label="Order workspace"
            className="flex flex-col rounded-2xl bg-kiosk-surface p-6 shadow-sm border border-kiosk-border/60 min-h-[540px] lg:h-[730px]"
          >
            {effectiveMode === 'menu' && (
              <div className="flex flex-1 flex-col gap-5 sm:flex-row overflow-hidden">
                <CategoryRail
                  categories={categories}
                  selectedCategoryId={activeCategoryId}
                  onSelect={(id) => {
                    setSelectedCategoryId(id);
                    clearNotice();
                  }}
                />

                <div className="flex flex-1 flex-col justify-between gap-4 overflow-hidden">
                  <div className="flex-1 overflow-y-auto pr-1">
                    <MenuGrid
                      items={items}
                      quantitiesByItemId={quantitiesByItemId}
                      disabled={order !== null && order.status !== 'ORDERING'}
                      onAddItem={(itemId) => {
                        addItem(itemId);
                      }}
                    />
                  </div>

                  <CartBar
                    totalItems={totalCartItems}
                    onOpenCart={() => {
                      clearNotice();
                      setDraftView('cart');
                    }}
                  />
                </div>
              </div>
            )}

            {effectiveMode === 'cart' && (
              <CartView
                order={order}
                onSetQuantity={(menuItemId, qty) => {
                  setQuantity(menuItemId, qty);
                }}
                onConfirm={handleConfirm}
                onCancel={handleCancel}
                onBackToMenu={() => {
                  clearNotice();
                  setDraftView('menu');
                }}
              />
            )}

            {effectiveMode === 'status' && order && (
              <OrderStatusView
                order={order}
                onConfirm={handleConfirm}
                onCancel={handleCancel}
                onCollect={handleCollect}
                onBackToMenu={() => {
                  clearNotice();
                  setDraftView('menu');
                }}
              />
            )}
          </section>

          {/* Right Panel: Claim Food & Offline QR */}
          <ClaimPanel order={order} onCollect={handleCollect} />
        </div>
      </div>
    </main>
  );
}
