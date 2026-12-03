import { PREVIEW_GUIDES, PREVIEW_GUIDE_SCHEDULES } from '../data/previewData';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  AdminGuideRecord,
  CreateGuideCertificateInput,
  Guide,
  GuideCertificateRecord,
  GuideProfileRecord,
  GuideScheduleItem,
  GuideVerificationStatus,
  PublicGuideRecord,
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

const AVATAR_BUCKET = 'guide-avatars';
const DOCUMENTS_BUCKET = 'guide-documents';
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const MAX_CERTIFICATE_BYTES = 5 * 1024 * 1024;

const ALLOWED_AVATAR_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);
const ALLOWED_AVATAR_EXT = new Set(['jpg', 'jpeg', 'png', 'webp']);

const ALLOWED_CERTIFICATE_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/pdf',
]);
const ALLOWED_CERTIFICATE_EXT = new Set(['jpg', 'jpeg', 'png', 'pdf']);

function requireSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    throw new GuideServiceError(
      'Konfigurasi Supabase belum tersedia.',
      'supabase_not_configured'
    );
  }
  return supabase;
}

async function requireAuthenticatedUserId(): Promise<string> {
  const client = requireSupabase();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user?.id) {
    throw new GuideServiceError(
      'Sesi pengguna tidak ditemukan. Silakan masuk kembali.',
      'not_authenticated'
    );
  }
  return data.user.id;
}

function getFileExtension(fileName: string): string {
  const parts = fileName.toLowerCase().trim().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

function sanitizeFileName(fileName: string, fallbackExt: string): string {
  const trimmed = fileName.trim();
  const dotIndex = trimmed.lastIndexOf('.');
  const rawBase = dotIndex > 0 ? trimmed.slice(0, dotIndex) : trimmed;
  const rawExt = dotIndex > 0 ? trimmed.slice(dotIndex + 1).toLowerCase() : fallbackExt;

  const cleanBase =
    rawBase
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'dokumen';

  const cleanExt = rawExt.replace(/[^a-z0-9]/g, '') || fallbackExt;
  return `${cleanBase}.${cleanExt}`;
}

function extractDisplayFileName(storagePath: string): string {
  if (!storagePath) return '-';
  const segment = storagePath.split('/').pop() ?? storagePath;
  const withoutTimestamp = segment.replace(/^\d{10,}-/, '');
  return withoutTimestamp || segment;
}

function extractAvatarStoragePath(avatarUrl: string | null): string | null {
  if (!avatarUrl) return null;
  const marker = `/storage/v1/object/public/${AVATAR_BUCKET}/`;
  const idx = avatarUrl.indexOf(marker);
  if (idx === -1) return null;
  const rawPath = avatarUrl.slice(idx + marker.length).split('?')[0];
  try {
    return decodeURIComponent(rawPath);
  } catch {
    return rawPath;
  }
}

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
      'Akses ditolak. Anda tidak memiliki izin untuk operasi ini.',
      error.code
    );
  }

  return new GuideServiceError(
    error.message || fallbackMessage,
    error.code
  );
}

function normalizeGuideProfileRow(row: Record<string, unknown>): GuideProfileRecord {
  const rawStatus = String(row.verification_status ?? 'pending')
    .trim()
    .toLowerCase() as GuideVerificationStatus;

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

  return {
    id: String(row.id ?? ''),
    bio: row.bio !== null && row.bio !== undefined ? String(row.bio) : null,
    experienceYears,
    verificationStatus: VALID_VERIFICATION_STATUSES.has(rawStatus)
      ? rawStatus
      : 'pending',
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? ''),
  };
}

