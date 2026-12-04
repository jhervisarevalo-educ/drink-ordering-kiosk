// src/features/customer/CustomerPage.tsx
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useServices } from '../../app/serviceContext';
import type { MenuItem } from '../../shared/types/menu';
import { Notice } from '../../shared/ui/Notice';
import { CartBar } from './components/CartBar';
import { CartView } from './components/CartView';
import { CategoryRail } from './components/CategoryRail';
import { ClaimPanel } from './components/ClaimPanel';
import { MenuGrid } from './components/MenuGrid';
import { OrderStatusView } from './components/OrderStatusView';
import { ProductDetailView } from './components/ProductDetailView';
import { StatusPanel } from './components/StatusPanel';
import { useCurrentOrder } from './hooks/useCurrentOrder';
import { useStatusBoard } from './hooks/useStatusBoard';

type DraftView = 'menu' | 'product' | 'cart';

export function CustomerPage() {
  const { menuRepo, customerOrderService } = useServices();
  const { board, refresh: refreshBoard } = useStatusBoard(customerOrderService);
  const {
    order,
    notice,
    clearNotice,
    addItems,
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
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);

  const activeCategoryId = selectedCategoryId ?? categories[0]?.id ?? null;
  const activeCategoryName = useMemo(
    () => categories.find((c) => c.id === activeCategoryId)?.name ?? 'Menu',
    [categories, activeCategoryId],
  );
  const items = useMemo(
    () => (activeCategoryId !== null ? menuRepo.listItems(activeCategoryId) : []),
    [menuRepo, activeCategoryId],
  );

  const imagePathByItemId = useMemo(() => {
    const map: Record<number, string | null> = {};
    for (const cat of categories) {
      for (const item of menuRepo.listItems(cat.id)) {
        map[item.id] = item.imagePath;
      }
    }
    return map;
  }, [categories, menuRepo]);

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
  const effectiveMode: 'menu' | 'product' | 'cart' | 'status' =
    order !== null && order.status !== 'ORDERING' ? 'status' : draftView;

  const handleSelectItem = (item: MenuItem) => {
    clearNotice();
    setSelectedItem(item);
    setDraftView('product');
  };

  const handleAddToBasket = (item: MenuItem, quantityToAdd: number) => {
    const res = addItems(item.id, quantityToAdd, item.name);
    if (res.ok) {
      setSelectedItem(null);
      setDraftView('menu');
    }
  };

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
    <main className="flex min-h-dvh flex-col bg-kiosk-bg px-4 py-4 text-kiosk-text sm:px-6 lg:h-dvh lg:overflow-hidden lg:px-8 lg:py-5">
      <div className="mx-auto flex w-full max-w-[1270px] flex-1 flex-col gap-3 lg:min-h-0">
        {/* Compact kiosk header */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3">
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
          <div className="shrink-0">
            <Notice
              message={notice.message}
              tone={notice.tone}
              onDismiss={clearNotice}
            />
          </div>
        )}

        {/* Three-panel landscape kiosk matching Figma Wireframe (6:13) */}
        <div className="grid grid-cols-1 gap-5 lg:min-h-0 lg:flex-1 lg:grid-cols-[230px_minmax(0,1fr)_240px] lg:items-stretch xl:gap-6 xl:grid-cols-[282px_minmax(0,1fr)_282px]">
          {/* Left Panel: Preparing & Now Serving */}
          <StatusPanel
            preparing={board.preparing}
            nowServing={board.nowServing}
            activeOrderCode={order?.code ?? null}
          />

          {/* Center Panel: Menu / Cart / Order Status */}
          <section
            aria-label="Order workspace"
            className="flex min-h-[520px] flex-col rounded-2xl border border-kiosk-border/60 bg-kiosk-surface p-4 shadow-sm sm:p-5 lg:h-full lg:min-h-0 lg:overflow-hidden xl:p-6"
          >
            {effectiveMode === 'menu' && (
              <div className="flex min-h-0 flex-1 flex-col gap-4 sm:flex-row">
                <CategoryRail
                  categories={categories}
                  selectedCategoryId={activeCategoryId}
                  onSelect={(id) => {
                    setSelectedCategoryId(id);
                    clearNotice();
                  }}
                />

                <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
                  <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 py-2">
                    <MenuGrid
                      items={items}
                      quantitiesByItemId={quantitiesByItemId}
                      disabled={order !== null && order.status !== 'ORDERING'}
                      onSelectItem={handleSelectItem}
                    />
                  </div>

                  <div className="shrink-0">
                    <CartBar
                      totalItems={totalCartItems}
                      onOpenCart={() => {
                        clearNotice();
                        setDraftView('cart');
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            {effectiveMode === 'product' && selectedItem && (
              <ProductDetailView
                key={selectedItem.id}
                item={selectedItem}
                categoryName={activeCategoryName}
                existingQty={quantitiesByItemId[selectedItem.id] ?? 0}
                onAddToBasket={handleAddToBasket}
                onBack={() => {
                  clearNotice();
                  setSelectedItem(null);
                  setDraftView('menu');
                }}
              />
            )}

            {effectiveMode === 'cart' && (
              <CartView
                order={order}
                imagePathByItemId={imagePathByItemId}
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
