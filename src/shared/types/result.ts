// src/shared/types/result.ts
export type AppErrorCode = 
  | 'NOT_ALLOWED'  | 'NOT_FOUND' | 'EMPTY_CART' | 'ITEMS_INCOMPLETE' | 'INVALID_INPUT'
  | 'AUTH_INVALID' | 'AUTH_FORBIDDEN' | 'CRYPTO_UNAVAILABLE' | 'STORAGE_ERROR';

export interface AppError {
  code:    AppErrorCode;
  message: string;
}

export type Result<T> = { ok: true; value: T; } | { ok: false; error: AppError; };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const err = (code: AppErrorCode, message: string): Result<never> => ({
  ok:    false,
  error: { code, message },
});
