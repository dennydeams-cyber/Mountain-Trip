import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import {
  guideService,
  GuideServiceError,
} from '../../services/guideService';
import type { AdminGuideRecord, GuideVerificationStatus } from '../../types';
import { formatJoinedDateID } from '../../utils/formatters';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { EmptyState } from '../ui/EmptyState';
import { Toast, ToastMessage } from '../ui/Toast';

interface GuideVerificationSectionProps {
  onNotify?: (message: string, type?: 'success' | 'error' | 'info') => void;
  onCountChange?: (count: number) => void;
}

type VerificationFilter = 'all' | GuideVerificationStatus | 'no_profile';

interface PendingReviewAction {
  guide: AdminGuideRecord;
  nextStatus: 'verified' | 'rejected';
}

function getVerificationLabel(status: GuideVerificationStatus | null): string {
  switch (status) {
    case 'verified':
      return 'Verified';
    case 'pending':
      return 'Pending';
    case 'rejected':
      return 'Rejected';
    default:
      return 'Profil belum dibuat';
  }
}

function getVerificationTextClass(status: GuideVerificationStatus | null): string {
  switch (status) {
    case 'verified':
      return 'text-[#172C28]';
    case 'pending':
      return 'text-amber-800';
    case 'rejected':
      return 'text-red-900';
    default:
      return 'text-[#343C39]';
  }
}