function normalizeGuideCertificateRow(
  row: Record<string, unknown>
): GuideCertificateRecord {
  const rawStatus = String(row.verification_status ?? 'pending')
    .trim()
    .toLowerCase() as GuideVerificationStatus;
  const storagePath = row.storage_path ? String(row.storage_path).trim() : '';

  return {
    id: String(row.id ?? row.certificate_id ?? ''),
    certificateName: String(row.certificate_name ?? row.name ?? '').trim() || '-',
    certificateNumber: row.certificate_number
      ? String(row.certificate_number).trim() || null
      : null,
    issuingOrganization: row.issuing_organization
      ? String(row.issuing_organization).trim() || null
      : null,
    issuedAt: row.issued_at ? String(row.issued_at) : null,
    expiresAt: row.expires_at ? String(row.expires_at) : null,
    storagePath,
    fileName: row.file_name
      ? String(row.file_name).trim()
      : extractDisplayFileName(storagePath),
    verificationStatus: VALID_VERIFICATION_STATUSES.has(rawStatus)
      ? rawStatus
      : 'pending',
    createdAt: String(row.created_at ?? ''),
  };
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

function extractInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'GP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function normalizePublicGuideRow(row: Record<string, unknown>): PublicGuideRecord {
  const fullName = String(row.full_name ?? '').trim() || 'Pemandu Terverifikasi';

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
  const rawAvatar =
    row.avatar_url !== null && row.avatar_url !== undefined
      ? String(row.avatar_url).trim()
      : '';

  return {
    id: String(row.id ?? '').trim(),
    fullName,
    avatarUrl: rawAvatar || null,
    bio: rawBio || null,
    experienceYears,
    initials: extractInitials(fullName),
  };
}

