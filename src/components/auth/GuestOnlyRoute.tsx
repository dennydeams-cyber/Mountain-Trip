import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { getDashboardPathByRole } from '../../services/authService';
import { AuthLoadingScreen } from './ProtectedRoute';

interface GuestOnlyRouteProps {
  children: ReactNode;
}

export function GuestOnlyRoute({ children }: GuestOnlyRouteProps) {
  const { profile, loading, isAuthenticated } = useAuth();

  if (loading) {
    return <AuthLoadingScreen />;
  }

  if (isAuthenticated && profile) {
    return <Navigate to={getDashboardPathByRole(profile.role)} replace />;
  }

  return <>{children}</>;
}
