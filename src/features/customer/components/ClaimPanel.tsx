// src/features/customer/components/ClaimPanel.tsx
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { allowedEvents } from '../../../domain/orderDfa';
import type { Order } from '../../../shared/types/order';

export interface ClaimPanelProps {
  claimOrder: Order | null;
  claimQrValue?: string | null;
  queuedCount: number;
  onCollect: (orderId: number) => void;
}

export function ClaimPanel({
  claimOrder,
  claimQrValue,
  queuedCount,
  onCollect,
}: ClaimPanelProps) {
  const [qrState, setQrState] = useState<{
    payload: string;
    url: string;
  } | null>(null);
  const readyCode =
    claimOrder && claimOrder.status === 'READY' ? claimOrder.code : null;
  const qrPayload = readyCode ? (claimQrValue ?? readyCode) : null;

  useEffect(() => {
    if (!qrPayload) return;

    let cancelled = false;
    QRCode.toDataURL(qrPayload, {
      width: 224,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#1f1610', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) {
          setQrState({ payload: qrPayload, url });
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
  }, [qrPayload]);

  const qrDataUrl =
    qrPayload && qrState?.payload === qrPayload ? qrState.url : null;
  const canCollect =
    claimOrder !== null && allowedEvents(claimOrder.status).includes('collect');

  return (
    <aside
      aria-label="Order claiming"
      className="flex flex-col items-center justify-between gap-4 rounded-3xl border-2 border-kiosk-border/80 bg-kiosk-surface p-5 text-center shadow-kiosk-panel lg:h-full lg:min-h-0 lg:overflow-y-auto overscroll-contain xl:p-6"
    >
      <h2 className="shrink-0 pt-1 font-display text-kiosk-title font-extrabold uppercase tracking-wider text-kiosk-text">
        CLAIM DRINK
      </h2>

      {claimOrder && readyCode ? (
        <div className="my-auto flex w-full flex-col items-center gap-4">
          <span className="rounded-full bg-status-ready-soft px-3.5 py-1 text-kiosk-meta font-extrabold uppercase tracking-wider text-status-ready">
            Now Serving
          </span>

          <div className="flex aspect-square w-full max-w-[196px] items-center justify-center rounded-2xl border-2 border-status-ready/40 bg-white p-2.5 shadow-kiosk-card xl:max-w-[224px]">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR code for order ${claimOrder.code}`}
                className="h-full w-full object-contain"
              />
            ) : (
              <span className="text-kiosk-meta font-semibold text-kiosk-muted">
                Generating QR…
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            <p className="font-mono text-kiosk-code font-extrabold tracking-wider tabular-nums text-status-ready">
              {claimOrder.code}
            </p>
            {queuedCount > 0 && (
              <p className="inline-block rounded-full border border-kiosk-border bg-kiosk-bg px-3 py-1 text-kiosk-meta font-bold text-kiosk-text">
                +{queuedCount} more {queuedCount === 1 ? 'order' : 'orders'} in
                queue
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="my-auto flex w-full flex-col items-center gap-4 px-2">
          <div className="flex aspect-square w-full max-w-[172px] items-center justify-center rounded-2xl border-2 border-dashed border-kiosk-border bg-kiosk-tile xl:max-w-[196px]">
            <span className="font-display text-kiosk-meta font-bold text-kiosk-muted">
              Waiting for Order
            </span>
          </div>
          <p className="text-kiosk-meta font-medium leading-relaxed text-kiosk-muted">
            Your claim QR code will appear here once the kitchen finishes an
            order and moves it to <strong>Now Serving</strong>.
          </p>
        </div>
      )}

      <div className="w-full shrink-0 pt-2">
        {claimOrder && canCollect ? (
          <button
            type="button"
            onClick={() => onCollect(claimOrder.id)}
            className="inline-flex min-h-[58px] w-full items-center justify-center rounded-2xl bg-status-ready px-5 font-display text-lg font-extrabold text-white shadow-kiosk-card transition-transform duration-100 active:scale-[0.97] active:brightness-90"
          >
            Collect Drink
          </button>
        ) : (
          <p className="text-xs font-medium text-kiosk-muted">
            Ready orders are served one at a time in queue order.
          </p>
        )}
      </div>
    </aside>
  );
}
