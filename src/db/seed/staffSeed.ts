// src/db/seed/staffSeed.ts
import { DEMO_STAFF_CREDENTIALS } from '../../auth/authConfig';
import { DEFAULT_KDF_ITERATIONS, hashPassword } from '../../auth/passwordHasher';
import { createStaffRepository } from '../../data/staffRepository';
import type { Db } from '../database';
import { ok, type Result } from '../../shared/types/result';
import { systemClock, type Clock } from '../../shared/utils/clock';

export interface SeedStaffOptions {
    clock?: Clock;
    iterations?: number;
}

/**
 * Seeds the demonstration staff account if `staff_users` is empty.
 *
 * Uses the real `passwordHasher` (PBKDF2) — never stores plaintext passwords.
 *
 * @returns
 * - `ok(true)` if the demo staff account was created.
 * - `ok(false)` if `staff_users` already had at least one account (idempotent no-op).
 * - `err('CRYPTO_UNAVAILABLE', ...)` if Web Crypto SubtleCrypto is unavailable.
 */
export async function seedStaffIfEmpty(db: Db, options: SeedStaffOptions = {})
    : Promise<Result<boolean>> 
{
    const staffRepo  = createStaffRepository(db);
    const clock      = options.clock      ?? systemClock;
    const iterations = options.iterations ?? DEFAULT_KDF_ITERATIONS;

    if(staffRepo.count() > 0) // if seeded already, don't do it again bruh 😭🥀
        return ok(false);

    const hashed = await hashPassword(DEMO_STAFF_CREDENTIALS.password, iterations);

    if(!hashed.ok)
        return hashed;

    return db.transaction(() => {
        // Re-check after async PBKDF2 yield (guards concurrent React Strict Mode startup)
        if(staffRepo.count() > 0)
            return ok(false);

        staffRepo.create({
            username:      DEMO_STAFF_CREDENTIALS.username,
            passwordHash:  hashed.value.hash, 
            passwordSalt:  hashed.value.salt,
            kdfIterations: hashed.value.iterations,
            role:          DEMO_STAFF_CREDENTIALS.role, 
            createdAt:     clock.nowIso(),
        });

        return ok(true);
    });
}
