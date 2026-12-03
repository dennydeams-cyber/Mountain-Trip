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
      const lower = error.message.toLowerCase();
      if (
        lower.includes('permission') ||
        lower.includes('not authorized') ||
        lower.includes('owner') ||
        error.code === '42501'
      ) {
        throw new UserManagementServiceError(
          'Akses ditolak. Hanya akun dengan peran Owner yang dapat memuat daftar pengguna.',
          error.code
        );
      }
      throw new UserManagementServiceError(
        error.message || 'Gagal memuat daftar pengguna dari server.',
        error.code
      );
    }

    if (!Array.isArray(data)) {
      return [];
    }

    return data.map((row, index) =>
      normalizeUserRow((row ?? {}) as Record<string, unknown>, index)
    );
  },
};
