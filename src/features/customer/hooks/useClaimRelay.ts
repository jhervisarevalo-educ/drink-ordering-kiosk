// src/features/customer/hooks/useClaimRelay.ts
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Order } from '../../../shared/types/order';

interface RelayInfoResponse {
  available?: boolean;
  baseUrl?: string | null;
}

interface RelayClaimEvent {
  type?: string;
  code?: string;
}

export interface UseClaimRelayOptions {
  currentClaimOrder: Order | null;
  onRemoteClaim: (orderCode: string) => void;
}

export interface UseClaimRelayResult {
  relayBaseUrl: string | null;
  isRelayConnected: boolean;
}

/**
 * Connects the Customer Kiosk to the optional local Wi-Fi Vite dev-server relay.
 * - Discovers the laptop's LAN base URL via GET /api/claim-relay/info
 * - Syncs the front-of-queue READY order via POST /api/claim-relay/serving
 * - Listens on SSE GET /api/claim-relay/events for instant phone QR claim events
 *
 * Gracefully degrades to { relayBaseUrl: null, isRelayConnected: false } in
 * static builds or environments without the dev relay.
 */
export function useClaimRelay({
  currentClaimOrder,
  onRemoteClaim,
}: UseClaimRelayOptions): UseClaimRelayResult {
  const [relayBaseUrl, setRelayBaseUrl] = useState<string | null>(null);
  const [isRelayConnected, setIsRelayConnected] = useState(false);

  const onRemoteClaimRef = useRef(onRemoteClaim);
  useEffect(() => {
    onRemoteClaimRef.current = onRemoteClaim;
  }, [onRemoteClaim]);

  // Discover relay availability + LAN base URL once on mount
  useEffect(() => {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') {
      return;
    }

    let cancelled = false;
    fetch('/api/claim-relay/info', { cache: 'no-store' })
      .then((res) => (res.ok ? (res.json() as Promise<RelayInfoResponse>) : null))
      .then((data) => {
        if (cancelled || !data?.available) return;
        setIsRelayConnected(true);
        if (typeof data.baseUrl === 'string' && data.baseUrl.length > 0) {
          setRelayBaseUrl(data.baseUrl);
        }
      })
      .catch(() => {
        // Static build or offline environment: stay in plain-code fallback mode.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Push currently serving front-of-queue order to the relay
  const servingCode =
    currentClaimOrder && currentClaimOrder.status === 'READY'
      ? currentClaimOrder.code
      : null;
  const servingLinesKey =
    currentClaimOrder && currentClaimOrder.status === 'READY'
      ? currentClaimOrder.lines
          .map((line) => `${line.quantity}:${line.itemName}`)
          .join('|')
      : '';

  const pushServingOrder = useCallback(() => {
    if (typeof fetch === 'undefined') {
      return;
    }

    const lines = servingLinesKey
      ? servingLinesKey.split('|').map((entry) => {
          const sep = entry.indexOf(':');
          return {
            quantity: Number(entry.slice(0, sep)),
            itemName: entry.slice(sep + 1),
          };
        })
      : [];

    void fetch('/api/claim-relay/serving', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        servingCode ? { code: servingCode, lines } : { code: null, lines: [] },
      ),
    }).catch(() => {
      // Non-fatal: manual Collect Drink button remains available
    });
  }, [servingCode, servingLinesKey]);

  const pushServingOrderRef = useRef(pushServingOrder);
  useEffect(() => {
    pushServingOrderRef.current = pushServingOrder;
  }, [pushServingOrder]);

  useEffect(() => {
    if (!isRelayConnected) {
      return;
    }
    pushServingOrder();
  }, [isRelayConnected, pushServingOrder]);

  // Subscribe to instant SSE claim notifications whenever relay is available
  useEffect(() => {
    if (
      !isRelayConnected ||
      typeof window === 'undefined' ||
      typeof EventSource === 'undefined'
    ) {
      return;
    }

    const source = new EventSource('/api/claim-relay/events');
    // Re-sync serving order whenever SSE connects or reconnects after dev restart
    source.onopen = () => {
      pushServingOrderRef.current();
    };
    source.onmessage = (event: MessageEvent<string>) => {
      try {
        const parsed = JSON.parse(event.data) as RelayClaimEvent;
        if (parsed.type === 'claim' && typeof parsed.code === 'string') {
          onRemoteClaimRef.current(parsed.code);
        }
      } catch {
        // Ignore malformed SSE frames
      }
    };

    return () => {
      source.close();
    };
  }, [isRelayConnected]);

  return { relayBaseUrl, isRelayConnected };
}
