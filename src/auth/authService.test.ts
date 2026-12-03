// src/auth/authService.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createStaffRepository } from '../data/staffRepository';
import type { Db } from '../db/database';
import { migrate } from '../db/migrations';
import { closeDatabase, openDatabase } from '../db/sqlite';
import { createFixedClock } from '../shared/utils/clock';
import { AUTH_ERROR_MESSAGES, STAFF_ROLE } from './authConfig';
import { createAuthService } from './authService';
import { hashPassword } from './passwordHasher';
import { createMemorySessionStore } from './session';

const NOW = '2026-12-04T01:00:00.000Z';
const TEST_ITERATIONS = 10_000;

let db: Db;

async function createUser(username: string, password: string, role: string): Promise<void> {
  const hashed = await hashPassword(password, TEST_ITERATIONS);
  if (!hashed.ok) throw new Error('Test setup failed: crypto unavailable');
  createStaffRepository(db).create({
    username,
    passwordHash: hashed.value.hash,
    passwordSalt: hashed.value.salt,
    kdfIterations: hashed.value.iterations,
    role,
    createdAt: NOW,
  });
}

beforeEach(async () => {
  const opened = await openDatabase('memory');
  db = opened.db;
  migrate(db);
});

afterEach(() => {
  vi.unstubAllGlobals();
  closeDatabase();
});

describe('AuthService (AU-01 .. AU-09)', () => {
  it('AU-01: valid staff credentials log in and create a session', async () => {
    await createUser('kitchen', 'kitchen-demo-2026', STAFF_ROLE);
    const sessionStore = createMemorySessionStore();
    const auth = createAuthService({
      staffRepo: createStaffRepository(db),
      sessionStore,
      clock: createFixedClock(NOW),
    });

    const res = await auth.login('  KITCHEN  ', 'kitchen-demo-2026');
    expect(res).toEqual({
      ok: true,
      value: {
        userId: 1,
        username: 'kitchen',
        role: STAFF_ROLE,
        issuedAt: NOW,
      },
    });
    expect(auth.getSession()).toEqual(res.ok ? res.value : null);
    expect(auth.isStaff()).toBe(true);
  });

  it('AU-02 & AU-03: wrong password and unknown username return the EXACT same AUTH_INVALID error', async () => {
    await createUser('kitchen', 'kitchen-demo-2026', STAFF_ROLE);
    const auth = createAuthService({
      staffRepo: createStaffRepository(db),
      sessionStore: createMemorySessionStore(),
    });

    const wrongPass = await auth.login('kitchen', 'not-the-password');
    const unknownUser = await auth.login('does-not-exist', 'kitchen-demo-2026');

    expect(wrongPass).toEqual({
      ok: false,
      error: { code: 'AUTH_INVALID', message: AUTH_ERROR_MESSAGES.invalid },
    });
    expect(unknownUser).toEqual(wrongPass);
    expect(auth.getSession()).toBeNull();
    expect(auth.isStaff()).toBe(false);
  });

  it('AU-04: valid credentials with a non-staff role are denied with AUTH_FORBIDDEN', async () => {
    await createUser('cashier', 'valid-pass', 'viewer');
    const auth = createAuthService({
      staffRepo: createStaffRepository(db),
      sessionStore: createMemorySessionStore(),
    });

    const res = await auth.login('cashier', 'valid-pass');
    expect(res).toEqual({
      ok: false,
      error: { code: 'AUTH_FORBIDDEN', message: AUTH_ERROR_MESSAGES.forbidden },
    });
    expect(auth.getSession()).toBeNull();
    expect(auth.isStaff()).toBe(false);
  });

  it('AU-06 (service): logout clears session and revokes isStaff()', async () => {
    await createUser('kitchen', 'kitchen-demo-2026', STAFF_ROLE);
    const auth = createAuthService({
      staffRepo: createStaffRepository(db),
      sessionStore: createMemorySessionStore(),
    });

    const res = await auth.login('kitchen', 'kitchen-demo-2026');
    expect(res.ok).toBe(true);
    expect(auth.isStaff()).toBe(true);

    auth.logout();
    expect(auth.getSession()).toBeNull();
    expect(auth.isStaff()).toBe(false);
  });

  it('AU-07 (DB): database never stores plaintext password', async () => {
    await createUser('kitchen', 'kitchen-demo-2026', STAFF_ROLE);
    const row = db.one<{ password_hash: string; password_salt: string }>(
      'SELECT password_hash, password_salt FROM staff_users WHERE username = ?;',
      ['kitchen'],
    );
    expect(row).not.toBeNull();
    expect(row?.password_hash).not.toContain('kitchen-demo-2026');
    expect(row?.password_salt).not.toContain('kitchen-demo-2026');
  });

  it('AU-08: missing crypto.subtle returns CRYPTO_UNAVAILABLE instead of crashing', async () => {
    await createUser('kitchen', 'kitchen-demo-2026', STAFF_ROLE);
    vi.stubGlobal('crypto', { subtle: undefined, getRandomValues: globalThis.crypto.getRandomValues });

    const auth = createAuthService({
      staffRepo: createStaffRepository(db),
      sessionStore: createMemorySessionStore(),
    });

    const res = await auth.login('kitchen', 'kitchen-demo-2026');
    expect(res).toEqual({
      ok: false,
      error: {
        code: 'CRYPTO_UNAVAILABLE',
        message: AUTH_ERROR_MESSAGES.cryptoUnavailable,
      },
    });
  });

  it('AU-09: tampered sessionStorage role is rejected because isStaff() re-checks SQLite', async () => {
    await createUser('guest_user', 'secret', 'customer');
    const staffRepo = createStaffRepository(db);
    const dbUser = staffRepo.findByUsername('guest_user');
    expect(dbUser).not.toBeNull();

    // Simulate someone editing sessionStorage to forge role: 'staff'
    const tamperedStore = createMemorySessionStore({
      userId: dbUser!.id,
      username: dbUser!.username,
      role: STAFF_ROLE,
      issuedAt: NOW,
    });

    const auth = createAuthService({ staffRepo, sessionStore: tamperedStore });
    expect(auth.getSession()?.role).toBe(STAFF_ROLE);
    expect(auth.isStaff()).toBe(false);
  });
});
