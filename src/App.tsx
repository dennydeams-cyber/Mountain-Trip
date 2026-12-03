/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { AuthProvider } from './contexts/AuthContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { GuestOnlyRoute } from './components/auth/GuestOnlyRoute';
import { HomePage } from './pages/HomePage';
import { ExploreTripsPage } from './pages/ExploreTripsPage';
import { TripDetailPage } from './pages/TripDetailPage';
import { DestinationsPage } from './pages/DestinationsPage';
import { GuideProfilePage } from './pages/GuideProfilePage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { CustomerDashboardPage } from './pages/dashboards/CustomerDashboardPage';
import { GuideDashboardPage } from './pages/dashboards/GuideDashboardPage';
import { AdminDashboardPage } from './pages/dashboards/AdminDashboardPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <ScrollToTop />
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/trips" element={<ExploreTripsPage />} />
            <Route path="/trips/:slug" element={<TripDetailPage />} />
            <Route path="/destinations" element={<DestinationsPage />} />
            <Route path="/guides" element={<GuideProfilePage />} />
            <Route path="/guides/:slug" element={<GuideProfilePage />} />

            <Route
              path="/login"
              element={
                <GuestOnlyRoute>
                  <LoginPage />
                </GuestOnlyRoute>
              }
            />
            <Route
              path="/register"
              element={
                <GuestOnlyRoute>
                  <RegisterPage />
                </GuestOnlyRoute>
              }
            />

            <Route
              path="/dashboard/customer"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <CustomerDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/guide"
              element={
                <ProtectedRoute allowedRoles={['guide']}>
                  <GuideDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/admin"
              element={
                <ProtectedRoute allowedRoles={['admin', 'owner']}>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/admin/users"
              element={
                <ProtectedRoute allowedRoles={['owner']}>
                  <AdminDashboardPage initialSection="users" />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
