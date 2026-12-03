import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Calendar, ClipboardList, User, Users } from 'lucide-react';
import {
  DashboardLayout,
  DashboardNavItem,
} from '../../components/layout/DashboardLayout';
import { GuideCertificatesSection } from '../../components/guide/GuideCertificatesSection';
import { GuideProfileSection } from '../../components/guide/GuideProfileSection';
import { DashboardTableSkeleton } from '../../components/ui/LoadingSkeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Toast, ToastMessage } from '../../components/ui/Toast';
import { useAuth } from '../../hooks/useAuth';
import { getRoleDisplayLabel } from '../../services/authService';
import { guideService } from '../../services/guideService';
import { Guide, GuideScheduleItem } from '../../types';

const GUIDE_NAV: DashboardNavItem[] = [
  { id: 'schedules', label: 'Jadwal Memimpin', icon: <Calendar className="h-4 w-4" /> },
  { id: 'roster', label: 'Daftar Peserta', icon: <Users className="h-4 w-4" /> },
  { id: 'readiness', label: 'Kesiapan Jalur', icon: <ClipboardList className="h-4 w-4" /> },
  { id: 'profile', label: 'Profil Pemandu', icon: <User className="h-4 w-4" /> },
  { id: 'certificates', label: 'Sertifikat', icon: <Award className="h-4 w-4" /> },
];

export function GuideDashboardPage() {
  const { profile, user } = useAuth();
  const [activeSection, setActiveSection] = useState('schedules');
  const [activeGuide, setActiveGuide] = useState<Guide | null>(null);
  const [schedules, setSchedules] = useState<GuideScheduleItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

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

  useEffect(() => {
    let isMounted = true;

    async function loadGuideDashboard() {
      setIsLoading(true);
      setLoadError(false);
      try {
        const [guidesData, scheduleData] = await Promise.all([
          guideService.getGuides(),
          guideService.getGuideSchedules(),
        ]);
        if (!isMounted) return;
        setActiveGuide(guidesData[0] ?? null);
        setSchedules(scheduleData);
      } catch {
        if (isMounted) setLoadError(true);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadGuideDashboard();
    return () => {
      isMounted = false;
    };
  }, []);

  const totalRoster = schedules.reduce((sum, item) => sum + item.rosterCount, 0);
  const totalCapacity = schedules.reduce((sum, item) => sum + item.maxCapacity, 0);

  return (
    <DashboardLayout
      roleLabel={profile ? getRoleDisplayLabel(profile.role) : 'Guide'}
      userName={profile?.full_name ?? activeGuide?.name ?? user?.email ?? 'Pemandu'}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      navItems={GUIDE_NAV}
    >
      {activeSection === 'profile' ? (
        <GuideProfileSection onNotify={notify} />
      ) : activeSection === 'certificates' ? (
        <GuideCertificatesSection onNotify={notify} />
      ) : isLoading ? (
        <DashboardTableSkeleton />
      ) : loadError ? (
        <EmptyState
          variant="error"
          title="Gagal memuat pratinjau Guide Dashboard"
          description="Terjadi kendala saat mengambil jadwal pemandu."
        />
      ) : (
        <>
          {activeSection === 'schedules' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold tracking-tight text-[#172C28]">
                    Jadwal Memimpin Ekspedisi
                  </h1>
                  <p className="mt-1 text-sm text-[#343C39]">
                    Struktur portal pemandu untuk mengelola roster pendaki, briefing
                    pra-naik, dan kesiapan logistik jalur.
                  </p>
                </div>
                {activeGuide && (
                  <Link
                    to={`/guides/${activeGuide.slug}`}
                    className="inline-flex h-10 items-center rounded-lg border border-[#172C28]/20 px-4 text-xs font-semibold text-[#172C28] hover:bg-[#172C28]/5 whitespace-nowrap shrink-0"
                  >
                    Lihat Profil Publik
                  </Link>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-5">
                  <p className="text-xs text-[#343C39]">Keberangkatan Terjadwal</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#172C28]">
                    {schedules.length}
                  </p>
                </div>
                <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-5">
                  <p className="text-xs text-[#343C39]">Total Kuota Terisi (Pratinjau)</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#172C28]">
                    {totalRoster} / {totalCapacity}
                  </p>
                </div>
                <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-5">
                  <p className="text-xs text-[#343C39]">Riwayat Ekspedisi</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#172C28]">
                    {activeGuide?.expeditionsCompleted ?? 0}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#172C28]/12 bg-[#FAF9F5]">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#172C28]/10 text-xs text-[#343C39]">
                      <th className="px-5 py-3.5 font-medium">Rute Ekspedisi</th>
                      <th className="px-5 py-3.5 font-medium">Tanggal</th>
                      <th className="px-5 py-3.5 font-medium">Pintu Jalur</th>
                      <th className="px-5 py-3.5 text-right font-medium">Peserta</th>
                      <th className="px-5 py-3.5 font-medium">Status Persiapan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#172C28]/10">
                    {schedules.map((row) => (
                      <tr key={row.id} className="hover:bg-[#F5F3ED]/60">
                        <td className="px-5 py-3.5 font-medium text-[#172C28]">
                          {row.tripTitle}
                        </td>
                        <td className="px-5 py-3.5 tabular-nums text-[#343C39]">
                          {row.departureDate}
                        </td>
                        <td className="px-5 py-3.5 text-[#343C39]">{row.trailhead}</td>
                        <td className="px-5 py-3.5 text-right font-medium tabular-nums text-[#172C28]">
                          {row.rosterCount}/{row.maxCapacity}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-[#343C39]">
                          {row.readinessState}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeSection === 'roster' && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#172C28]">
                Daftar Peserta &amp; Kontak Darurat
              </h1>
              <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-6 text-sm text-[#343C39]">
                Daftar peserta per jadwal keberangkatan akan dimuat langsung dari tabel
                booking Supabase pada tahap integrasi berikutnya.
              </div>
            </div>
          )}

          {activeSection === 'readiness' && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#172C28]">
                Kesiapan Jalur &amp; Logistik Porter
              </h1>
              <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-6 text-sm text-[#343C39]">
                Catatan kondisi cuaca basecamp, alokasi porter, dan verifikasi perlengkapan
                P3K disiapkan di modul ini.
              </div>
            </div>
          )}
        </>
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </DashboardLayout>
  );
}
