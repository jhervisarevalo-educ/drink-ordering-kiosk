// src/domain/orderDfa.ts
import type { OrderState, OrderEvent } from '../shared/types/order';

export const INITIAL_STATE: OrderState = 'ORDERING';

// a missing entry means "not allowed, stay in the same state"
const TRANSITION: Record<OrderState, Partial<Record<OrderEvent, OrderState>>> = {
  ORDERING:  { confirm: 'PREPARING', cancel: 'CANCELLED' },
  PREPARING: { approve: 'READY',     cancel: 'CANCELLED' },
  READY:     { collect: 'PICKED_UP' },
  PICKED_UP: {},
  CANCELLED: {},
};

export function step(s: OrderState, e: OrderEvent):
 | { ok: true;  from: OrderState; event: OrderEvent; to: OrderState }
 | { ok: false; from: OrderState; event: OrderEvent } {
  const to = TRANSITION[s][e];
  if(to === undefined) {
    return { ok: false, from: s, event: e};
  }
  return { ok: true, from: s, event: e, to };
}

export function allowedEvents(s: OrderState): OrderEvent[] {
  return Object.keys(TRANSITION[s]) as OrderEvent[];
}

export function isAccepting(s: OrderState): boolean {
  return s === 'PICKED_UP';
}
