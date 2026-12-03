// src/shared/utils/orderCode.ts
import { isUniqueViolation, StorageError } from '../../db/errors';
import type { Order } from '../types/order';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // A-Z excluding I and O
const DIGIT_SPACE = 100_000; // 00000 .. 99999
const DEFAULT_MAX_ATTEMPTS = 20;

export const ORDER_CODE_PATTERN = /^[A-HJ-NP-Z][0-9]{5}$/;

export function isValidOrderCode(code: string): boolean {
  return ORDER_CODE_PATTERN.test(code);
}

export function generateOrderCode(random: () => number = Math.random): string {
  const letterIndex = Math.floor(random() * LETTERS.length);
  const letter = LETTERS[Math.min(letterIndex, LETTERS.length - 1)];

  const digits = Math.floor(random() * DIGIT_SPACE);
  const padded = String(Math.min(digits, DIGIT_SPACE - 1)).padStart(5, '0');

  return `${letter}${padded}`;
}

export interface UniqueDraftOptions {
  maxAttempts?: number;
  generate?: () => string;
}

export function createDraftWithUniqueCode(
  createDraft: (code: string) => Order,
  codeExists: (code: string) => boolean,
  options: UniqueDraftOptions = {},
): Order {
  const maxAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  const generate = options.generate ?? generateOrderCode;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const code = generate();

    if (codeExists(code)) {
      continue;
    }

    try {
      return createDraft(code);
    } catch (error) {
      if (isUniqueViolation(error)) {
        continue;
      }
      throw error;
    }
  }

  throw new StorageError(
    'other',
    null,
    new Error(`Could not generate a unique order code after ${maxAttempts} attempts.`),
  );
}
