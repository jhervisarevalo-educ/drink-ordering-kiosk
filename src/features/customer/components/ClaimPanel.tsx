// src/features/customer/components/ClaimPanel.tsx
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { allowedEvents } from '../../../domain/orderDfa';
import type { Order } from '../../../shared/types/order';
import { Button } from '../../../shared/ui/Button';
import { getOrderStateLabel } from '../customerOrderService';

export interface ClaimPanelProps {
  order: Order | null;
  onCollect: (orderId: number) => void;
}

export function ClaimPanel({ order, onCollect }: ClaimPanelProps) {
  const [qrState, setQrState] = useState<{ code: string; url: string } | null>(
    null,
  );
  const orderCode = order?.code ?? null;

  useEffect(() => {
    if (!orderCode) return;

    let cancelled = false;
    QRCode.toDataURL(orderCode, {
      width: 224,
      margin: 1,
      color: { dark: '#1c1917', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) {
          setQrState({ code: orderCode, url });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrState(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [orderCode]);

  const qrDataUrl = orderCode && qrState?.code === orderCode ? qrState.url : null;
  const canCollect = order !== null && allowedEvents(order.status).includes('collect');

  return (
    <aside
      aria-label="Order claiming"
      className="flex flex-col items-center justify-between gap-4 rounded-3xl border-2 border-kiosk-border/80 bg-kiosk-surface p-5 text-center shadow-kiosk-panel lg:h-full lg:min-h-0 lg:overflow-y-auto overscroll-contain xl:p-6"
    >
      <h2 className="shrink-0 pt-1 text-lg font-extrabold uppercase tracking-wider text-kiosk-text">
        CLAIM FOOD
      </h2>

      {order ? (
        <div className="my-auto flex w-full flex-col items-center gap-4">
          <div className="flex aspect-square w-full max-w-[180px] items-center justify-center rounded-2xl border border-kiosk-border bg-white p-2 xl:max-w-[224px]">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR code for order ${order.code}`}
                className="h-full w-full object-contain"
              />
            ) : (
              <span className="text-xs text-kiosk-muted">Generating QR…</span>
            )}
          </div>

          <div className="space-y-1">
            <p className="font-mono text-2xl font-extrabold tracking-wider text-status-ready xl:text-3xl">
              {order.code}
            </p>
            <p className="text-xs font-semibold uppercase tracking-wider text-kiosk-muted">
              Status: {getOrderStateLabel(order.status)}
            </p>
          </div>
        </div>
      ) : (
        <div className="my-auto flex w-full flex-col items-center gap-3 px-2">
          <div className="flex aspect-square w-full max-w-[164px] items-center justify-center rounded-2xl border-2 border-dashed border-kiosk-border bg-kiosk-tile xl:max-w-[192px]">
            <span className="text-xs font-medium text-kiosk-muted">
              QR Code
            </span>
          </div>
          <p className="text-xs text-kiosk-muted">
            Add an item from the menu to start your order and receive your claim code.
          </p>
        </div>
      )}

      <div className="w-full shrink-0 pt-2">
        {order && canCollect ? (
          <Button
            variant="success"
            size="lg"
            className="w-full"
            onClick={() => onCollect(order.id)}
          >
            Collect Food
          </Button>
        ) : (
          <p className="text-[11px] text-kiosk-muted">
            {order
              ? 'Present this code at the counter when your order moves to Now Serving.'
              : 'Visual claim token generated offline.'}
          </p>
        )}
      </div>
    </aside>
  );
}
