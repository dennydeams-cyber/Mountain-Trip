import { ChangeEvent, FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, Upload } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { getRoleDisplayLabel } from '../../services/authService';
import { guideService, GuideServiceError } from '../../services/guideService';
import type { GuideProfileRecord, GuideVerificationStatus } from '../../types';
import { formatJoinedDateID } from '../../utils/formatters';
import { EmptyState } from '../ui/EmptyState';
import { DashboardTableSkeleton } from '../ui/LoadingSkeleton';
import { SafeImage } from '../ui/SafeImage';

interface GuideProfileSectionProps {
  onNotify: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);
const ALLOWED_AVATAR_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp']);

function getVerificationBadgeInfo(profile: GuideProfileRecord | null): {
  label: string;
  toneClass: string;
} {
  if (!profile) {
    return {
      label: 'Profil belum lengkap',
      toneClass: 'text-[#343C39]',
    };
  }
  const map: Record<
    GuideVerificationStatus,
    { label: string; toneClass: string }
  > = {
    pending: { label: 'Menunggu Verifikasi', toneClass: 'text-amber-800' },
    verified: { label: 'Terverifikasi', toneClass: 'text-[#172C28]' },
    rejected: { label: 'Ditolak', toneClass: 'text-red-900' },
  };
  return map[profile.verificationStatus];
}

