import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Layers, Map, RotateCcw, ShieldCheck, Users } from 'lucide-react';
import {
  DashboardLayout,
  DashboardNavItem,
} from '../../components/layout/DashboardLayout';
import { RoleGuard } from '../../components/auth/RoleGuard';
import { DashboardTableSkeleton } from '../../components/ui/LoadingSkeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Toast, ToastMessage } from '../../components/ui/Toast';
import { TripManagementSection } from '../../components/admin/TripManagementSection';
import { DestinationManagementSection } from '../../components/admin/DestinationManagementSection';
import { GuideVerificationSection } from '../../components/admin/GuideVerificationSection';
import { UserManagementSection } from '../../components/admin/UserManagementSection';
import { useAuth } from '../../hooks/useAuth';
import { getRoleDisplayLabel } from '../../services/authService';
import { destinationService } from '../../services/destinationService';
import { guideService } from '../../services/guideService';
import { previewStore } from '../../services/previewStore';
import { tripService } from '../../services/tripService';
import {
  AdminGuideRecord,
  AdminTripSummary,
  Destination,
} from '../../types';

export type AdminDashboardSection =
  | 'trips'
  | 'destinations'
  | 'guides'
  | 'users'
  | 'operations';

interface AdminDashboardPageProps {
  initialSection?: AdminDashboardSection;
}

const BASE_ADMIN_NAV: DashboardNavItem[] = [
  { id: 'trips', label: 'Manajemen Trip', icon: <Layers className="h-4 w-4" /> },
  {
    id: 'destinations',
    label: 'Manajemen Destinasi',
    icon: <Map className="h-4 w-4" />,
  },
  { id: 'guides', label: 'Verifikasi Pemandu', icon: <ShieldCheck className="h-4 w-4" /> },
  {
    id: 'operations',
    label: 'Ringkasan Operasional',
    icon: <Compass className="h-4 w-4" />,
  },
];

