// src/shared/utils/clock.ts
export interface Clock {
  nowIso(): string;
}

export const systemClock: Clock = {
  nowIso: () => new Date().toISOString(),
};

export function createFixedClock(iso: string): Clock {
  return {
    nowIso: () => iso,
  };
}
