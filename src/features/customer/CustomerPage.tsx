// src/features/customer/CustomerPage.tsx
import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useServices } from '../../app/serviceContext';
import type { MenuItem } from '../../shared/types/menu';
import type { Order } from '../../shared/types/order';
import { Notice } from '../../shared/ui/Notice';
import { CartBar } from './components/CartBar';
import { CartView } from './components/CartView';
import { CategoryRail } from './components/CategoryRail';
import { ClaimPanel } from './components/ClaimPanel';
import { MenuGrid } from './components/MenuGrid';
import { OrderReceiptView } from './components/OrderReceiptView';
import { ProductDetailView } from './components/ProductDetailView';
import { StatusPanel } from './components/StatusPanel';
import { useClaimQueue } from './hooks/useClaimQueue';
import { useClaimRelay } from './hooks/useClaimRelay';
import { useCurrentOrder } from './hooks/useCurrentOrder';
import { useStatusBoard } from './hooks/useStatusBoard';
import {
  downloadOrderReceipt,
  renderOrderReceiptDataUrl,
} from './receiptImage';

type CenterView = 'menu' | 'product' | 'cart' | 'receipt';

export function CustomerPage() {
  const {
    menuRepo,
    customerOrderService,
    listReadyOrders,
    resetActiveOrder,
  } = useServices();

  const { board, refresh: refreshBoard } = useStatusBoard(customerOrderService);
  const {
    currentClaimOrder,
    queuedCount,
    refresh: refreshClaimQueue,
  } = useClaimQueue({ listReadyOrders });

  const refreshAllBoards = useCallback(() => {
    refreshBoard();
    refreshClaimQueue();
  }, [refreshBoard, refreshClaimQueue]);

  const {
    order,
    notice,
    clearNotice,
    sync,
    addItems,
    setQuantity,
    confirm,
    cancel,
    collect,
  } = useCurrentOrder(customerOrderService, refreshAllBoards);

  const categories = useMemo(() => menuRepo.listCategories(), [menuRepo]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(
    () => categories[0]?.id ?? null,
  );
  const [centerView, setCenterView] = useState<CenterView>('menu');
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [receiptState, setReceiptState] = useState<{
    order: Order;
    url: string | null;
  } | null>(null);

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

  const draftOrder = order && order.status === 'ORDERING' ? order : null;

  const totalCartItems = useMemo(() => {
    if (!draftOrder) return 0;
    return draftOrder.lines.reduce((sum, line) => sum + line.quantity, 0);
  }, [draftOrder]);

  const handleSelectItem = (item: MenuItem) => {
    clearNotice();
    setSelectedItem(item);
    setCenterView('product');
  };

  const handleAddToBasket = (item: MenuItem, quantityToAdd: number) => {
    const res = addItems(item.id, quantityToAdd, item.name);
    if (res.ok) {
      setSelectedItem(null);
      setCenterView('menu');
    }
  };

  const handleConfirm = (orderId: number) => {
    const res = confirm(orderId);
    if (res.ok) {
      const receiptUrl = renderOrderReceiptDataUrl(res.value);
      downloadOrderReceipt(res.value, receiptUrl);

      setReceiptState({ order: res.value, url: receiptUrl });
      resetActiveOrder?.();
      sync();
      refreshAllBoards();
      setSelectedItem(null);
      setCenterView('receipt');
    }
  };

  const handleCancelDraft = (orderId: number) => {
    const res = cancel(orderId);
    if (res.ok) {
      setCenterView('menu');
      refreshAllBoards();
    }
  };

  const handleCollect = useCallback(
    (orderId: number) => {
      const res = collect(orderId);
      if (res.ok) {
        refreshAllBoards();
      }
    },
    [collect, refreshAllBoards],
  );

  const handleRemoteClaim = useCallback(
    (claimedCode: string) => {
      if (
        currentClaimOrder &&
        currentClaimOrder.status === 'READY' &&
        currentClaimOrder.code === claimedCode
      ) {
        handleCollect(currentClaimOrder.id);
      }
    },
    [currentClaimOrder, handleCollect],
  );

  const { relayBaseUrl } = useClaimRelay({
    currentClaimOrder,
    onRemoteClaim: handleRemoteClaim,
  });

  const claimQrValue =
    currentClaimOrder && currentClaimOrder.status === 'READY'
      ? relayBaseUrl
        ? `${relayBaseUrl}/claim/${currentClaimOrder.code}`
        : currentClaimOrder.code
      : null;

  const handleFinishReceipt = () => {
    clearNotice();
    setReceiptState(null);
    setCenterView('menu');
  };

  return (
    <main className="flex min-h-dvh flex-col bg-gradient-to-br from-kiosk-bg-accent via-kiosk-bg to-[#e9dcc9] px-4 py-4 text-kiosk-text sm:px-6 lg:h-dvh lg:overflow-hidden lg:px-7 lg:py-5">
      <div className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-4 lg:min-h-0">
        {/* Kiosk header strip */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-kiosk-border/80 bg-kiosk-surface/95 px-5 py-3 shadow-kiosk-card">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="h-3.5 w-3.5 rounded-full bg-fruit-mango shadow-xs"
            />
            <h1 className="font-display text-kiosk-heading font-extrabold tracking-tight text-kiosk-text">
              Customer Kiosk
            </h1>
            {draftOrder && (
              <span className="rounded-full border border-kiosk-border bg-kiosk-bg px-3 py-1 font-mono text-kiosk-meta font-bold text-kiosk-text">
                Draft #{draftOrder.code}
              </span>
            )}
          </div>

          <nav aria-label="Kiosk navigation" className="flex items-center gap-2.5">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center rounded-xl border border-kiosk-border bg-kiosk-tile px-4 text-kiosk-meta font-bold text-kiosk-text active:bg-kiosk-bg"
            >
              Home
            </Link>
            <Link
              to="/kitchen"
              className="inline-flex min-h-[44px] items-center rounded-xl border border-kiosk-border bg-kiosk-tile px-4 text-kiosk-meta font-bold text-kiosk-text active:bg-kiosk-bg"
            >
              Kitchen
            </Link>
          </nav>
        </header>

        {/* Floating toast notice (no layout shift) */}
        {notice && (
          <div className="fixed left-1/2 top-5 z-50 w-[min(92vw,540px)] -translate-x-1/2">
            <Notice
              message={notice.message}
              tone={notice.tone}
              onDismiss={clearNotice}
            />
          </div>
        )}

        {/* Three-panel landscape kiosk */}
        <div className="grid grid-cols-1 gap-5 lg:min-h-0 lg:flex-1 lg:grid-cols-[250px_minmax(0,1fr)_260px] lg:items-stretch xl:gap-6 xl:grid-cols-[290px_minmax(0,1fr)_290px]">
          {/* Left Panel: Display-only Preparing & Now Serving order numbers */}
          <StatusPanel
            preparing={board.preparing}
            nowServing={board.nowServing}
          />

          {/* Center Panel: Menu / Product Detail / Cart / Receipt */}
          <section
            aria-label="Order workspace"
            className="flex min-h-[540px] flex-col rounded-3xl border-2 border-kiosk-border/80 bg-kiosk-surface p-5 shadow-kiosk-panel lg:h-full lg:min-h-0 lg:overflow-hidden xl:p-6"
          >
            {centerView === 'menu' && (
              <div className="flex min-h-0 flex-1 flex-col gap-5 sm:flex-row">
                <CategoryRail
                  categories={categories}
                  selectedCategoryId={activeCategoryId}
                  onSelect={(id) => {
                    setSelectedCategoryId(id);
                    clearNotice();
                  }}
                />

                <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
                  <div className="kiosk-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain pl-2 pr-1 py-1 [direction:rtl]">
                    <div className="[direction:ltr]">
                      <MenuGrid
                        items={items}
                        onSelectItem={handleSelectItem}
                      />
                    </div>
                  </div>

                  <div className="shrink-0">
                    <CartBar
                      totalItems={totalCartItems}
                      totalCents={draftOrder?.totalCents ?? 0}
                      onOpenCart={() => {
                        clearNotice();
                        setCenterView('cart');
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            {centerView === 'product' && selectedItem && (
              <ProductDetailView
                key={selectedItem.id}
                item={selectedItem}
                categoryName={activeCategoryName}
                onAddToBasket={handleAddToBasket}
                onBack={() => {
                  clearNotice();
                  setSelectedItem(null);
                  setCenterView('menu');
                }}
              />
            )}

            {centerView === 'cart' && (
              <CartView
                order={draftOrder}
                imagePathByItemId={imagePathByItemId}
                onSetQuantity={(menuItemId, qty) => {
                  setQuantity(menuItemId, qty);
                }}
                onConfirm={handleConfirm}
                onCancel={handleCancelDraft}
                onBackToMenu={() => {
                  clearNotice();
                  setCenterView('menu');
                }}
              />
            )}

            {centerView === 'receipt' && receiptState && (
              <OrderReceiptView
                orderCode={receiptState.order.code}
                totalCents={receiptState.order.totalCents}
                onDownload={() => {
                  downloadOrderReceipt(receiptState.order, receiptState.url);
                }}
                onNewOrder={handleFinishReceipt}
              />
            )}
          </section>

          {/* Right Panel: Claim Food — Ready-Only FIFO QR Queue */}
          <ClaimPanel
            claimOrder={currentClaimOrder}
            claimQrValue={claimQrValue}
            queuedCount={queuedCount}
            onCollect={handleCollect}
          />
        </div>
      </div>
    </main>
  );
}
