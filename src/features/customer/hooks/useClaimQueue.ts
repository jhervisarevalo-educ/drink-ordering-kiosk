// src/features/customer/hooks/useClaimQueue.ts
import { useCallback, useEffect, useState } from 'react';
import type { Order } from '../../../shared/types/order';

const POLL_INTERVAL_MS = 2000;

interface QueueSnapshot {
  readyQueue: Order[];
  preparingOrders: Order[];
}

export interface ClaimQueueSources {
  listReadyOrders?: () => Order[];
  listPreparingOrders?: () => Order[];
}

function readSnapshot(sources: ClaimQueueSources): QueueSnapshot {
  return {
    readyQueue: sources.listReadyOrders ? sources.listReadyOrders() : [],
    preparingOrders: sources.listPreparingOrders
      ? sources.listPreparingOrders()
      : [],
  };
}

export function useClaimQueue(sources: ClaimQueueSources) {
  const { listReadyOrders, listPreparingOrders } = sources;

  const [snapshot, setSnapshot] = useState<QueueSnapshot>(() =>
    readSnapshot({ listReadyOrders, listPreparingOrders }),
  );

  const refresh = useCallback(() => {
    setSnapshot(readSnapshot({ listReadyOrders, listPreparingOrders }));
  }, [listReadyOrders, listPreparingOrders]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSnapshot(readSnapshot({ listReadyOrders, listPreparingOrders }));
    }, POLL_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [listReadyOrders, listPreparingOrders]);

  const currentClaimOrder = snapshot.readyQueue[0] ?? null;
  const queuedCount = Math.max(0, snapshot.readyQueue.length - 1);

  return {
    readyQueue: snapshot.readyQueue,
    currentClaimOrder,
    queuedCount,
    preparingOrders: snapshot.preparingOrders,
    refresh,
  };
}
