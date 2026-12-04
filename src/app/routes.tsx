import { Route, Routes } from 'react-router-dom';
import { CustomerPage  } from '../features/customer/CustomerPage';
import { LandingPage   } from './LandingPage';
import { NotFoundPage, } from './RoutePlaceholders';
import { RequireStaff  } from '../auth/RequireStaff';
import { LoginPage     } from '../features/kitchen/LoginPage';
import { KitchenPage   } from '../features/kitchen/KitchenPage';

export function AppRoutes() {
    return (
        <Routes>
            <Route path="/"              element={<LandingPage  />} />
            <Route path="/customer"      element={<CustomerPage />} />
            <Route path="/kitchen/login" element={<LoginPage    />} />
            <Route path="/kitchen"       element={<RequireStaff><KitchenPage /></RequireStaff>} />
            <Route path="*"              element={<NotFoundPage />} />
        </Routes>
    );
}
