// src/shared/utils/orderCode.test.ts
import { describe, expect, it } from 'vitest';
import { SQLITE_CONSTRAINT_UNIQUE, StorageError } from '../../db/errors';
import type { Order } from '../types/order';
import {
  createDraftWithUniqueCode,
  generateOrderCode,
  isValidOrderCode,
} from './orderCode';

function makeOrder(code: string): Order {
  return {
    id: 1,
    code,
    status: 'ORDERING',
    lines: [],
    totalCents: 0,
    createdAt: '2026-12-03T10:00:00.000Z',
    confirmedAt: null,
    readyAt: null,
    pickedUpAt: null,
    cancelledAt: null,
  };
}

describe('CU-11 order code format', () => {
  it('generates letter (A-Z excluding I and O) + 5 zero-padded digits', () => {
    for (let i = 0; i < 200; i++) {
      const code = generateOrderCode();
      expect(isValidOrderCode(code)).toBe(true);
      expect(code[0]).not.toBe('I');
      expect(code[0]).not.toBe('O');
    }
  });

  it('handles lower and upper random bounds cleanly', () => {
    expect(generateOrderCode(() => 0)).toBe('A00000');
    expect(generateOrderCode(() => 0.9999999)).toBe('Z99999');
  });

  it('validates legal and illegal order codes', () => {
    expect(isValidOrderCode('J34902')).toBe(true);
    expect(isValidOrderCode('I12345')).toBe(false);
    expect(isValidOrderCode('O12345')).toBe(false);
    expect(isValidOrderCode('J1234')).toBe(false);
    expect(isValidOrderCode('j12345')).toBe(false);
  });
});

describe('CU-11 collision retries', () => {
  it('retries when codeExists reports a collision', () => {
    const queue = ['J34902', 'J34902', 'K53923'];
    let index = 0;

    const order = createDraftWithUniqueCode(
      (code) => makeOrder(code),
      (code) => code === 'J34902',
      { generate: () => queue[index++] },
    );

    expect(order.code).toBe('K53923');
    expect(index).toBe(3);
  });

  it('retries when createDraft throws a UNIQUE constraint StorageError', () => {
    const queue = ['G12094', 'G35396'];
    let index = 0;
    let calls = 0;

    const order = createDraftWithUniqueCode(
      (code) => {
        calls++;
        if (code === 'G12094') {
          throw new StorageError('constraint', SQLITE_CONSTRAINT_UNIQUE);
        }
        return makeOrder(code);
      },
      () => false,
      { generate: () => queue[index++] },
    );

    expect(order.code).toBe('G35396');
    expect(calls).toBe(2);
  });

  it('rethrows non-unique errors immediately without retrying', () => {
    let calls = 0;
    const fatal = new StorageError('full', 13);

    expect(() =>
      createDraftWithUniqueCode(
        () => {
          calls++;
          throw fatal;
        },
        () => false,
        { generate: () => 'A00001' },
      ),
    ).toThrow(fatal);

    expect(calls).toBe(1);
  });

  it('throws StorageError after exceeding maxAttempts', () => {
    expect(() =>
      createDraftWithUniqueCode(
        (code) => makeOrder(code),
        () => true,
        { maxAttempts: 3, generate: () => 'A00001' },
      ),
    ).toThrow(StorageError);
  });
});
