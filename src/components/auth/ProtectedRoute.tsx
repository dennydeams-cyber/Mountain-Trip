import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { getDashboardPathByRole } from '../../services/authService';
import type { UserRole } from '../../types';
import { canAccessRoles } from './RoleGuard';

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  children: ReactNode;
}

export function AuthLoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F3ED] px-4 text-[#172C28]">
      <div className="w-full max-w-sm rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-6 text-center">
        <p className="font-display text-sm font-bold tracking-tight text-[#172C28]">
          MOUNTAIN TRIP
        </p>
        <p className="mt-2 text-xs text-[#343C39]">
          Memverifikasi sesi akun...
        </p>
      </div>
    </div>
  );
}

export function ProtectedRoute({
  allowedRoles,
  children,
}: ProtectedRouteProps) {
  const { user, profile, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (loading) {
    return <AuthLoadingScreen />;
  }

  if (!isAuthenticated || !user || !profile || !profile.is_active) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (
    allowedRoles &&
    allowedRoles.length > 0 &&
    !canAccessRoles(profile.role, profile.is_active, allowedRoles)
  ) {
    return <Navigate to={getDashboardPathByRole(profile.role)} replace />;
  }

  return <>{children}</>;
}