export const guideService = {
  // Supabase Public Verified Guides RPC (anon & authenticated, zero PII)
  async listPublicVerifiedGuides(): Promise<PublicGuideRecord[]> {
    const client = requireSupabase();

    const { data, error } = await client.rpc('public_list_verified_guides');

    if (error) {
      throw new GuideServiceError(
        error.message || 'Gagal memuat daftar pemandu terverifikasi.',
        error.code
      );
    }

    if (!Array.isArray(data)) {
      return [];
    }

    return data
      .map((row) =>
        normalizePublicGuideRow((row ?? {}) as Record<string, unknown>)
      )
      .filter((guide) => Boolean(guide.id));
  },

  // Supabase Guide Self-Service Profile & Certificates
  async getMyGuideProfile(): Promise<GuideProfileRecord | null> {
    const client = requireSupabase();
    const userId = await requireAuthenticatedUserId();

    const { data, error } = await client
      .from('guide_profiles')
      .select('id, bio, experience_years, verification_status, created_at, updated_at')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      throw mapGuideRpcError(
        error,
        'Gagal memuat profil pemandu dari server.'
      );
    }

    if (!data) {
      return null;
    }

    return normalizeGuideProfileRow(data as Record<string, unknown>);
  },

  async updateMyGuideProfile(
    bio: string,
    experienceYears: number
  ): Promise<GuideProfileRecord> {
    const client = requireSupabase();
    const userId = await requireAuthenticatedUserId();

    const parsedExp = Number(experienceYears);
    if (!Number.isFinite(parsedExp) || parsedExp < 0 || !Number.isInteger(parsedExp)) {
      throw new GuideServiceError(
        'Pengalaman tahun harus berupa bilangan bulat 0 atau lebih.',
        'validation_error'
      );
    }

    const cleanBio = bio.trim();

    const { data: existing, error: lookupError } = await client
      .from('guide_profiles')
      .select('id')
      .eq('id', userId)
      .maybeSingle();

    if (lookupError) {
      throw mapGuideRpcError(
        lookupError,
        'Gagal memeriksa profil pemandu.'
      );
    }

    if (existing) {
      // Only bio and experience_years are ever sent on update; verification_status is read-only.
      const { data, error } = await client
        .from('guide_profiles')
        .update({
          bio: cleanBio,
          experience_years: parsedExp,
        })
        .eq('id', userId)
        .select('id, bio, experience_years, verification_status, created_at, updated_at')
        .single();

      if (error || !data) {
        throw mapGuideRpcError(
          error ?? { message: 'Gagal memperbarui profil pemandu.' },
          'Gagal memperbarui profil pemandu.'
        );
      }

      return normalizeGuideProfileRow(data as Record<string, unknown>);
    }

    const { data: inserted, error: insertError } = await client
      .from('guide_profiles')
      .insert({
        id: userId,
        bio: cleanBio,
        experience_years: parsedExp,
      })
      .select('id, bio, experience_years, verification_status, created_at, updated_at')
      .single();

    if (insertError || !inserted) {
      throw mapGuideRpcError(
        insertError ?? {
          message: 'Profil pemandu belum tersedia dan tidak dapat dibuat langsung.',
        },
        'Profil pemandu belum tersedia dan gagal dibuat.'
      );
    }

    return normalizeGuideProfileRow(inserted as Record<string, unknown>);
  },

  async uploadGuideAvatar(file: File): Promise<string> {
    const client = requireSupabase();
    const userId = await requireAuthenticatedUserId();

    if (!file) {
      throw new GuideServiceError('Pilih file foto avatar terlebih dahulu.', 'validation_error');
    }

    const ext = getFileExtension(file.name);
    const mime = file.type.toLowerCase();
    if (!ALLOWED_AVATAR_EXT.has(ext) || (mime && !ALLOWED_AVATAR_MIME.has(mime))) {
      throw new GuideServiceError(
        'Format avatar harus berupa JPG, JPEG, PNG, atau WEBP.',
        'invalid_file_type'
      );
    }

    if (file.size <= 0 || file.size > MAX_AVATAR_BYTES) {
      throw new GuideServiceError(
        'Ukuran foto avatar maksimal 2 MB.',
        'file_too_large'
      );
    }

    const { data: existingProfile } = await client
      .from('profiles')
      .select('avatar_url')
      .eq('id', userId)
      .maybeSingle();

    const oldAvatarPath = extractAvatarStoragePath(
      existingProfile?.avatar_url ? String(existingProfile.avatar_url) : null
    );

    const uniqueToken =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().slice(0, 8)
        : Math.random().toString(36).slice(2, 10);
    const safeName = sanitizeFileName(file.name, ext || 'jpg');
    const objectPath = `${userId}/${Date.now()}-${uniqueToken}-${safeName}`;

    const { error: uploadError } = await client.storage
      .from(AVATAR_BUCKET)
      .upload(objectPath, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type || undefined,
      });

    if (uploadError) {
      throw new GuideServiceError(
        uploadError.message || 'Gagal mengunggah foto avatar ke penyimpanan.',
        'storage_upload_failed'
      );
    }

    const {
      data: { publicUrl },
    } = client.storage.from(AVATAR_BUCKET).getPublicUrl(objectPath);

    const { error: updateProfileError } = await client
      .from('profiles')
      .update({ avatar_url: publicUrl })
      .eq('id', userId)
      .select('id, avatar_url')
      .single();

    if (updateProfileError) {
      await client.storage
        .from(AVATAR_BUCKET)
        .remove([objectPath])
        .catch(() => undefined);

      throw mapGuideRpcError(
        updateProfileError,
        'Avatar berhasil diunggah tetapi gagal memperbarui profil.'
      );
    }

    if (
      oldAvatarPath &&
      oldAvatarPath.startsWith(`${userId}/`) &&
      oldAvatarPath !== objectPath
    ) {
      await client.storage
        .from(AVATAR_BUCKET)
        .remove([oldAvatarPath])
        .catch(() => undefined);
    }

    return publicUrl;
  },

  async getMyCertificates(): Promise<GuideCertificateRecord[]> {
    const client = requireSupabase();
    await requireAuthenticatedUserId();

    const { data, error } = await client.rpc('guide_list_certificates');

    if (error) {
      throw mapGuideRpcError(
        error,
        'Gagal memuat daftar sertifikat pemandu.'
      );
    }

    if (!Array.isArray(data)) {
      return [];
    }

    return data.map((row) =>
      normalizeGuideCertificateRow((row ?? {}) as Record<string, unknown>)
    );
  },

  async createCertificate(
    input: CreateGuideCertificateInput
  ): Promise<void> {
    const client = requireSupabase();
    const userId = await requireAuthenticatedUserId();

    const certificateName = input.certificateName.trim();
    if (!certificateName) {
      throw new GuideServiceError(
        'Nama sertifikat wajib diisi.',
        'validation_error'
      );
    }

    const issuedAt = input.issuedAt?.trim() || null;
    const expiresAt = input.expiresAt?.trim() || null;
    if (issuedAt && expiresAt && expiresAt < issuedAt) {
      throw new GuideServiceError(
        'Tanggal kedaluwarsa tidak boleh lebih awal dari tanggal terbit.',
        'validation_error'
      );
    }

    const file = input.file;
    if (!file) {
      throw new GuideServiceError(
        'File dokumen sertifikat wajib dipilih.',
        'validation_error'
      );
    }

    const ext = getFileExtension(file.name);
    const mime = file.type.toLowerCase();
    if (
      !ALLOWED_CERTIFICATE_EXT.has(ext) ||
      (mime && !ALLOWED_CERTIFICATE_MIME.has(mime))
    ) {
      throw new GuideServiceError(
        'Format dokumen sertifikat harus berupa JPG, JPEG, PNG, atau PDF.',
        'invalid_file_type'
      );
    }

    if (file.size <= 0 || file.size > MAX_CERTIFICATE_BYTES) {
      throw new GuideServiceError(
        'Ukuran dokumen sertifikat maksimal 5 MB.',
        'file_too_large'
      );
    }

    const safeName = sanitizeFileName(file.name, ext || 'pdf');
    const storagePath = `${userId}/${Date.now()}-${safeName}`;

    const { error: uploadError } = await client.storage
      .from(DOCUMENTS_BUCKET)
      .upload(storagePath, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type || undefined,
      });

    if (uploadError) {
      throw new GuideServiceError(
        uploadError.message || 'Gagal mengunggah dokumen sertifikat.',
        'storage_upload_failed'
      );
    }

    const { error: rpcError } = await client.rpc('guide_create_certificate', {
      p_certificate_name: certificateName,
      p_certificate_number: input.certificateNumber?.trim() || null,
      p_issuing_organization: input.issuingOrganization?.trim() || null,
      p_issued_at: issuedAt,
      p_expires_at: expiresAt,
      p_storage_path: storagePath,
    });

    if (rpcError) {
      await client.storage
        .from(DOCUMENTS_BUCKET)
        .remove([storagePath])
        .catch(() => undefined);

      throw mapGuideRpcError(
        rpcError,
        'Gagal menyimpan metadata sertifikat. Dokumen yang baru diunggah telah dibersihkan.'
      );
    }
  },

  async deleteCertificate(
    certificateId: string,
    storagePath?: string
  ): Promise<void> {
    const client = requireSupabase();
    const userId = await requireAuthenticatedUserId();

    const trimmedId = certificateId.trim();
    if (!trimmedId) {
      throw new GuideServiceError(
        'ID sertifikat tidak valid.',
        'invalid_certificate_id'
      );
    }

    const { error } = await client.rpc('guide_delete_certificate', {
      p_certificate_id: trimmedId,
    });

    if (error) {
      throw mapGuideRpcError(
        error,
        'Gagal menghapus sertifikat pemandu.'
      );
    }

    if (storagePath && storagePath.startsWith(`${userId}/`)) {
      await client.storage
        .from(DOCUMENTS_BUCKET)
        .remove([storagePath])
        .catch(() => undefined);
    }
  },

  // Supabase Admin Verification RPCs
  async listAdminGuides(): Promise<AdminGuideRecord[]> {
    const client = requireSupabase();

    const { data, error } = await client.rpc('admin_list_guides');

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
    const client = requireSupabase();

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

    const { error } = await client.rpc('admin_review_guide_verification', {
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
