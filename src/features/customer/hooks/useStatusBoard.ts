// src/features/customer/hooks/useStatusBoard.ts
import { useCallback, useEffect, useState } from 'react';
import type { CustomerOrderService } from '../../../shared/contracts/services';

export interface StatusBoard {
  preparing: string[];
  nowServing: string[];
}

const POLL_INTERVAL_MS = 2000;

export function useStatusBoard(service: CustomerOrderService) {
  const [board, setBoard] = useState<StatusBoard>(() => service.getStatusBoard());

  const refresh = useCallback(() => {
    setBoard(service.getStatusBoard());
  }, [service]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setBoard(service.getStatusBoard());
    }, POLL_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [service]);

  return { board, refresh };
}
