// src/auth/RequireStaff.test.ts
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ServicesContext } from '../app/serviceContext';
import type { AppServices } from '../app/services';
import type { AuthService } from '../shared/contracts/services';
import { createMockAuthService } from './mock/mockAuthService';
import { RequireStaff } from './RequireStaff';
import {
  createBrowserSessionStore,
  createMemorySessionStore,
  DEFAULT_SESSION_STORAGE_KEY,
} from './session';

function renderGuarded(authService: AuthService): string {
  const services = { authService } as AppServices;
  return renderToStaticMarkup(
    createElement(
      ServicesContext.Provider,
      { value: services },
      createElement(
        MemoryRouter,
        { initialEntries: ['/kitchen'] },
        createElement(
          RequireStaff,
          null,
          createElement('div', null, 'SECRET_KITCHEN_BOARD'),
        ),
      ),
    ),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('RequireStaff route guard (AU-05, AU-06, AU-09)', () => {
  it('AU-05: blocks protected content and clears session when unauthenticated', () => {
    const logout = vi.fn();
    const authService: AuthService = {
      login: vi.fn(),
      logout,
      getSession: () => null,
      isStaff: () => false,
    };

    const html = renderGuarded(authService);
    expect(html).not.toContain('SECRET_KITCHEN_BOARD');
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('AU-06: allows authenticated staff, then blocks again after logout()', async () => {
    const authService = createMockAuthService();

    const loginRes = await authService.login('kitchen', 'kitchen-demo-2026');
    expect(loginRes.ok).toBe(true);
    expect(renderGuarded(authService)).toContain('SECRET_KITCHEN_BOARD');

    authService.logout();
    expect(renderGuarded(authService)).not.toContain('SECRET_KITCHEN_BOARD');
  });

  it('AU-09: clears a tampered session when isStaff() rejects it against SQLite', () => {
    const store = createMemorySessionStore({
      userId: 99,
      username: 'guest',
      role: 'staff',
      issuedAt: '2026-12-04T10:00:00.000Z',
    });

    const authService: AuthService = {
      login: vi.fn(),
      logout: () => store.clear(),
      getSession: () => store.read(),
      // Simulates SQLite re-check finding role !== 'staff'
      isStaff: () => false,
    };

    const html = renderGuarded(authService);
    expect(html).not.toContain('SECRET_KITCHEN_BOARD');
    expect(store.read()).toBeNull();
  });
});

describe('sessionStorage SessionStore', () => {
  it('round-trips valid sessions and ignores malformed JSON safely', () => {
    const backing = new Map<string, string>();
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => backing.get(k) ?? null,
      setItem: (k: string, v: string) => {
        backing.set(k, v);
      },
      removeItem: (k: string) => {
        backing.delete(k);
      },
    });

    const store = createBrowserSessionStore();
    expect(store.read()).toBeNull();

    const session = {
      userId: 1,
      username: 'kitchen',
      role: 'staff',
      issuedAt: '2026-12-04T10:00:00.000Z',
    };
    store.write(session);
    expect(store.read()).toEqual(session);

    // Corrupted JSON or wrong shape returns null without throwing
    backing.set(DEFAULT_SESSION_STORAGE_KEY, '{broken json');
    expect(store.read()).toBeNull();

    backing.set(DEFAULT_SESSION_STORAGE_KEY, JSON.stringify({ userId: 'not-a-number' }));
    expect(store.read()).toBeNull();

    store.clear();
    expect(backing.has(DEFAULT_SESSION_STORAGE_KEY)).toBe(false);
  });
});