export function AdminDashboardPage({
  initialSection = 'trips',
}: AdminDashboardPageProps) {
  const { profile, user } = useAuth();
  const isOwner = profile?.role === 'owner';
  const canAccessAdminGuides =
    Boolean(profile?.is_active) &&
    (profile?.role === 'admin' || profile?.role === 'owner');

  const [activeSection, setActiveSection] = useState<string>(() =>
    initialSection === 'users' && !isOwner ? 'trips' : initialSection
  );
  const prevSectionRef = useRef<string>(activeSection);
  const [adminTrips, setAdminTrips] = useState<AdminTripSummary[]>([]);
  const [adminTripsError, setAdminTripsError] = useState<string | null>(null);
  const [adminGuides, setAdminGuides] = useState<AdminGuideRecord[]>([]);
  const [adminGuidesError, setAdminGuidesError] = useState<string | null>(null);
  const [adminGuidesCount, setAdminGuidesCount] = useState<number | null>(null);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [destinationsError, setDestinationsError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const navItems = useMemo<DashboardNavItem[]>(() => {
    if (!isOwner) return BASE_ADMIN_NAV;
    return [
      BASE_ADMIN_NAV[0],
      BASE_ADMIN_NAV[1],
      BASE_ADMIN_NAV[2],
      {
        id: 'users',
        label: 'Manajemen Pengguna',
        icon: <Users className="h-4 w-4" />,
      },
      BASE_ADMIN_NAV[3],
    ];
  }, [isOwner]);

  useEffect(() => {
    if (initialSection === 'users') {
      setActiveSection(isOwner ? 'users' : 'trips');
    } else {
      setActiveSection(initialSection);
    }
  }, [initialSection, isOwner]);

  const notify = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'success') => {
      setToast({
        id: String(Date.now()),
        type,
        message,
      });
    },
    []
  );

  const loadAdminData = useCallback(async () => {
    setLoadError(false);
    setAdminTripsError(null);
    setAdminGuidesError(null);
    setDestinationsError(null);
    try {
      const [destinationsResult, adminGuidesResult] = await Promise.all([
        destinationService
          .getDestinations('Semua', { activeOnly: false })
          .then((data) => ({ data, error: null as string | null }))
          .catch((err: unknown) => ({
            data: [] as Destination[],
            error:
              err instanceof Error
                ? err.message
                : 'Gagal memuat daftar destinasi dari server.',
          })),
        canAccessAdminGuides
          ? guideService
              .listAdminGuides()
              .then((data) => ({ data, error: null as string | null }))
              .catch((err: unknown) => ({
                data: null as AdminGuideRecord[] | null,
                error:
                  err instanceof Error
                    ? err.message
                    : 'Gagal memuat daftar pemandu dari server.',
              }))
          : Promise.resolve({
              data: null as AdminGuideRecord[] | null,
              error:
                'Hanya akun Admin atau Owner yang aktif yang dapat mengakses daftar pemandu.',
            }),
      ]);

      const resolvedGuides = adminGuidesResult.data ?? [];
      const tripsResult = await tripService
        .getAdminTrips(resolvedGuides)
        .then((data) => ({ data, error: null as string | null }))
        .catch((err: unknown) => ({
          data: [] as AdminTripSummary[],
          error:
            err instanceof Error
              ? err.message
              : 'Gagal memuat daftar trip dari Supabase.',
        }));

      setAdminTrips(tripsResult.data);
      setAdminTripsError(tripsResult.error);
      setDestinations(destinationsResult.data);
      setDestinationsError(destinationsResult.error);
      setAdminGuides(resolvedGuides);
      setAdminGuidesError(adminGuidesResult.error);
      setAdminGuidesCount(
        adminGuidesResult.data !== null ? adminGuidesResult.data.length : null
      );
    } catch {
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }, [canAccessAdminGuides]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  useEffect(() => {
    const previousSection = prevSectionRef.current;
    prevSectionRef.current = activeSection;

    if (
      activeSection !== 'trips' ||
      previousSection === 'trips' ||
      isLoading ||
      !canAccessAdminGuides
    ) {
      return;
    }

    let isMounted = true;

    async function refreshGuidesForTrips() {
      try {
        const latestGuides = await guideService.listAdminGuides();
        if (!isMounted) return;
        const latestTrips = await tripService.getAdminTrips(latestGuides);
        if (!isMounted) return;
        setAdminGuides(latestGuides);
        setAdminGuidesError(null);
        setAdminGuidesCount(latestGuides.length);
        setAdminTrips(latestTrips);
        setAdminTripsError(null);
      } catch {
        // Pertahankan daftar pemandu yang sudah dimuat jika refresh latar belakang gagal.
      }
    }

    void refreshGuidesForTrips();
    return () => {
      isMounted = false;
    };
  }, [activeSection, isLoading, canAccessAdminGuides]);

  async function handleResetPreviewData() {
    previewStore.resetAll();
    await loadAdminData();
    notify('Data pratinjau lokal dikembalikan ke kondisi awal.', 'info');
  }

  return (
    <DashboardLayout
      roleLabel={profile ? getRoleDisplayLabel(profile.role) : 'Admin'}
      userName={profile?.full_name ?? user?.email ?? 'Operasional MOUNTAIN TRIP'}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      navItems={navItems}
    >
      {isLoading ? (
        <DashboardTableSkeleton />
      ) : loadError ? (
        <EmptyState
          variant="error"
          title="Gagal memuat Admin Dashboard"
          description="Terjadi kendala saat membaca data katalog, jadwal, dan destinasi."
        />
      ) : (
        <>
          {/* Summary Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-5">
              <p className="text-xs text-[#343C39]">Total Paket Trip (Supabase)</p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#172C28]">
                {adminTripsError ? '-' : adminTrips.length}
              </p>
            </div>
            <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-5">
              <p className="text-xs text-[#343C39]">Destinasi Gunung</p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#172C28]">
                {destinationsError
                  ? '-'
                  : `${destinations.filter((d) => d.isActive).length} aktif / ${destinations.length}`}
              </p>
            </div>
            <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-5">
              <p className="text-xs text-[#343C39]">Pemandu Terdaftar</p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#172C28]">
                {adminGuidesCount !== null ? adminGuidesCount : '-'}
              </p>
            </div>
          </div>

          {activeSection === 'trips' && (
            <>
              {adminTripsError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-800/20 bg-red-50 px-4 py-3 text-xs text-red-900"
                >
                  {adminTripsError}
                </div>
              )}
              <TripManagementSection
                trips={adminTrips}
                destinations={destinations}
                guides={adminGuides}
                guidesError={adminGuidesError}
                onRefresh={loadAdminData}
                onNotify={notify}
              />
            </>
          )}

          {activeSection === 'destinations' && (
            <DestinationManagementSection
              destinations={destinations}
              destinationsError={destinationsError}
              onRefresh={loadAdminData}
              onNotify={notify}
            />
          )}

          {activeSection === 'guides' && (
            <GuideVerificationSection
              onNotify={notify}
              onCountChange={setAdminGuidesCount}
            />
          )}

          {activeSection === 'users' && (
            <RoleGuard
              allowedRoles={['owner']}
              fallback={
                <EmptyState
                  variant="error"
                  title="Akses Terbatas"
                  description="Menu Manajemen Pengguna hanya dapat diakses oleh akun dengan peran Owner."
                />
              }
            >
              <UserManagementSection onNotify={notify} />
            </RoleGuard>
          )}

          {activeSection === 'operations' && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#172C28]">
                Ringkasan Operasional &amp; Status Migrasi
              </h1>
              <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-6 space-y-4 text-sm leading-relaxed text-[#343C39]">
                <p>
                  Manajemen Trip (termasuk multi-guide, itinerary, dan galeri media),
                  Manajemen Destinasi &amp; Rute, serta Verifikasi Pemandu sudah
                  terhubung ke database Supabase. Penyimpanan sementara{' '}
                  <code className="text-xs font-semibold text-[#172C28]">previewStore</code>{' '}
                  hanya masih dipertahankan untuk modul pratinjau booking sebelum tahap
                  integrasi transaksi berikutnya.
                </p>
                <div>
                  <button
                    type="button"
                    onClick={handleResetPreviewData}
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#172C28]/20 px-4 text-xs font-semibold text-[#172C28] hover:bg-[#172C28]/5 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset Data Pratinjau Lokal</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </DashboardLayout>
  );
}
