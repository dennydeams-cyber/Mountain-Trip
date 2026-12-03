import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { OwnerUserRecord, UserRole } from '../types';

export class UserManagementServiceError extends Error {
  readonly code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'UserManagementServiceError';
    this.code = code;
  }
}

const VALID_ROLES = new Set<UserRole>(['customer', 'guide', 'admin', 'owner']);

function normalizeUserRow(
  row: Record<string, unknown>,
  index: number
): OwnerUserRecord {
  const rawRole = String(row.role ?? 'customer').toLowerCase() as UserRole;
  const rawPhone = row.phone ?? row.phone_number ?? row.whatsapp ?? null;

  return {
    id: String(row.id ?? row.user_id ?? `user-${index}`),
    fullName: String(row.full_name ?? row.name ?? '').trim() || '-',
    email: String(row.email ?? '').trim() || '-',
    phone: rawPhone ? String(rawPhone).trim() || null : null,
    role: VALID_ROLES.has(rawRole) ? rawRole : 'customer',
    isActive: Boolean(row.is_active ?? row.active ?? true),
    createdAt: String(row.created_at ?? row.joined_at ?? ''),
  };
}

function mapOwnerRpcError(
  error: { message: string; code?: string },
  fallbackMessage: string
): UserManagementServiceError {
  const lower = error.message.toLowerCase();

  if (
    lower.includes('sendiri') ||
    lower.includes('own account') ||
    lower.includes('your own') ||
    lower.includes('yourself') ||
    lower.includes('self')
  ) {
    return new UserManagementServiceError(
      'Anda tidak dapat mengubah role atau menonaktifkan akun milik Anda sendiri.',
      error.code
    );
  }

  if (
    lower.includes('permission') ||
    lower.includes('not authorized') ||
    lower.includes('unauthorized') ||
    lower.includes('owner') ||
    error.code === '42501'
  ) {
    return new UserManagementServiceError(
      'Akses ditolak. Hanya akun dengan peran Owner yang dapat mengelola pengguna.',
      error.code
    );
  }

  return new UserManagementServiceError(
    error.message || fallbackMessage,
    error.code
  );
}

export const userManagementService = {
  async listUsers(): Promise<OwnerUserRecord[]> {
    if (!isSupabaseConfigured || !supabase) {
      throw new UserManagementServiceError(
        'Konfigurasi Supabase belum tersedia.',
        'supabase_not_configured'
      );
    }

    const { data, error } = await supabase.rpc('owner_list_users');

    if (error) {
      throw mapOwnerRpcError(
        error,
        'Gagal memuat daftar pengguna dari server.'
      );
    }

    if (!Array.isArray(data)) {
      return [];
    }

    return data.map((row, index) =>
      normalizeUserRow((row ?? {}) as Record<string, unknown>, index)
    );
  },

  async updateUserRole(userId: string, newRole: UserRole): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      throw new UserManagementServiceError(
        'Konfigurasi Supabase belum tersedia.',
        'supabase_not_configured'
      );
    }

    const trimmedUserId = userId.trim();
    if (!trimmedUserId) {
      throw new UserManagementServiceError(
        'ID pengguna tidak valid.',
        'invalid_user_id'
      );
    }

    if (!VALID_ROLES.has(newRole)) {
      throw new UserManagementServiceError(
        'Pilihan role tidak valid.',
        'invalid_role'
      );
    }

    const { error } = await supabase.rpc('owner_update_user_role', {
      p_user_id: trimmedUserId,
      p_new_role: newRole,
    });

    if (error) {
      throw mapOwnerRpcError(
        error,
        'Gagal mengubah role pengguna di server.'
      );
    }
  },

  async updateUserStatus(userId: string, isActive: boolean): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      throw new UserManagementServiceError(
        'Konfigurasi Supabase belum tersedia.',
        'supabase_not_configured'
      );
    }

    const trimmedUserId = userId.trim();
    if (!trimmedUserId) {
      throw new UserManagementServiceError(
        'ID pengguna tidak valid.',
        'invalid_user_id'
      );
    }

    if (typeof isActive !== 'boolean') {
      throw new UserManagementServiceError(
        'Status aktif pengguna tidak valid.',
        'invalid_status'
      );
    }

    const { error } = await supabase.rpc('owner_update_user_status', {
      p_user_id: trimmedUserId,
      p_is_active: isActive,
    });

    if (error) {
      throw mapOwnerRpcError(
        error,
        'Gagal mengubah status aktif pengguna di server.'
      );
    }
  },
};
