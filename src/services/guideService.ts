import { PREVIEW_GUIDES, PREVIEW_GUIDE_SCHEDULES } from '../data/previewData';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  AdminGuideRecord,
  Guide,
  GuideScheduleItem,
  GuideVerificationStatus,
} from '../types';

export class GuideServiceError extends Error {
  readonly code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'GuideServiceError';
    this.code = code;
  }
}

const VALID_VERIFICATION_STATUSES = new Set<GuideVerificationStatus>([
  'pending',
  'verified',
  'rejected',
]);

function mapGuideRpcError(
  error: { message: string; code?: string },
  fallbackMessage: string
): GuideServiceError {
  const lower = error.message.toLowerCase();

  if (
    lower.includes('permission') ||
    lower.includes('not authorized') ||
    lower.includes('unauthorized') ||
    lower.includes('admin') ||
    lower.includes('owner') ||
    error.code === '42501'
  ) {
    return new GuideServiceError(
      'Akses ditolak. Hanya akun Admin atau Owner aktif yang dapat mengelola verifikasi pemandu.',
      error.code
    );
  }

  return new GuideServiceError(
    error.message || fallbackMessage,
    error.code
  );
}

function normalizeAdminGuideRow(row: Record<string, unknown>): AdminGuideRecord {
  const rawStatus =
    row.verification_status !== null && row.verification_status !== undefined
      ? (String(row.verification_status).trim().toLowerCase() as GuideVerificationStatus)
      : null;

  const verificationStatus =
    rawStatus && VALID_VERIFICATION_STATUSES.has(rawStatus) ? rawStatus : null;

  const rawExp = row.experience_years;
  let experienceYears: number | null = null;
  if (typeof rawExp === 'number' && Number.isFinite(rawExp)) {
    experienceYears = rawExp;
  } else if (
    rawExp !== null &&
    rawExp !== undefined &&
    String(rawExp).trim() !== '' &&
    Number.isFinite(Number(rawExp))
  ) {
    experienceYears = Number(rawExp);
  }

  const rawBio =
    row.bio !== null && row.bio !== undefined ? String(row.bio).trim() : '';

  return {
    userId: String(row.user_id ?? ''),
    fullName: String(row.full_name ?? '').trim() || '-',
    email: String(row.email ?? '').trim() || '-',
    phone: row.phone ? String(row.phone).trim() || null : null,
    isActive: Boolean(row.is_active),
    bio: rawBio || null,
    experienceYears,
    verificationStatus,
    hasGuideProfile: verificationStatus !== null,
    createdAt: String(row.created_at ?? ''),
  };
}

export const guideService = {
  // Supabase Admin Verification RPCs
  async listAdminGuides(): Promise<AdminGuideRecord[]> {
    if (!isSupabaseConfigured || !supabase) {
      throw new GuideServiceError(
        'Konfigurasi Supabase belum tersedia.',
        'supabase_not_configured'
      );
    }

    const { data, error } = await supabase.rpc('admin_list_guides');

    if (error) {
      throw mapGuideRpcError(
        error,
        'Gagal memuat daftar verifikasi pemandu dari server.'
      );
    }

    if (!Array.isArray(data)) {
      return [];
    }

    return data.map((row) =>
      normalizeAdminGuideRow((row ?? {}) as Record<string, unknown>)
    );
  },

  async reviewGuideVerification(
    guideId: string,
    newStatus: 'verified' | 'rejected'
  ): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      throw new GuideServiceError(
        'Konfigurasi Supabase belum tersedia.',
        'supabase_not_configured'
      );
    }

    const trimmedGuideId = guideId.trim();
    if (!trimmedGuideId) {
      throw new GuideServiceError(
        'ID pemandu tidak valid.',
        'invalid_guide_id'
      );
    }

    if (newStatus !== 'verified' && newStatus !== 'rejected') {
      throw new GuideServiceError(
        'Status verifikasi hanya dapat berupa verified atau rejected.',
        'invalid_verification_status'
      );
    }

    const { error } = await supabase.rpc('admin_review_guide_verification', {
      p_guide_id: trimmedGuideId,
      p_new_status: newStatus,
    });

    if (error) {
      throw mapGuideRpcError(
        error,
        'Gagal memperbarui status verifikasi pemandu di server.'
      );
    }
  },

  // Preview methods preserved for public pages & unmigrated trip preview catalog
  async getGuides(): Promise<Guide[]> {
    return [...PREVIEW_GUIDES];
  },

  async getFeaturedGuides(): Promise<Guide[]> {
    return PREVIEW_GUIDES.filter((guide) => guide.featured);
  },

  async getGuideBySlug(slug: string): Promise<Guide | null> {
    const guide = PREVIEW_GUIDES.find((item) => item.slug === slug);
    return guide ?? null;
  },

  async getGuideSchedules(): Promise<GuideScheduleItem[]> {
    return [...PREVIEW_GUIDE_SCHEDULES];
  },
};
