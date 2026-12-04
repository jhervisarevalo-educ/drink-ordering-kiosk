// src/app/bootstrap.test.ts
import { afterEach, describe, expect, it } from 'vitest';
import { StorageError } from '../db/errors';
import { closeDatabase } from '../db/sqlite';
import { bootstrap } from './bootstrap';
import { createMockServices } from './services';

afterEach(() => {
  closeDatabase();
});

describe('F8 bootstrap startup and storage failure handling', () => {
  it('opens SQLite, runs migrations, seeds menu, and returns real services', async () => {
    const res = await bootstrap({ storageMode: 'memory' });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.mode).toBe('memory');
      expect(res.persistenceOk).toBe(true);
      expect(res.services.menuRepo.listCategories()).toHaveLength(7);
      const login = await res.services.authService.login('kitchen', 'kitchen-demo-2026');
      expect(login.ok).toBe(true);
      expect(res.services.kitchenService.listTickets(6)).toEqual([]);
    }
  });

  it('provides isolated in-memory fixture services for the /mockUp route', () => {
    const services = createMockServices({ startLoggedIn: true });

    expect(services.menuRepo.listCategories()).toHaveLength(7);
    expect(services.authService.isStaff()).toBe(true);
    const board = services.customerOrderService.getStatusBoard();
    expect(board.preparing.length).toBeGreaterThan(0);
    expect(board.nowServing.length).toBeGreaterThan(0);
  });

  it('DB-12: maps simulated storage failure into a typed StorageError failure result', async () => {
    const res = await bootstrap({
      openDb: async () => {
        const quotaErr = new Error('Quota exceeded');
        quotaErr.name = 'QuotaExceededError';
        throw quotaErr;
      },
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toBeInstanceOf(StorageError);
      expect(res.error.kind).toBe('full');
    }
  });

  it('maps unavailable storage errors cleanly for FatalErrorScreen', async () => {
    const res = await bootstrap({
      openDb: async () => {
        throw new StorageError('unavailable', 10);
      },
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.kind).toBe('unavailable');
    }
  });
});
