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
      className="flex flex-col items-center justify-between rounded-2xl bg-kiosk-surface p-6 text-center shadow-sm border border-kiosk-border/60 lg:h-[730px]"
    >
      <h2 className="pt-2 text-lg font-extrabold uppercase tracking-wider text-kiosk-text">
        CLAIM FOOD
      </h2>

      {order ? (
        <div className="flex flex-col items-center gap-4 my-auto">
          <div className="flex h-56 w-56 items-center justify-center rounded-2xl border border-kiosk-border bg-white p-2">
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
            <p className="font-mono text-3xl font-extrabold tracking-wider text-status-ready">
              {order.code}
            </p>
            <p className="text-xs font-semibold uppercase tracking-wider text-kiosk-muted">
              Status: {getOrderStateLabel(order.status)}
            </p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 my-auto px-2">
          <div className="flex h-48 w-48 items-center justify-center rounded-2xl border-2 border-dashed border-kiosk-border bg-kiosk-tile">
            <span className="text-xs font-medium text-kiosk-muted">
              QR Code
            </span>
          </div>
          <p className="text-xs text-kiosk-muted">
            Add an item from the menu to start your order and receive your claim code.
          </p>
        </div>
      )}

      <div className="w-full pt-2">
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
