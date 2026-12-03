// src/auth/authConfig.ts
import { CRYPTO_UNAVAILABLE_MESSAGE } from './passwordHasher';

export const STAFF_ROLE = 'staff' as const;

/**
 * Clearly labeled as demonstration values for a local classroom kiosk 
 * NOT production security credentials.
 */
export const DEMO_STAFF_CREDENTIALS = {
    username: 'kitchen',
    password: 'kitchen-demo-2026',
    role:      STAFF_ROLE,
} as const;

/**
 * Note: wrong password and unknown username intentionally share the exact same message.
 */
export const AUTH_ERROR_MESSAGES = {
  invalid:           'Incorrect username or password.',
  forbidden:         'This account cannot use the Kitchen.',
  cryptoUnavailable: CRYPTO_UNAVAILABLE_MESSAGE,
} as const;
