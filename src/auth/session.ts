// src/auth/session.ts
import type { Session } from '../shared/types/auth';

export const DEFAULT_SESSION_STORAGE_KEY = 'kiosk_staff_session';

export interface SessionStore {
    read():                  Session | null;
    write(session: Session): void;
    clear():                 void;
}

function isValidSession(value: unknown): value is Session {
    if (typeof value !== 'object' || value === null) 
        return false;

    const candidate = value as Record<string, unknown>;
    return (
        typeof candidate.userId   === 'number' &&
        typeof candidate.username === 'string' &&
        typeof candidate.role     === 'string' &&
        typeof candidate.issuedAt === 'string'
    );
}

/**
 * Browser sessionStorage implementation (ends when the browser tab closes,
 * or earlier when logout() calls clear()).
 */
export function createBrowserSessionStore(
  storageKey: string = DEFAULT_SESSION_STORAGE_KEY,
): SessionStore {
    const getStorage = (): Storage | null => {
        try {
            return typeof globalThis.sessionStorage !== 'undefined'
                ? globalThis.sessionStorage
                : null;
        } catch {
            return null;
        }
    };

    return {
        read(): Session | null {
            const storage = getStorage();
            if (!storage)
                return null;

            try {
                const raw = storage.getItem(storageKey);
                if (!raw) return null;
                const parsed: unknown = JSON.parse(raw);
                return isValidSession(parsed) ? parsed : null;
            } catch {
                return null;
            }
        },

        write(session: Session): void {
            const storage = getStorage();
            if (!storage) 
                return;
            try {
                storage.setItem(storageKey, JSON.stringify(session));
            } catch {
                // Ignore storage write failures in restricted contexts
            }
        },

        clear(): void {
            const storage = getStorage();
            if (!storage) 
                return;
            try {
                storage.removeItem(storageKey);
            } catch {
            // Ignore storage clear failures
            }
        },
    };
}

/**
 * In-memory SessionStore for Vitest tests
 */
export function createMemorySessionStore(initial: Session | null = null): SessionStore {
    let current: Session | null = initial ? { ...initial } : null;

    return {
        read(): Session | null {
            return current ? { ...current } : null;
        },
        write(session: Session): void {
            current = { ...session };
        },
        clear(): void {
            current = null;
        },
    };
}
