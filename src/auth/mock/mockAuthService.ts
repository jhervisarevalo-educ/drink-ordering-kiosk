// src/auth/mock/mockAuthService.ts
import type { AuthService } from '../../shared/contracts/services';
import type { Session } from '../../shared/types/auth';
import { err, ok, type Result } from '../../shared/types/result';
import { systemClock, type Clock } from '../../shared/utils/clock';
import {
    AUTH_ERROR_MESSAGES,
    DEMO_STAFF_CREDENTIALS,
    STAFF_ROLE,
} from '../authConfig';
import { createMemorySessionStore, type SessionStore } from '../session';

export interface MockAuthOptions {
    sessionStore?: SessionStore;
    clock?: Clock;
    startLoggedIn?: boolean;
}

/**
 * Lightweight mock AuthService for VITE_USE_MOCKS=true and UI component tests.
 */
export function createMockAuthService(options: MockAuthOptions = {}): AuthService {
    const clock = options.clock ?? systemClock;
    const sessionStore =
        options.sessionStore ??
        createMemorySessionStore(
            options.startLoggedIn ? {
                userId:   1,
                username: DEMO_STAFF_CREDENTIALS.username,
                role:     DEMO_STAFF_CREDENTIALS.role,
                issuedAt: clock.nowIso(),
            } : null,
        );

    return {
        async login(username: string, password: string): Promise<Result<Session>> {
            const normalized = username.trim().toLowerCase();
            if (normalized !== DEMO_STAFF_CREDENTIALS.username.toLowerCase() ||
                  password !== DEMO_STAFF_CREDENTIALS.password
            ) {
                return err('AUTH_INVALID', AUTH_ERROR_MESSAGES.invalid);
            }

            const session: Session = {
                userId: 1,
                username: DEMO_STAFF_CREDENTIALS.username,
                role: STAFF_ROLE,
                issuedAt: clock.nowIso(),
            };
            sessionStore.write(session);
            return ok(session);
        },

        logout(): void {
            sessionStore.clear();
        },

        getSession(): Session | null {
            return sessionStore.read();
        },

        isStaff(): boolean {
            const session = sessionStore.read();
            return session !== null && session.role === STAFF_ROLE;
        },
    };
}
