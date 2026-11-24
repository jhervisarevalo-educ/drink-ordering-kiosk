// src/domain/orderDfa.test.ts
import { describe, it, test, expect } from 'vitest';
import { INITIAL_STATE, step, allowedEvents, isAccepting } from './orderDfa';
import type { OrderState, OrderEvent } from '../shared/types/order';

// Expected Automaton, not imported
const STATES: OrderState[] = ['ORDERING', 'PREPARING', 'READY', 'PICKED_UP', 'CANCELLED'];
const EVENTS: OrderEvent[] = ['confirm', 'approve', 'collect', 'cancel'];

const EXPECTED: Record<OrderState, Record<OrderEvent, OrderState | null>> = {
  ORDERING:  { confirm: 'PREPARING', approve: null,    collect: null,        cancel: 'CANCELLED' },
  PREPARING: { confirm: null,        approve: 'READY', collect: null,        cancel: 'CANCELLED' },
  READY:     { confirm: null,        approve: null,    collect: 'PICKED_UP', cancel: null        },
  PICKED_UP: { confirm: null,        approve: null,    collect: null,        cancel: null        },
  CANCELLED: { confirm: null,        approve: null,    collect: null,        cancel: null        },
};
type Pair = [OrderState, OrderEvent];

const ALL_PAIRS: Pair[] = STATES.flatMap((s) => EVENTS.map((e): Pair => [s, e]));

const VALID: [OrderState, OrderEvent, OrderState][] = ALL_PAIRS
  .filter(([s, e]) => EXPECTED[s][e] !== null)
  .map(([s, e]): [OrderState, OrderEvent, OrderState] => [s, e, EXPECTED[s][e]!, ]);

const INVALID: Pair[] = ALL_PAIRS.filter(
  ([s, e]) => EXPECTED[s][e] === null
);

/** Feed a sequence of events from `start`; stops at the first rejection. */
function run(start: OrderState, events: OrderEvent[]) {
  let state = start;
  for(const e of events) {
    const result = step(state, e);
    if(!result.ok) {
      return { ok: false as const, state, rejectedAt: e };
    }
    state = result.to;
  }
  return { ok: true as const, state };
}

describe('test data sanity', () => {
  test('the matrix covers all 20 pairs: 5 valid, 15 invalid', () => {
    expect(ALL_PAIRS).toHaveLength(20);
    expect(VALID).toHaveLength(5);
    expect(INVALID).toHaveLength(15);
  });
});

describe('D-01 initial state', () => {
  test('starts at ORDERING and is not accepting', () => {
    expect(INITIAL_STATE).toBe('ORDERING');
    expect(isAccepting(INITIAL_STATE)).toBe(false);
  });
});

describe('D-02 valid transitions', () => {
  it.each(VALID)('%s + %s -> %s', (state, event, next) => {
    expect(step(state, event)).toEqual({ 
      ok: true, 
      from: state, 
      event, 
      to: next 
    });
  });
});

describe('D-03 invalid transitions (15 remaining pairs)', () => {
  it.each(INVALID)('%s + %s is rejected', (state, event) => {
    expect(step(state, event)).toStrictEqual({ ok: false, from: state, event });
  });
});

describe('D-04 happy path and accepting state', () => {
  test('confirm -> approve -> collect ends in PICKED_UP', () => {
    const r = run(INITIAL_STATE, ['confirm', 'approve', 'collect']);
    expect(r).toEqual({ ok: true, state: 'PICKED_UP' });
  });

  it.each(STATES)('isAccepting(%s) matches (state === PICKED_UP)', (state) => {
    expect(isAccepting(state)).toBe(state === 'PICKED_UP');
  });
});

describe('D-05 cancel from ORDERING and PREPARING', () => {
  it.each<OrderState>(['ORDERING', 'PREPARING'])('%s + cancel -> CANCELLED', (s) => {
    const r = step(s, 'cancel');
    expect(r.ok && r.to).toBe('CANCELLED');
    expect(isAccepting('CANCELLED')).toBe(false);
  });
});

describe('D-06 cancel from READY', () => {
  it('is rejected', () => {
    expect(step('READY', 'cancel')).toEqual({ ok: false, from: 'READY', event: 'cancel' });
  });
});

describe('D-07 skipping stages', () => {
  it.each<Pair>([
    ['ORDERING', 'approve'],
    ['ORDERING', 'collect'],
    ['PREPARING', 'collect'],
  ])('%s + %s is rejected', (s, e) => {
    expect(step(s, e).ok).toBe(false);
  });

  it('a skipped sequence stops at the first illegal event', () => {
    expect(run(INITIAL_STATE, ['confirm', 'collect'])).toEqual({
      ok: false, state: 'PREPARING', rejectedAt: 'collect',
    });
  });
});

describe('D-08 terminal states', () => {
  const terminals: OrderState[] = ['PICKED_UP', 'CANCELLED'];
  const cases = terminals.flatMap((s) => EVENTS.map((e): Pair => [s, e]));

  it.each(cases)('%s + %s is rejected', (s, e) => {
    expect(step(s, e).ok).toBe(false);
  });

  it.each(terminals)('%s has no allowed events', (s) => {
    expect(allowedEvents(s)).toEqual([]);
  });
});

describe('D-09 allowedEvents', () => {
  it.each(STATES)('matches the matrix for %s', (s) => {
    const expected = EVENTS
      .filter((e) => EXPECTED[s][e] !== null)
      .sort();
    expect([...allowedEvents(s)].sort()).toEqual(expected);
  });

  it('agrees with step() for every pair', () => {
    for (const [s, e] of ALL_PAIRS) {
      expect(allowedEvents(s).includes(e)).toBe(step(s, e).ok);
    }
  });
});

describe('purity', () => {
  it('step gives the same answer every time and does not mutate allowedEvents output', () => {
    expect(step('ORDERING', 'confirm')).toEqual(step('ORDERING', 'confirm'));
    const a = allowedEvents('ORDERING');
    a.push('collect');
    expect(allowedEvents('ORDERING')).not.toContain('collect');
  });
});
