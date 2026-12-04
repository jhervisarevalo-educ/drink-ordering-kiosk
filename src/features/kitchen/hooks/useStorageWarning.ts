// src/features/kitchen/hooks/useStorageWarning.ts
import { useCallback, useEffect, useState } from 'react';
import { getStorageUsage, type StorageUsage } from '../../../db/storage';

export interface UseStorageWarningResult {
  usage: StorageUsage | null;
  dismissed: boolean;
  dismiss: () => void;
  recheck: () => void;
}

/**
 * Checks kvvfs localStorage usage and surfaces a warning
 * when usage reaches >= 70% of the approximate browser storage budget.
 * Silently no-ops when running in mock mode or non-kvvfs environments.
 */
export function useStorageWarning(): UseStorageWarningResult {
  const [usage, setUsage] = useState<StorageUsage | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [checkTick, setCheckTick] = useState(0);

  useEffect(() => {
    let active = true;

    getStorageUsage()
      .then((result) => {
        if (active) {
          setUsage(result);
        }
      })
      .catch(() => {
        // Ignore in mock or non-kvvfs environments.
      });

    return () => {
      active = false;
    };
  }, [checkTick]);

  const dismiss = useCallback(() => {
    setDismissed(true);
  }, []);

  const recheck = useCallback(() => {
    setDismissed(false);
    setCheckTick((n) => n + 1);
  }, []);

  return { usage, dismissed, dismiss, recheck };
}
