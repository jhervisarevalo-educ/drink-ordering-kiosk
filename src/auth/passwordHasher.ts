// src/auth/passwordHasher.ts
import { err, ok, type Result } from '../shared/types/result';

// PBKDF2(Password-Based Key Derivation Function 2)- crypto algorithm that 
//        derives secure keys from password to resist brute-force and rainbow
//        table attack 
// HMAC(Hash-based Message Authentication Code) - crypto technique uses a hash 
//        function and a shared secret key to verify both data integrity (the 
//        message wasn't altered) and authenticity (it came from someone who 
//        has the key)
// SHA-256(Secure Hash Algorithm 256-bit) - crypto hash function that turns any 
//        data input into a fixed 256-bit(64-character hexadecimal) digital
//        fingerprint
// Salt - random data added to a password before key derivation to ensure the 
//        same password produces different derived keys and to protect against 
//        precomputed attacks

/**
 * OWASP recommended minimum for PBKDF2-HMAC-SHA-256 (600,000 iterations).
 * Stored per user in staff_users.kdf_iterations so it can be tuned later
 * without breaking existing accounts.
 */
export const DEFAULT_KDF_ITERATIONS = 600_000;
export const SALT_BYTES = 16; // 128-bit random salt
export const KEY_BITS = 256;  // 256-bit derived key (32 bytes)

export const CRYPTO_UNAVAILABLE_MESSAGE = 'Open the app on localhost or HTTPS.';

export interface HashedPassword {
    hash: string;       // base64-encoded derived key
    salt: string;       // base64-encoded random salt
    iterations: number; // PBKDF2 iteration count used
}

// -------------------------------
//      Boilerplate helpers
// -------------------------------

/** Encode raw bytes to a base64 string without Node-only Buffer APIs. */
export function bytesToBase64(bytes: Uint8Array): string {
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

/** Decode a base64 string into a Uint8Array backed by a concrete ArrayBuffer. */
export function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

/**
 * Returns Web Crypto only when both subtle (secure context: localhost/HTTPS)
 * and getRandomValues are available.
 */
function getWebCrypto(): Crypto | null {
    const c = globalThis.crypto;
    if (!c || !c.subtle || typeof c.getRandomValues !== 'function') {
        return null;
    }
    return c;
}

// ---------------------------------------------------------------------------
// Core crypto logic
// ---------------------------------------------------------------------------

/**
 * Constant-time byte array comparison.
 * Prevents leaking which byte mismatched first via early-return timing.
 */
export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
    if(a.length !== b.length) {
        return false;
    }
 
    let diff = 0;
    for(let i = 0; i < a.length; i++) {
        const identical = a[i] ^ b[i]; // if a and b is identical, result is 0
        diff |= identical; // accumulates every differences found in loop
        // example:
        // 0: a[5][0101] ^ b[5][0101] = 0[0000] | diff[0] = 0 match
        // 1: a[3][0011] ^ b[7][0111] = 4[0100] | diff[0] = 4 mismatch 
        // 2: a[9][1001] ^ b[9][1001] = 0[0000] | diff[4] = 4 match but diff stay 4
        // 3: a[2][0010] ^ b[5][0101] = 7[0111] | diff[4] = 7 mismatch
    }
    return diff === 0;
}

/**
 * Derive a 256-bit key from password + salt using PBKDF2-HMAC-SHA-256.
 */
async function deriveKeyBytes(
    subtle: SubtleCrypto,
    password: string,
    salt: Uint8Array<ArrayBuffer>,
    iterations: number,
): Promise<Uint8Array<ArrayBuffer>> {
    const passwordBytes = new TextEncoder().encode(password);

    const baseKey = await subtle.importKey(
        'raw', passwordBytes, 'PBKDF2', false, ['deriveBits']
    );

    const bits = await subtle.deriveBits(
        { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
        baseKey,
        KEY_BITS,
    );

    return new Uint8Array(bits);
}

/**
 * Hash a plaintext password with a fresh random salt.
 * Returns CRYPTO_UNAVAILABLE if Web Crypto subtle is missing (non-secure context).
 */
export async function hashPassword(
    password: string,
    iterations: number = DEFAULT_KDF_ITERATIONS,
): Promise<Result<HashedPassword>> {
    const cryptoApi = getWebCrypto();

    if(cryptoApi === null) {
        return err('CRYPTO_UNAVAILABLE', CRYPTO_UNAVAILABLE_MESSAGE);
    }

    // generate new salt
    const salt = new Uint8Array(SALT_BYTES);
    cryptoApi.getRandomValues(salt);

    // derive the key bytes 
    const derived = await deriveKeyBytes(cryptoApi.subtle, password, salt, iterations);

    return ok({ 
      hash: bytesToBase64(derived),
      salt: bytesToBase64(salt), 
      iterations, 
    });
}

/**
 * Verify a candidate password against a stored { hash, salt, iterations } record.
 * Always uses `stored.iterations` (never DEFAULT_KDF_ITERATIONS) so old accounts
 * keep working even if the default iteration count changes later.
 */
export async function verifyPassword(
    password: string,
    stored: HashedPassword,
): Promise<Result<boolean>> {
    const cryptoApi = getWebCrypto();
    if(cryptoApi === null) {
        return err('CRYPTO_UNAVAILABLE', CRYPTO_UNAVAILABLE_MESSAGE);
    }

    let expectedBytes: Uint8Array<ArrayBuffer>;
    let saltBytes:     Uint8Array<ArrayBuffer>;
    try {
        expectedBytes = base64ToBytes(stored.hash);
        saltBytes     = base64ToBytes(stored.salt);
    } catch {
        return ok(false);
    }

    if (!Number.isInteger(stored.iterations) || stored.iterations <= 0) {
        return ok(false);
    }
  
    const candidateBytes = await deriveKeyBytes(
        cryptoApi.subtle, 
        password, 
        saltBytes, 
        stored.iterations
    );

    return ok(constantTimeEqual(candidateBytes, expectedBytes));
}
