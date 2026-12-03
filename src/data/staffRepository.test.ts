// src/data/staffRepository.test.ts
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../db/database';
import { isUniqueViolation } from '../db/errors';
import { migrate } from '../db/migrations';
import { closeDatabase, openDatabase } from '../db/sqlite';
import { createStaffRepository } from './staffRepository';

const NOW = '2026-12-04T00:00:00.000Z';

let db: Db;

beforeEach(async () => {
  const opened = await openDatabase('memory');
  db = opened.db;
  migrate(db);
});

afterEach(() => {
  closeDatabase();
});

describe('StaffRepository (SQLite)', () => {
  it('starts empty and returns null for unknown username', () => {
    const repo = createStaffRepository(db);
    expect(repo.count()).toBe(0);
    expect(repo.findByUsername('nobody')).toBeNull();
  });

  it('creates a staff user and finds it case-insensitively', () => {
    const repo = createStaffRepository(db);
    repo.create({
      username:     'Kitchen',
      passwordHash: 'hash_abc',
      passwordSalt: 'salt_xyz',
      kdfIterations: 10_000,
      role:         'staff',
      createdAt:     NOW,
    });

    expect(repo.count()).toBe(1);

    const found = repo.findByUsername('kitchen');
    expect(found).toEqual({
      id: 1,
      username:     'Kitchen',
      passwordHash: 'hash_abc',
      passwordSalt: 'salt_xyz',
      kdfIterations: 10_000,
      role:         'staff',
      createdAt:     NOW,
    });

    expect(repo.findByUsername('KITCHEN')?.id).toBe(1);
  });

  it('throws a UNIQUE StorageError on duplicate usernames (case-insensitive)', () => {
    const repo = createStaffRepository(db);
    repo.create({
      username:     'kitchen',
      passwordHash: 'h1',
      passwordSalt: 's1',
      kdfIterations: 10_000,
      role:         'staff',
      createdAt:     NOW,
    });

    let caught: unknown = null;
    try {
      repo.create({
        username:     'KITCHEN',
        passwordHash: 'h2',
        passwordSalt: 's2',
        kdfIterations: 10_000,
        role:         'staff',
        createdAt:     NOW,
      });
    } catch (e) {
      caught = e;
    }

    expect(isUniqueViolation(caught)).toBe(true);
  });

  it('allows creating non-staff roles (no CHECK constraint, needed for AU-04/AU-09)', () => {
    const repo = createStaffRepository(db);
    repo.create({
      username:     'viewer',
      passwordHash: 'h',
      passwordSalt: 's',
      kdfIterations: 10_000,
      role:         'customer',
      createdAt:     NOW,
    });

    expect(repo.findByUsername('viewer')?.role).toBe('customer');
  });
});
