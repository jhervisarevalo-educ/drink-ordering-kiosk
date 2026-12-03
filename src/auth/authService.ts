// src/auth/authService.ts
import type { StaffRepository } from '../shared/contracts/repositories';
import type { AuthService } from '../shared/contracts/services';
import type { Session } from '../shared/types/auth';
import { err, ok, type Result } from '../shared/types/result';
import { systemClock, type Clock } from '../shared/utils/clock';
import { AUTH_ERROR_MESSAGES, STAFF_ROLE } from './authConfig';
import { verifyPassword } from './passwordHasher';
import { createBrowserSessionStore, type SessionStore } from './session';

export interface AuthServiceDeps {
    staffRepo: StaffRepository;
    sessionStore?: SessionStore;
    clock?: Clock;
}   
   
export function createAuthService(deps: AuthServiceDeps): AuthService {
    const { staffRepo } = deps;
    const sessionStore = deps.sessionStore ?? createBrowserSessionStore();
    const clock = deps.clock ?? systemClock;

    return {
        async login(username: string, password: string): Promise<Result<Session>> {
            if(!globalThis.crypto?.subtle) 
                return err('CRYPTO_UNAVAILABLE', AUTH_ERROR_MESSAGES.cryptoUnavailable);

            const trimmed = username.trim();
            if(!trimmed) 
                return err('AUTH_INVALID', AUTH_ERROR_MESSAGES.invalid);

            const staff = staffRepo.findByUsername(trimmed);
            if(staff === null)
                return err('AUTH_INVALID', AUTH_ERROR_MESSAGES.invalid);

            const verified = await verifyPassword(password, {
                hash:       staff.passwordHash,
                salt:       staff.passwordSalt,
                iterations: staff.kdfIterations,
            });

            // verification couldn't run
            if(!verified.ok) 
                return verified;
            
            // verification ran, but password didn't match
            if(!verified.value)
                return err('AUTH_INVALID', AUTH_ERROR_MESSAGES.invalid);

            // password match, not a staff
            if(staff.role !== STAFF_ROLE) 
                return err('AUTH_FORBIDDEN', AUTH_ERROR_MESSAGES.forbidden);

            const session: Session = {
                userId:   staff.id,
                username: staff.username,
                role:     staff.role,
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
            if(session === null) // no logged in staff
                return false;

            // AU-09 - never trust blindly a sessionStorage
            const user = staffRepo.findByUsername(session.username);
            return user !== null && user.id === session.userId && user.role === STAFF_ROLE;
        },
    };
}
