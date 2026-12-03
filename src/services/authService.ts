import type { AuthError, Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { AuthProfile, UserRole } from '../types';

export class AuthServiceError extends Error {
  readonly code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'AuthServiceError';
    this.code = code;
  }
}

export interface AuthSignInResult {
  user: User;
  session: Session;
}

export interface AuthSignUpResult {
  user: User | null;
  session: Session | null;
  requiresEmailConfirmation: boolean;
}

const VALID_ROLES = new Set<UserRole>(['customer', 'guide', 'admin', 'owner']);

function ensureSupabaseClient() {
  if (!isSupabaseConfigured || !supabase) {
    throw new AuthServiceError(
      'Layanan autentikasi Supabase belum terkonfigurasi. Periksa file environment aplikasi.',
      'supabase_not_configured'
    );
  }
  return supabase;
}

function mapAuthErrorMessage(error: AuthError): string {
  const msg = error.message.toLowerCase();

  if (msg.includes('invalid login credentials')) {
    return 'Email atau kata sandi tidak sesuai.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Email Anda belum dikonfirmasi. Silakan periksa kotak masuk atau folder spam email Anda.';
  }
  if (msg.includes('user already registered') || msg.includes('already been registered')) {
    return 'Email ini sudah terdaftar. Silakan masuk menggunakan akun yang sudah ada.';
  }
  if (msg.includes('password should be at least')) {
    return 'Kata sandi terlalu pendek. Gunakan minimal 6 karakter.';
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'Terlalu banyak percobaan dalam waktu singkat. Silakan tunggu beberapa saat.';
  }
  if (msg.includes('invalid email') || msg.includes('unable to validate email')) {
    return 'Format alamat email tidak valid.';
  }
  return error.message || 'Terjadi kesalahan pada proses autentikasi.';
}

export function getDashboardPathByRole(role: UserRole): string {
  switch (role) {
    case 'customer':
      return '/dashboard/customer';
    case 'guide':
      return '/dashboard/guide';
    case 'admin':
    case 'owner':
      return '/dashboard/admin';
  }
}

export function getRoleDisplayLabel(role: UserRole): string {
  switch (role) {
    case 'customer':
      return 'Customer';
    case 'guide':
      return 'Guide';
    case 'admin':
      return 'Admin';
    case 'owner':
      return 'Owner';
  }
}

export function getEmailRedirectUrl(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const rawBase =
    typeof import.meta.env !== 'undefined' &&
    typeof import.meta.env.BASE_URL === 'string'
      ? import.meta.env.BASE_URL
      : '/';
  const normalizedBase = rawBase.startsWith('/') ? rawBase : `/${rawBase}`;
  const withTrailingSlash = normalizedBase.endsWith('/')
    ? normalizedBase
    : `${normalizedBase}/`;
  return new URL(withTrailingSlash, window.location.origin).toString();
}

export const authService = {
  async signIn(email: string, password: string): Promise<AuthSignInResult> {
    const client = ensureSupabaseClient();
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      throw new AuthServiceError(
        'Email dan kata sandi wajib diisi.',
        'validation_error'
      );
    }

    const { data, error } = await client.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    if (error) {
      throw new AuthServiceError(mapAuthErrorMessage(error), error.code);
    }

    if (!data.user || !data.session) {
      throw new AuthServiceError(
        'Sesi login tidak berhasil dibuat. Silakan coba lagi.',
        'missing_session'
      );
    }

    return {
      user: data.user,
      session: data.session,
    };
  },

  async signUp(
    email: string,
    password: string,
    fullName: string,
    phone: string
  ): Promise<AuthSignUpResult> {
    const client = ensureSupabaseClient();
    const normalizedEmail = email.trim().toLowerCase();
    const cleanFullName = fullName.trim();
    const cleanPhone = phone.trim();

    if (!cleanFullName || cleanFullName.length < 2) {
      throw new AuthServiceError(
        'Nama lengkap minimal 2 karakter.',
        'validation_error'
      );
    }
    if (!normalizedEmail) {
      throw new AuthServiceError('Email wajib diisi.', 'validation_error');
    }
    if (!cleanPhone || cleanPhone.length < 9) {
      throw new AuthServiceError(
        'Nomor telepon aktif wajib diisi.',
        'validation_error'
      );
    }
    if (!password || password.length < 8) {
      throw new AuthServiceError(
        'Kata sandi minimal 8 karakter.',
        'validation_error'
      );
    }

    // Role is NEVER sent from the frontend; database trigger handle_new_user() assigns 'customer'.
    const emailRedirectTo = getEmailRedirectUrl();
    const { data, error } = await client.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        emailRedirectTo,
        data: {
          full_name: cleanFullName,
          phone: cleanPhone,
        },
      },
    });

    if (error) {
      throw new AuthServiceError(mapAuthErrorMessage(error), error.code);
    }

    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new AuthServiceError(
        'Email ini sudah terdaftar. Silakan masuk atau periksa email konfirmasi Anda.',
        'user_already_exists'
      );
    }

    return {
      user: data.user ?? null,
      session: data.session ?? null,
      requiresEmailConfirmation: !data.session,
    };
  },

  async signOut(): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      return;
    }
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw new AuthServiceError(mapAuthErrorMessage(error), error.code);
    }
  },

  async getSession(): Promise<Session | null> {
    if (!isSupabaseConfigured || !supabase) {
      return null;
    }
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      throw new AuthServiceError(mapAuthErrorMessage(error), error.code);
    }
    return data.session ?? null;
  },

  async getProfile(userId: string): Promise<AuthProfile | null> {
    const client = ensureSupabaseClient();
    if (!userId) return null;

    const { data, error } = await client
      .from('profiles')
      .select('id, full_name, phone, avatar_url, role, is_active')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      throw new AuthServiceError(
        'Gagal memuat profil pengguna dari server.',
        error.code
      );
    }

    if (!data) {
      return null;
    }

    const rawRole = String(data.role ?? '').toLowerCase() as UserRole;
    if (!VALID_ROLES.has(rawRole)) {
      throw new AuthServiceError(
        'Peran akun pada profil tidak dikenali.',
        'invalid_profile_role'
      );
    }

    return {
      id: String(data.id),
      full_name: String(data.full_name ?? ''),
      phone: data.phone ? String(data.phone) : null,
      avatar_url: data.avatar_url ? String(data.avatar_url) : null,
      role: rawRole,
      is_active: Boolean(data.is_active),
    };
  },
};
