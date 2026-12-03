import { Route, Routes } from 'react-router-dom';
import { CustomerPage } from '../features/customer/CustomerPage';
import { LandingPage } from './LandingPage';
import {
    KitchenBoardPlaceholder,
    KitchenLoginPlaceholder,
    NotFoundPage,
} from './RoutePlaceholders';

export function AppRoutes() {
    return (
        <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/customer" element={<CustomerPage />} />
            <Route path="/kitchen/login" element={<KitchenLoginPlaceholder />} />
            <Route path="/kitchen" element={<KitchenBoardPlaceholder />} />
            <Route path="*" element={<NotFoundPage />} />
        </Routes>
    );
}