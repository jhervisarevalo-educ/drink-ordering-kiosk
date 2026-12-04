// src/db/seed/staffSeed.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEMO_STAFF_CREDENTIALS } from '../../auth/authConfig';
import { verifyPassword } from '../../auth/passwordHasher';
import { createStaffRepository } from '../../data/staffRepository';
import { createFixedClock } from '../../shared/utils/clock';
import type { Db } from '../database';
import { migrate } from '../migrations';
import { closeDatabase, openDatabase } from '../sqlite';
import { seedStaffIfEmpty } from './staffSeed';

const NOW = '2026-12-04T01:00:00.000Z';
const TEST_ITERATIONS = 10_000;

let db: Db;

beforeEach(async () => {
  const opened = await openDatabase('memory');
  db = opened.db;
  migrate(db);
});

afterEach(() => {
  vi.unstubAllGlobals();
  closeDatabase();
});

describe('seedStaffIfEmpty (K9a / DB-09)', () => {
  it('seeds the demo staff account once with a real PBKDF2 hash and skips on second run', async () => {
    const first = await seedStaffIfEmpty(db, {
      clock: createFixedClock(NOW),
      iterations: TEST_ITERATIONS,
    });
    expect(first).toEqual({ ok: true, value: true });

    const repo = createStaffRepository(db);
    expect(repo.count()).toBe(1);

    const record = repo.findByUsername(DEMO_STAFF_CREDENTIALS.username);
    expect(record).not.toBeNull();
    expect(record?.role).toBe('staff');
    expect(record?.createdAt).toBe(NOW);
    expect(record?.passwordHash).not.toContain(DEMO_STAFF_CREDENTIALS.password);

    const verified = await verifyPassword(DEMO_STAFF_CREDENTIALS.password, {
      hash: record!.passwordHash,
      salt: record!.passwordSalt,
      iterations: record!.kdfIterations,
    });
    expect(verified).toEqual({ ok: true, value: true });

    // Second run must be a no-op (idempotent)
    const second = await seedStaffIfEmpty(db, {
      clock: createFixedClock(NOW),
      iterations: TEST_ITERATIONS,
    });
    expect(second).toEqual({ ok: true, value: false });
    expect(repo.count()).toBe(1);
  });

  it('returns CRYPTO_UNAVAILABLE without crashing if subtle is missing', async () => {
    vi.stubGlobal('crypto', { subtle: undefined, getRandomValues: globalThis.crypto.getRandomValues });

    const res = await seedStaffIfEmpty(db, { iterations: TEST_ITERATIONS });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe('CRYPTO_UNAVAILABLE');
    }
    expect(createStaffRepository(db).count()).toBe(0);
  });

  it('handles concurrent calls safely without UNIQUE constraint failure (React Strict Mode)', async () => {
    const [first, second] = await Promise.all([
      seedStaffIfEmpty(db, { clock: createFixedClock(NOW), iterations: TEST_ITERATIONS }),
      seedStaffIfEmpty(db, { clock: createFixedClock(NOW), iterations: TEST_ITERATIONS }),
    ]);

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    const createdCount = [first, second].filter((r) => r.ok && r.value).length;
    expect(createdCount).toBe(1);
    expect(createStaffRepository(db).count()).toBe(1);
  });
});
