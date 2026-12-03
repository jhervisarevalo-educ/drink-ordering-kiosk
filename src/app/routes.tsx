import { Route, Routes } from 'react-router-dom';
import { LandingPage } from './LandingPage';
import {
    CustomerPlaceholder,
    KitchenBoardPlaceholder,
    KitchenLoginPlaceholder,
    NotFoundPage,
} from './RoutePlaceholders';

export function AppRoutes() {
    return (
        <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/customer" element={<CustomerPlaceholder />} />
            <Route path="/kitchen/login" element={<KitchenLoginPlaceholder />} />
            <Route path="/kitchen" element={<KitchenBoardPlaceholder />} />
            <Route path="*" element={<NotFoundPage />} />
        </Routes>
    );
}