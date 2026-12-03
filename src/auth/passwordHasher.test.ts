// src/auth/passwordHasher.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CRYPTO_UNAVAILABLE_MESSAGE,
  DEFAULT_KDF_ITERATIONS,
  base64ToBytes,
  bytesToBase64,
  constantTimeEqual,
  hashPassword,
  verifyPassword,
} from './passwordHasher';

// Fast iteration count for unit tests; the benchmark test below tests DEFAULT_KDF_ITERATIONS.
const TEST_ITERATIONS = 10_000;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('base64 helpers', () => {
  it('round-trips arbitrary bytes cleanly', () => {
    const input = new Uint8Array([0, 1, 127, 128, 254, 255]);
    const decoded = base64ToBytes(bytesToBase64(input));
    expect(Array.from(decoded)).toEqual(Array.from(input));
  });
});

describe('constantTimeEqual', () => {
  it('returns true for identical byte arrays', () => {
    expect(constantTimeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3]))).toBe(true);
    expect(constantTimeEqual(new Uint8Array([]), new Uint8Array([]))).toBe(true);
  });

  it('returns false when any single bit differs', () => {
    expect(constantTimeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 2]))).toBe(false);
    expect(constantTimeEqual(new Uint8Array([0, 2, 3]), new Uint8Array([1, 2, 3]))).toBe(false);
  });

  it('returns false when lengths differ', () => {
    expect(constantTimeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2, 3]))).toBe(false);
  });
});

describe('hashPassword & verifyPassword (AU-07)', () => {
  it('verifies a matching password and rejects a wrong password', async () => {
    const hashed = await hashPassword('kitchen-demo-2026', TEST_ITERATIONS);
    expect(hashed.ok).toBe(true);
    if (!hashed.ok) return;

    // Never stores plaintext
    expect(hashed.value.hash).not.toContain('kitchen-demo-2026');
    expect(hashed.value.iterations).toBe(TEST_ITERATIONS);
    expect(base64ToBytes(hashed.value.salt)).toHaveLength(16);
    expect(base64ToBytes(hashed.value.hash)).toHaveLength(32);

    const good = await verifyPassword('kitchen-demo-2026', hashed.value);
    expect(good).toEqual({ ok: true, value: true });

    const wrong = await verifyPassword('wrong-password', hashed.value);
    expect(wrong).toEqual({ ok: true, value: false });
  });

  it('produces different salts and hashes for the same password', async () => {
    const first = await hashPassword('same-secret', TEST_ITERATIONS);
    const second = await hashPassword('same-secret', TEST_ITERATIONS);
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;

    expect(first.value.salt).not.toBe(second.value.salt);
    expect(first.value.hash).not.toBe(second.value.hash);

    expect(await verifyPassword('same-secret', first.value)).toEqual({ ok: true, value: true });
    expect(await verifyPassword('same-secret', second.value)).toEqual({ ok: true, value: true });
  });

  it('handles unicode passwords and empty strings', async () => {
    const unicode = await hashPassword('kape-☕-2026', TEST_ITERATIONS);
    expect(unicode.ok).toBe(true);
    if (!unicode.ok) return;
    expect(await verifyPassword('kape-☕-2026', unicode.value)).toEqual({ ok: true, value: true });

    const empty = await hashPassword('', TEST_ITERATIONS);
    expect(empty.ok).toBe(true);
    if (!empty.ok) return;
    expect(await verifyPassword('', empty.value)).toEqual({ ok: true, value: true });
    expect(await verifyPassword('a', empty.value)).toEqual({ ok: true, value: false });
  });

  it('respects stored.iterations even when different from default', async () => {
    const customIterations = 5_000;
    const hashed = await hashPassword('legacy-pass', customIterations);
    expect(hashed.ok).toBe(true);
    if (!hashed.ok) return;

    expect(await verifyPassword('legacy-pass', hashed.value)).toEqual({ ok: true, value: true });
    // Mismatched iteration count must fail verification
    expect(
      await verifyPassword('legacy-pass', { ...hashed.value, iterations: customIterations + 1 }),
    ).toEqual({ ok: true, value: false });
  });

  it('returns ok(false) when stored hash or salt is corrupted', async () => {
    const hashed = await hashPassword('valid-pass', TEST_ITERATIONS);
    expect(hashed.ok).toBe(true);
    if (!hashed.ok) return;

    const badBase64 = await verifyPassword('valid-pass', {
      ...hashed.value,
      hash: '!!!not-valid-base64!!!',
    });
    expect(badBase64).toEqual({ ok: true, value: false });

    const tamperedSalt = await verifyPassword('valid-pass', {
      ...hashed.value,
      salt: bytesToBase64(new Uint8Array(16)),
    });
    expect(tamperedSalt).toEqual({ ok: true, value: false });
  });
});

describe('missing crypto.subtle handling (AU-08)', () => {
  it('returns CRYPTO_UNAVAILABLE instead of throwing when subtle is missing', async () => {
    vi.stubGlobal('crypto', { subtle: undefined, getRandomValues: globalThis.crypto.getRandomValues });

    const hashRes = await hashPassword('kitchen-demo-2026', TEST_ITERATIONS);
    expect(hashRes).toEqual({
      ok: false,
      error: { code: 'CRYPTO_UNAVAILABLE', message: CRYPTO_UNAVAILABLE_MESSAGE },
    });

    const verifyRes = await verifyPassword('kitchen-demo-2026', {
      hash: bytesToBase64(new Uint8Array(32)),
      salt: bytesToBase64(new Uint8Array(16)),
      iterations: TEST_ITERATIONS,
    });
    expect(verifyRes).toEqual({
      ok: false,
      error: { code: 'CRYPTO_UNAVAILABLE', message: CRYPTO_UNAVAILABLE_MESSAGE },
    });
  });
});

describe('iteration timing benchmark (T-08)', () => {
  it(`hashes at DEFAULT_KDF_ITERATIONS (${DEFAULT_KDF_ITERATIONS}) and logs elapsed ms`, async () => {
    const start = performance.now();
    const res = await hashPassword('kitchen-demo-2026');
    const elapsedMs = Math.round(performance.now() - start);

    expect(res.ok).toBe(true);
    // Printed so we can record the real measurement in docs/DECISIONS.md
    console.log(`[K1 benchmark] PBKDF2-HMAC-SHA-256 @ ${DEFAULT_KDF_ITERATIONS} iterations: ${elapsedMs} ms`);
  });
});
