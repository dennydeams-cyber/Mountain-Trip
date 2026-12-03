import type { ReactNode } from 'react';
import { useAuth } from '../../hooks/useAuth';
import type { UserRole } from '../../types';

interface RoleGuardProps {
  allowedRoles: UserRole[];
  children: ReactNode;
  fallback?: ReactNode;
}

export function canAccessRoles(
  role: UserRole | undefined | null,
  isActive: boolean | undefined,
  allowedRoles: UserRole[]
): boolean {
  if (!role || !isActive) return false;
  return allowedRoles.includes(role);
}

export function RoleGuard({
  allowedRoles,
  children,
  fallback = null,
}: RoleGuardProps) {
  const { profile, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (!canAccessRoles(profile?.role, profile?.is_active, allowedRoles)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
