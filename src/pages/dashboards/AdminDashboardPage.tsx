import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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
import { UserManagementSection } from '../../components/admin/UserManagementSection';
import { useAuth } from '../../hooks/useAuth';
import { getRoleDisplayLabel } from '../../services/authService';
import { destinationService } from '../../services/destinationService';
import { guideService } from '../../services/guideService';
import { previewStore } from '../../services/previewStore';
import { tripService } from '../../services/tripService';
import { AdminTripSummary, Destination, Guide } from '../../types';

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

  const [activeSection, setActiveSection] = useState<string>(() =>
    initialSection === 'users' && !isOwner ? 'trips' : initialSection
  );
  const [adminTrips, setAdminTrips] = useState<AdminTripSummary[]>([]);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([]);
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
    try {
      const [tripsData, guidesData, destinationsData] = await Promise.all([
        tripService.getAdminTrips(),
        guideService.getGuides(),
        destinationService.getDestinations('Semua', { activeOnly: false }),
      ]);
      setAdminTrips(tripsData);
      setGuides(guidesData);
      setDestinations(destinationsData);
    } catch {
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  async function handleResetPreviewData() {
    previewStore.resetAll();
    await loadAdminData();
    notify('Data pratinjau dikembalikan ke kondisi awal.', 'info');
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
              <p className="text-xs text-[#343C39]">Total Rute Trip (Pratinjau)</p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#172C28]">
                {adminTrips.length}
              </p>
            </div>
            <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-5">
              <p className="text-xs text-[#343C39]">Destinasi Gunung</p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#172C28]">
                {destinations.filter((d) => d.isActive).length} aktif /{' '}
                {destinations.length}
              </p>
            </div>
            <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-5">
              <p className="text-xs text-[#343C39]">Pemandu Terdaftar</p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#172C28]">
                {guides.length}
              </p>
            </div>
          </div>

          {activeSection === 'trips' && (
            <TripManagementSection
              trips={adminTrips}
              destinations={destinations}
              guides={guides}
              onRefresh={loadAdminData}
              onNotify={notify}
            />
          )}

          {activeSection === 'destinations' && (
            <DestinationManagementSection
              destinations={destinations}
              onRefresh={loadAdminData}
              onNotify={notify}
            />
          )}

          {activeSection === 'guides' && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#172C28]">
                Direktori &amp; Verifikasi Pemandu
              </h1>
              <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-5">
                <div className="divide-y divide-[#172C28]/10">
                  {guides.map((guide) => (
                    <div
                      key={guide.id}
                      className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="font-display text-sm font-bold text-[#172C28]">
                          {guide.name}
                        </p>
                        <p className="mt-0.5 text-xs text-[#343C39]">
                          {guide.roleTitle} · {guide.baseRegion}
                        </p>
                      </div>
                      <Link
                        to={`/guides/${guide.slug}`}
                        className="inline-flex h-9 items-center rounded-lg border border-[#172C28]/20 px-3.5 text-xs font-semibold text-[#172C28] hover:bg-[#172C28]/5 whitespace-nowrap shrink-0"
                      >
                        Tinjau Profil
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            </div>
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
                Ringkasan Operasional &amp; Penyimpanan Pratinjau
              </h1>
              <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-6 space-y-4 text-sm leading-relaxed text-[#343C39]">
                <p>
                  Perubahan pada Manajemen Trip, Jadwal Keberangkatan, dan Manajemen
                  Destinasi saat ini disimpan di penyimpanan sementara browser
                  (<code className="text-xs font-semibold text-[#172C28]">previewStore</code>)
                  agar konsisten dengan halaman katalog dan kalender detail selama sesi
                  pengujian. Fitur belum terhubung ke database produksi Supabase.
                </p>
                <div>
                  <button
                    type="button"
                    onClick={handleResetPreviewData}
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#172C28]/20 px-4 text-xs font-semibold text-[#172C28] hover:bg-[#172C28]/5 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset Data Pratinjau ke Awal</span>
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
