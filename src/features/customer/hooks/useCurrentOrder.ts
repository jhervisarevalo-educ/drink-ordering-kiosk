// src/features/customer/hooks/useCurrentOrder.ts
import { useCallback, useEffect, useState } from 'react';
import type { CustomerOrderService } from '../../../shared/contracts/services';
import type { Order } from '../../../shared/types/order';
import type { Result } from '../../../shared/types/result';
import type { NoticeTone } from '../../../shared/ui/Notice';

const POLL_INTERVAL_MS = 2000;

export interface CustomerNotice {
  message: string;
  tone: NoticeTone;
}

export function useCurrentOrder(
  service: CustomerOrderService,
  onBoardChange: () => void,
) {
  const [order, setOrder] = useState<Order | null>(() =>
    service.getCurrentOrder(),
  );
  const [notice, setNotice] = useState<CustomerNotice | null>(null);

  const sync = useCallback(() => {
    setOrder(service.getCurrentOrder());
  }, [service]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setOrder(service.getCurrentOrder());
    }, POLL_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [service]);

  const clearNotice = useCallback(() => {
    setNotice(null);
  }, []);

  const addItem = useCallback(
    (menuItemId: number): Result<Order> => {
      const result = service.addItem(menuItemId);
      if (result.ok) {
        setOrder(result.value);
        setNotice(null);
      } else {
        setNotice({ message: result.error.message, tone: 'error' });
      }
      onBoardChange();
      return result;
    },
    [service, onBoardChange],
  );

  const setQuantity = useCallback(
    (menuItemId: number, qty: number): Result<Order> => {
      const result = service.setQuantity(menuItemId, qty);
      if (result.ok) {
        setOrder(result.value);
        setNotice(null);
      } else {
        setNotice({ message: result.error.message, tone: 'error' });
      }
      onBoardChange();
      return result;
    },
    [service, onBoardChange],
  );

  const confirm = useCallback(
    (orderId: number): Result<Order> => {
      const result = service.confirm(orderId);
      if (result.ok) {
        setOrder(result.value);
        setNotice({
          message: `Order ${result.value.code} sent to the kitchen.`,
          tone: 'success',
        });
      } else {
        setNotice({ message: result.error.message, tone: 'error' });
      }
      onBoardChange();
      return result;
    },
    [service, onBoardChange],
  );

  const cancel = useCallback(
    (orderId: number): Result<Order> => {
      const result = service.cancel(orderId);
      if (result.ok) {
        setOrder(service.getCurrentOrder());
        setNotice({
          message: `Order ${result.value.code} was cancelled.`,
          tone: 'info',
        });
      } else {
        setNotice({ message: result.error.message, tone: 'error' });
      }
      onBoardChange();
      return result;
    },
    [service, onBoardChange],
  );

  const collect = useCallback(
    (orderId: number): Result<Order> => {
      const result = service.collect(orderId);
      if (result.ok) {
        setOrder(service.getCurrentOrder());
        setNotice({
          message: `Order ${result.value.code} picked up. Thank you!`,
          tone: 'success',
        });
      } else {
        setNotice({ message: result.error.message, tone: 'error' });
      }
      onBoardChange();
      return result;
    },
    [service, onBoardChange],
  );

  return {
    order,
    notice,
    clearNotice,
    sync,
    addItem,
    setQuantity,
    confirm,
    cancel,
    collect,
  };
}
