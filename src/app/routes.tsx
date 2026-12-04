import { Route, Routes } from 'react-router-dom';
import { RequireStaff  } from '../auth/RequireStaff';
import { CustomerPage  } from '../features/customer/CustomerPage';
import { KitchenPage   } from '../features/kitchen/KitchenPage';
import { LoginPage     } from '../features/kitchen/LoginPage';
import { LandingPage   } from './LandingPage';
import { MockUpPage    } from './MockUpPage';
import { NotFoundPage  } from './RoutePlaceholders';

export function AppRoutes() {
    return (
        <Routes>
            <Route path="/"              element={<LandingPage  />} />
            <Route path="/customer"      element={<CustomerPage />} />
            <Route path="/kitchen/login" element={<LoginPage    />} />
            <Route path="/kitchen"       element={<RequireStaff><KitchenPage /></RequireStaff>} />
            <Route path="/mockUp"        element={<MockUpPage   />} />
            <Route path="/mockup"        element={<MockUpPage   />} />
            <Route path="*"              element={<NotFoundPage />} />
        </Routes>
    );
}