export function GuideVerificationSection({
  onNotify,
  onCountChange,
}: GuideVerificationSectionProps) {
  const { profile } = useAuth();
  const [guides, setGuides] = useState<AdminGuideRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<VerificationFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [pendingReview, setPendingReview] =
    useState<PendingReviewAction | null>(null);
  const [isMutating, setIsMutating] = useState<boolean>(false);
  const [localToast, setLocalToast] = useState<ToastMessage | null>(null);

  const canReview =
    Boolean(profile?.is_active) &&
    (profile?.role === 'admin' || profile?.role === 'owner');

  const notify = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'success') => {
      if (onNotify) {
        onNotify(message, type);
        return;
      }
      setLocalToast({
        id: String(Date.now()),
        type,
        message,
      });
    },
    [onNotify]
  );

  const loadGuides = useCallback(
    async (options: { silent?: boolean } = {}) => {
      if (!canReview) {
        setGuides([]);
        setIsLoading(false);
        setIsRefreshing(false);
        setErrorMessage(
          'Halaman ini hanya dapat diakses oleh akun Admin atau Owner yang aktif.'
        );
        return;
      }

      if (options.silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setErrorMessage(null);

      try {
        const data = await guideService.listAdminGuides();
        setGuides(data);
        onCountChange?.(data.length);
      } catch (err) {
        const msg =
          err instanceof GuideServiceError || err instanceof Error
            ? err.message
            : 'Terjadi kesalahan saat memuat daftar pemandu.';
        if (options.silent) {
          notify(msg, 'error');
        } else {
          setErrorMessage(msg);
        }
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [canReview, notify, onCountChange]
  );

  useEffect(() => {
    void loadGuides();
  }, [loadGuides]);

  function handleRequestReview(
    guide: AdminGuideRecord,
    nextStatus: 'verified' | 'rejected'
  ) {
    if (!canReview) {
      notify(
        'Akses ditolak. Hanya akun Admin atau Owner aktif yang dapat memverifikasi pemandu.',
        'error'
      );
      return;
    }

    if (!guide.hasGuideProfile) {
      notify(
        'Profil pemandu belum dibuat sehingga belum dapat diverifikasi.',
        'info'
      );
      return;
    }

    if (nextStatus === 'verified' && !guide.isActive) {
      notify(
        'Akun pemandu sedang nonaktif sehingga tidak dapat diverifikasi.',
        'error'
      );
      return;
    }

    if (guide.verificationStatus === nextStatus) {
      return;
    }

    setPendingReview({ guide, nextStatus });
  }

  async function handleConfirmReview() {
    if (!pendingReview) return;

    if (!canReview) {
      setPendingReview(null);
      notify(
        'Akses ditolak. Hanya akun Admin atau Owner aktif yang dapat memverifikasi pemandu.',
        'error'
      );
      return;
    }

    setIsMutating(true);
    try {
      await guideService.reviewGuideVerification(
        pendingReview.guide.userId,
        pendingReview.nextStatus
      );
      await loadGuides({ silent: true });
      notify(
        `Status verifikasi "${pendingReview.guide.fullName}" berhasil diperbarui menjadi ${getVerificationLabel(pendingReview.nextStatus)}.`,
        'success'
      );
      setPendingReview(null);
    } catch (err) {
      setPendingReview(null);
      notify(
        err instanceof GuideServiceError || err instanceof Error
          ? err.message
          : 'Gagal memperbarui status verifikasi pemandu.',
        'error'
      );
    } finally {
      setIsMutating(false);
    }
  }

  const filteredGuides = guides.filter((g) => {
    if (statusFilter === 'no_profile') {
      if (g.hasGuideProfile) return false;
    } else if (statusFilter !== 'all') {
      if (g.verificationStatus !== statusFilter) return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        g.fullName.toLowerCase().includes(q) ||
        g.email.toLowerCase().includes(q) ||
        (g.phone ?? '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const confirmDialogConfig = pendingReview
    ? pendingReview.nextStatus === 'verified'
      ? {
          title: 'Verifikasi Pemandu?',
          description: `Pemandu "${pendingReview.guide.fullName}" (${pendingReview.guide.email}) akan ditandai sebagai Verified.`,
          confirmLabel: 'Ya, Verifikasi',
          destructive: false,
        }
      : {
          title: 'Tolak Verifikasi Pemandu?',
          description: `Status verifikasi pemandu "${pendingReview.guide.fullName}" (${pendingReview.guide.email}) akan diubah menjadi Rejected.`,
          confirmLabel: 'Tolak Pemandu',
          destructive: true,
        }
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#172C28]">
            Direktori &amp; Verifikasi Pemandu
          </h1>
          <p className="mt-1 text-sm text-[#343C39]">
            Tinjau profil profesional dan status verifikasi seluruh akun dengan
            peran Guide langsung dari Supabase.
          </p>
        </div>

        <button
          type="button"
          disabled={isLoading || isRefreshing || isMutating}
          onClick={() => void loadGuides()}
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

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#172C28]/12 bg-[#FAF9F5] p-1">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'pending', label: 'Pending' },
              { id: 'verified', label: 'Verified' },
              { id: 'rejected', label: 'Rejected' },
              { id: 'no_profile', label: 'Profil Belum Dibuat' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStatusFilter(opt.id)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === opt.id
                  ? 'bg-[#172C28] text-[#F5F3ED]'
                  : 'text-[#343C39] hover:text-[#172C28]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Cari nama, email, atau nomor HP..."
          aria-label="Cari pemandu"
          className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-xs text-[#172C28] focus:border-[#172C28] focus:outline-none sm:w-64"
        />
      </div>

      {/* Loading State */}
      {isLoading ? (
        <div
          className="overflow-hidden rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-5 space-y-3"
          aria-busy="true"
          aria-label="Memuat daftar pemandu"
        >
          {[0, 1, 2, 3].map((rowIdx) => (
            <div
              key={rowIdx}
              className="grid grid-cols-2 gap-4 border-b border-[#172C28]/8 pb-3 last:border-b-0 last:pb-0 sm:grid-cols-8"
            >
              <div className="h-4 rounded bg-[#172C28]/10" />
              <div className="h-4 rounded bg-[#172C28]/10" />
              <div className="hidden h-4 rounded bg-[#172C28]/8 sm:block" />
              <div className="hidden h-4 rounded bg-[#172C28]/8 sm:block" />
              <div className="hidden h-4 rounded bg-[#172C28]/8 sm:block" />
              <div className="hidden h-4 rounded bg-[#172C28]/8 sm:block" />
              <div className="hidden h-4 rounded bg-[#172C28]/8 sm:block" />
              <div className="hidden h-4 rounded bg-[#172C28]/8 sm:block" />
            </div>
          ))}
        </div>
      ) : errorMessage ? (
        <EmptyState
          variant="error"
          title="Gagal memuat daftar pemandu"
          description={errorMessage}
          action={
            <button
              type="button"
              onClick={() => void loadGuides()}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#172C28] px-4 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] cursor-pointer"
            >
              Coba Lagi
            </button>
          }
        />
      ) : guides.length === 0 ? (
        <EmptyState
          title="Belum ada akun pemandu"
          description="Akun pengguna dengan peran Guide akan muncul di sini setelah ditetapkan oleh Owner."
        />
      ) : filteredGuides.length === 0 ? (
        <EmptyState
          title="Tidak ada pemandu yang cocok"
          description="Sesuaikan filter status verifikasi atau kata kunci pencarian untuk melihat daftar pemandu."
          action={
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setSearchQuery('');
              }}
              className="inline-flex h-9 items-center rounded-lg border border-[#172C28]/20 px-4 text-xs font-semibold text-[#172C28] hover:bg-[#172C28]/5 cursor-pointer"
            >
              Reset Filter
            </button>
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] lg:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#172C28]/10 text-xs text-[#343C39]">
                  <th className="px-4 py-3.5 font-medium">Nama</th>
                  <th className="px-4 py-3.5 font-medium">Email</th>
                  <th className="px-4 py-3.5 font-medium">Nomor HP</th>
                  <th className="px-4 py-3.5 font-medium">Bio</th>
                  <th className="px-4 py-3.5 font-medium">Pengalaman</th>
                  <th className="px-4 py-3.5 font-medium">Status Akun</th>
                  <th className="px-4 py-3.5 font-medium">Status Verifikasi</th>
                  <th className="px-4 py-3.5 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#172C28]/10">
                {filteredGuides.map((entry) => {
                  const busy = isMutating || isRefreshing;
                  const verifyDisabled =
                    busy ||
                    !entry.hasGuideProfile ||
                    !entry.isActive ||
                    entry.verificationStatus === 'verified';
                  const rejectDisabled =
                    busy ||
                    !entry.hasGuideProfile ||
                    entry.verificationStatus === 'rejected';

                  return (
                    <tr key={entry.userId} className="hover:bg-[#F5F3ED]/60">
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-[#172C28]">
                          {entry.fullName}
                        </p>
                        {entry.createdAt && (
                          <p className="mt-0.5 text-[11px] tabular-nums text-[#343C39]">
                            Bergabung {formatJoinedDateID(entry.createdAt)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#343C39]">
                        {entry.email}
                      </td>
                      <td className="px-4 py-3.5 text-xs tabular-nums text-[#343C39]">
                        {entry.phone ?? '-'}
                      </td>
                      <td className="max-w-[220px] px-4 py-3.5 text-xs text-[#343C39]">
                        <p
                          className="line-clamp-2"
                          title={entry.bio ?? undefined}
                        >
                          {entry.bio ?? 'Belum diisi'}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs tabular-nums text-[#172C28] whitespace-nowrap">
                        {entry.experienceYears !== null
                          ? `${entry.experienceYears} tahun`
                          : '-'}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium whitespace-nowrap">
                        <span
                          className={
                            entry.isActive ? 'text-[#172C28]' : 'text-red-900'
                          }
                        >
                          {entry.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold whitespace-nowrap">
                        <span
                          className={getVerificationTextClass(
                            entry.verificationStatus
                          )}
                        >
                          {getVerificationLabel(entry.verificationStatus)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={verifyDisabled}
                            title={
                              !entry.hasGuideProfile
                                ? 'Profil pemandu belum dibuat'
                                : !entry.isActive
                                  ? 'Akun pemandu sedang nonaktif'
                                  : entry.verificationStatus === 'verified'
                                    ? 'Pemandu sudah terverifikasi'
                                    : 'Verifikasi pemandu'
                            }
                            onClick={() =>
                              handleRequestReview(entry, 'verified')
                            }
                            className="inline-flex h-8 items-center justify-center rounded-md border border-[#172C28]/25 px-2.5 text-xs font-medium text-[#172C28] transition-colors hover:bg-[#172C28]/5 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Verifikasi
                          </button>

                          <button
                            type="button"
                            disabled={rejectDisabled}
                            title={
                              !entry.hasGuideProfile
                                ? 'Profil pemandu belum dibuat'
                                : entry.verificationStatus === 'rejected'
                                  ? 'Pemandu sudah berstatus rejected'
                                  : 'Tolak verifikasi pemandu'
                            }
                            onClick={() =>
                              handleRequestReview(entry, 'rejected')
                            }
                            className="inline-flex h-8 items-center justify-center rounded-md border border-red-800/25 px-2.5 text-xs font-medium text-red-900 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Tolak
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card Layout */}
          <div className="grid grid-cols-1 gap-4 lg:hidden">
            {filteredGuides.map((entry) => {
              const busy = isMutating || isRefreshing;
              const verifyDisabled =
                busy ||
                !entry.hasGuideProfile ||
                !entry.isActive ||
                entry.verificationStatus === 'verified';
              const rejectDisabled =
                busy ||
                !entry.hasGuideProfile ||
                entry.verificationStatus === 'rejected';

              return (
                <div
                  key={entry.userId}
                  className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-display text-base font-bold text-[#172C28]">
                        {entry.fullName}
                      </p>
                      <p className="truncate text-xs text-[#343C39]">
                        {entry.email}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        entry.isActive ? 'text-[#172C28]' : 'text-red-900'
                      }`}
                    >
                      {entry.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>

                  <dl className="grid grid-cols-2 gap-2 border-t border-[#172C28]/10 pt-2.5 text-xs">
                    <div>
                      <dt className="text-[#343C39]">Nomor HP</dt>
                      <dd className="font-medium tabular-nums text-[#172C28]">
                        {entry.phone ?? '-'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#343C39]">Pengalaman</dt>
                      <dd className="font-medium tabular-nums text-[#172C28]">
                        {entry.experienceYears !== null
                          ? `${entry.experienceYears} tahun`
                          : '-'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#343C39]">Status Verifikasi</dt>
                      <dd
                        className={`font-semibold ${getVerificationTextClass(
                          entry.verificationStatus
                        )}`}
                      >
                        {getVerificationLabel(entry.verificationStatus)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#343C39]">Bergabung</dt>
                      <dd className="font-medium tabular-nums text-[#172C28]">
                        {entry.createdAt
                          ? formatJoinedDateID(entry.createdAt)
                          : '-'}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-[#343C39]">Bio</dt>
                      <dd className="mt-0.5 text-[#172C28] leading-relaxed">
                        {entry.bio ?? 'Belum diisi'}
                      </dd>
                    </div>
                  </dl>

                  <div className="grid grid-cols-2 gap-2.5 border-t border-[#172C28]/10 pt-3">
                    <button
                      type="button"
                      disabled={verifyDisabled}
                      onClick={() => handleRequestReview(entry, 'verified')}
                      className="inline-flex h-10 items-center justify-center rounded-lg border border-[#172C28]/25 px-4 text-xs font-semibold text-[#172C28] transition-colors hover:bg-[#172C28]/5 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                    >
                      Verifikasi
                    </button>
                    <button
                      type="button"
                      disabled={rejectDisabled}
                      onClick={() => handleRequestReview(entry, 'rejected')}
                      className="inline-flex h-10 items-center justify-center rounded-lg border border-red-800/25 px-4 text-xs font-semibold text-red-900 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                    >
                      Tolak
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <ConfirmDialog
        isOpen={Boolean(pendingReview && confirmDialogConfig)}
        title={confirmDialogConfig?.title ?? ''}
        description={confirmDialogConfig?.description ?? ''}
        confirmLabel={confirmDialogConfig?.confirmLabel ?? 'Ya, Lanjutkan'}
        destructive={confirmDialogConfig?.destructive ?? false}
        isSubmitting={isMutating}
        onConfirm={() => void handleConfirmReview()}
        onCancel={() => {
          if (!isMutating) {
            setPendingReview(null);
          }
        }}
      />

      {!onNotify && (
        <Toast toast={localToast} onClose={() => setLocalToast(null)} />
      )}
    </div>
  );
}
