// src/auth/RequireStaff.tsx
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useServices } from '../app/serviceContext';

export interface RequireStaffProps {
    children: ReactNode;
}

/**
 * Route guard for `/kitchen`
 *
 * Remember: `authService.isStaff()` re-queries SQLite (`staff_users`) instead
 * of trusting `sessionStorage` blindly, so a tampered session is rejected.
 */
export function RequireStaff({ children }: RequireStaffProps) {
    const { authService } = useServices();
    const location = useLocation();

    if(!authService.isStaff()) {
        authService.logout();
        return (
            <Navigate 
                to="/kitchen/login" 
                replace 
                state={{ from: location.pathname }} 
            />
        );
    }
    return <>{children}</>;
}