function getInitials(name?: string | null): string {
  if (!name) return 'GP';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'GP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function GuideProfileSection({ onNotify }: GuideProfileSectionProps) {
  const { user, profile, refreshProfile } = useAuth();
  const [guideProfile, setGuideProfile] = useState<GuideProfileRecord | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [bioInput, setBioInput] = useState<string>('');
  const [experienceInput, setExperienceInput] = useState<string>('0');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);

  const [selectedAvatarFile, setSelectedAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState<boolean>(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const loadGuideProfile = useCallback(
    async (options: { silent?: boolean } = {}) => {
      if (options.silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setLoadError(null);

      try {
        const data = await guideService.getMyGuideProfile();
        setGuideProfile(data);
        setBioInput(data?.bio ?? '');
        setExperienceInput(
          data?.experienceYears !== null && data?.experienceYears !== undefined
            ? String(data.experienceYears)
            : '0'
        );
      } catch (err) {
        const msg =
          err instanceof GuideServiceError || err instanceof Error
            ? err.message
            : 'Gagal memuat profil pemandu.';
        if (options.silent) {
          onNotify(msg, 'error');
        } else {
          setLoadError(msg);
        }
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [onNotify]
  );

  useEffect(() => {
    void loadGuideProfile();
  }, [loadGuideProfile]);

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) {
        URL.revokeObjectURL(avatarPreviewUrl);
      }
    };
  }, [avatarPreviewUrl]);

  function handleAvatarFileChange(event: ChangeEvent<HTMLInputElement>) {
    setAvatarError(null);
    const file = event.target.files?.[0] ?? null;

    if (avatarPreviewUrl) {
      URL.revokeObjectURL(avatarPreviewUrl);
      setAvatarPreviewUrl(null);
    }

    if (!file) {
      setSelectedAvatarFile(null);
      return;
    }

    const ext = file.name.toLowerCase().split('.').pop() ?? '';
    const mime = file.type.toLowerCase();
    if (!ALLOWED_AVATAR_EXTS.has(ext) || (mime && !ALLOWED_AVATAR_TYPES.has(mime))) {
      setSelectedAvatarFile(null);
      event.target.value = '';
      setAvatarError('Format avatar harus berupa JPG, JPEG, PNG, atau WEBP.');
      return;
    }

    if (file.size <= 0 || file.size > MAX_AVATAR_BYTES) {
      setSelectedAvatarFile(null);
      event.target.value = '';
      setAvatarError('Ukuran file avatar maksimal 2 MB.');
      return;
    }

    setSelectedAvatarFile(file);
    setAvatarPreviewUrl(URL.createObjectURL(file));
  }

  async function handleUploadAvatar() {
    if (!selectedAvatarFile) {
      setAvatarError('Pilih foto avatar terlebih dahulu.');
      return;
    }

    setAvatarError(null);
    setIsUploadingAvatar(true);

    try {
      await guideService.uploadGuideAvatar(selectedAvatarFile);
      await refreshProfile();
      setSelectedAvatarFile(null);
      if (avatarPreviewUrl) {
        URL.revokeObjectURL(avatarPreviewUrl);
        setAvatarPreviewUrl(null);
      }
      if (avatarInputRef.current) {
        avatarInputRef.current.value = '';
      }
      onNotify('Foto avatar pemandu berhasil diperbarui.', 'success');
    } catch (err) {
      const msg =
        err instanceof GuideServiceError || err instanceof Error
          ? err.message
          : 'Gagal mengunggah foto avatar.';
      setAvatarError(msg);
      onNotify(msg, 'error');
    } finally {
      setIsUploadingAvatar(false);
    }
  }

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const parsedExp = Number(experienceInput);
    if (
      experienceInput.trim() === '' ||
      !Number.isFinite(parsedExp) ||
      parsedExp < 0 ||
      !Number.isInteger(parsedExp)
    ) {
      setFormError('Pengalaman tahun harus berupa angka bulat minimal 0.');
      return;
    }

    setIsSavingProfile(true);
    try {
      const updated = await guideService.updateMyGuideProfile(bioInput, parsedExp);
      setGuideProfile(updated);
      setBioInput(updated.bio ?? '');
      setExperienceInput(
        updated.experienceYears !== null ? String(updated.experienceYears) : '0'
      );
      onNotify('Profil pemandu berhasil disimpan.', 'success');
    } catch (err) {
      const msg =
        err instanceof GuideServiceError || err instanceof Error
          ? err.message
          : 'Gagal menyimpan profil pemandu.';
      setFormError(msg);
      onNotify(msg, 'error');
    } finally {
      setIsSavingProfile(false);
    }
  }

  const verificationInfo = getVerificationBadgeInfo(guideProfile);
  const displayedAvatarSrc = avatarPreviewUrl ?? profile?.avatar_url ?? undefined;
  const isBusy = isSavingProfile || isUploadingAvatar || isRefreshing;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#172C28]">
            Profil Pemandu
          </h1>
          <p className="mt-1 text-sm text-[#343C39]">
            Kelola foto avatar, ringkasan bio, dan pengalaman lapangan Anda yang
            terhubung langsung ke Supabase.
          </p>
        </div>

        <button
          type="button"
          disabled={isLoading || isBusy}
          onClick={() => void loadGuideProfile({ silent: true })}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#172C28]/20 bg-[#FAF9F5] px-4 text-xs font-semibold text-[#172C28] transition-colors hover:bg-[#172C28]/5 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isLoading || isRefreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>
            {isLoading || isRefreshing ? 'Memuat...' : 'Muat Ulang'}
          </span>
        </button>
      </div>

      {isLoading ? (
        <DashboardTableSkeleton />
      ) : loadError ? (
        <EmptyState
          variant="error"
          title="Gagal memuat profil pemandu"
          description={loadError}
          action={
            <button
              type="button"
              onClick={() => void loadGuideProfile()}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#172C28] px-4 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] cursor-pointer"
            >
              Coba Lagi
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Ringkasan Identitas & Avatar */}
          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-6 space-y-5">
              <div className="flex items-center gap-4">
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[#172C28]/12 bg-[#172C28]">
                  <SafeImage
                    key={displayedAvatarSrc ?? 'no-avatar'}
                    src={displayedAvatarSrc}
                    alt={`Avatar ${profile?.full_name ?? 'Pemandu'}`}
                    fallbackTitle={getInitials(profile?.full_name)}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-lg font-bold text-[#172C28]">
                    {profile?.full_name ?? '-'}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-[#343C39]">
                    {user?.email ?? '-'}
                  </p>
                  <p className="mt-1.5 text-xs font-semibold">
                    <span className="text-[#343C39] font-normal">Status: </span>
                    <span className={verificationInfo.toneClass}>
                      {verificationInfo.label}
                    </span>
                  </p>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-3 border-t border-[#172C28]/10 pt-4 text-xs">
                <div>
                  <dt className="text-[#343C39]">Nomor HP</dt>
                  <dd className="mt-0.5 font-medium tabular-nums text-[#172C28]">
                    {profile?.phone ?? '-'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#343C39]">Role Akun</dt>
                  <dd className="mt-0.5 font-semibold text-[#172C28]">
                    {profile ? getRoleDisplayLabel(profile.role) : 'Guide'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#343C39]">Pengalaman</dt>
                  <dd className="mt-0.5 font-medium tabular-nums text-[#172C28]">
                    {guideProfile?.experienceYears !== null &&
                    guideProfile?.experienceYears !== undefined
                      ? `${guideProfile.experienceYears} tahun`
                      : 'Belum diisi'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#343C39]">Pembaruan Terakhir</dt>
                  <dd className="mt-0.5 font-medium tabular-nums text-[#172C28]">
                    {guideProfile?.updatedAt
                      ? formatJoinedDateID(guideProfile.updatedAt)
                      : '-'}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[#343C39]">Bio Tersimpan</dt>
                  <dd className="mt-0.5 leading-relaxed text-[#172C28]">
                    {guideProfile?.bio?.trim()
                      ? guideProfile.bio
                      : 'Belum ada bio profil pemandu.'}
                  </dd>
                </div>
              </dl>

              {/* Upload Avatar */}
              <div className="border-t border-[#172C28]/10 pt-4 space-y-3">
                <div>
                  <label
                    htmlFor="guide-avatar-input"
                    className="block text-xs font-semibold text-[#172C28]"
                  >
                    Foto Avatar Pemandu
                  </label>
                  <p className="mt-0.5 text-[11px] text-[#343C39]">
                    Format JPG, JPEG, PNG, atau WEBP. Maksimal 2 MB.
                  </p>
                </div>

                {avatarError && (
                  <p
                    role="alert"
                    className="rounded-lg border border-red-800/20 bg-red-50 px-3 py-2 text-xs text-red-900"
                  >
                    {avatarError}
                  </p>
                )}

                <input
                  ref={avatarInputRef}
                  id="guide-avatar-input"
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  disabled={isBusy}
                  onChange={handleAvatarFileChange}
                  className="block w-full text-xs text-[#343C39] file:mr-3 file:rounded-lg file:border file:border-[#172C28]/20 file:bg-[#F5F3ED] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[#172C28] hover:file:bg-[#172C28]/5 disabled:opacity-50 cursor-pointer"
                />

                {selectedAvatarFile && (
                  <p className="text-[11px] tabular-nums text-[#343C39]">
                    File dipilih: {selectedAvatarFile.name} (
                    {(selectedAvatarFile.size / 1024 / 1024).toFixed(2)} MB)
                  </p>
                )}

                <button
                  type="button"
                  disabled={!selectedAvatarFile || isBusy}
                  onClick={() => void handleUploadAvatar()}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#172C28] px-4 text-xs font-semibold text-[#F5F3ED] transition-colors hover:bg-[#223E39] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isUploadingAvatar ? 'Mengunggah Avatar...' : 'Unggah & Simpan Avatar'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Form Edit Bio & Pengalaman */}
          <div className="lg:col-span-7">
            <form
              onSubmit={(e) => void handleSaveProfile(e)}
              className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-6 space-y-5"
            >
              <div>
                <h2 className="font-display text-lg font-bold text-[#172C28]">
                  {guideProfile
                    ? 'Edit Profil Profesional'
                    : 'Lengkapi Profil Profesional'}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#343C39]">
                  {guideProfile
                    ? 'Perbarui ringkasan keahlian jalur dan lama pengalaman memandu Anda. Status verifikasi dikelola oleh Admin atau Owner.'
                    : 'Baris profil pemandu belum lengkap. Isi bio dan pengalaman tahun Anda untuk melengkapi profil verifikasi.'}
                </p>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-800/20 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-900"
                >
                  {formError}
                </div>
              )}

              <div>
                <label
                  htmlFor="guide-experience-years"
                  className="mb-1.5 block text-xs font-medium text-[#343C39]"
                >
                  Pengalaman Lapangan (Tahun)
                </label>
                <input
                  id="guide-experience-years"
                  type="number"
                  min={0}
                  step={1}
                  required
                  disabled={isBusy}
                  value={experienceInput}
                  onChange={(e) => setExperienceInput(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-3 text-sm tabular-nums text-[#172C28] focus:border-[#172C28] focus:outline-none disabled:opacity-60 sm:max-w-xs"
                />
              </div>

              <div>
                <label
                  htmlFor="guide-bio"
                  className="mb-1.5 block text-xs font-medium text-[#343C39]"
                >
                  Bio &amp; Spesialisasi Jalur
                </label>
                <textarea
                  id="guide-bio"
                  rows={5}
                  maxLength={1500}
                  disabled={isBusy}
                  value={bioInput}
                  onChange={(e) => setBioInput(e.target.value)}
                  placeholder="Ceritakan pengalaman memandu, rute gunung yang dikuasai, manajemen keselamatan, serta pendekatan logistik Anda..."
                  className="w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] p-3 text-sm leading-relaxed text-[#172C28] focus:border-[#172C28] focus:outline-none disabled:opacity-60"
                />
                <p className="mt-1 text-right text-[11px] tabular-nums text-[#343C39]">
                  {bioInput.length} / 1500 karakter
                </p>
              </div>

              <div className="flex flex-col gap-3 border-t border-[#172C28]/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-[#343C39]">
                  Status Verifikasi:{' '}
                  <strong className={verificationInfo.toneClass}>
                    {verificationInfo.label}
                  </strong>
                </p>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex h-10 items-center justify-center rounded-lg bg-[#172C28] px-5 text-xs font-semibold text-[#F5F3ED] transition-colors hover:bg-[#223E39] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isSavingProfile ? 'Menyimpan...' : 'Simpan Profil Pemandu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
