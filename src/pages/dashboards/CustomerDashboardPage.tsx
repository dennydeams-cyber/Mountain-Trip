import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  CheckSquare,
  Compass,
  FileText,
  User,
} from 'lucide-react';
import {
  DashboardLayout,
  DashboardNavItem,
} from '../../components/layout/DashboardLayout';
import { DashboardTableSkeleton } from '../../components/ui/LoadingSkeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../hooks/useAuth';
import { getRoleDisplayLabel } from '../../services/authService';
import { tripService } from '../../services/tripService';
import {
  DashboardPreviewBooking,
  TripWithSummary,
} from '../../types';
import { formatDateID } from '../../utils/formatters';

const CUSTOMER_NAV: DashboardNavItem[] = [
  { id: 'overview', label: 'Ringkasan Pendakian', icon: <Compass className="h-4 w-4" /> },
  { id: 'trips', label: 'Rencana Trip', icon: <Calendar className="h-4 w-4" /> },
  { id: 'gear', label: 'Checklist Perlengkapan', icon: <CheckSquare className="h-4 w-4" /> },
  { id: 'profile', label: 'Profil & Kesehatan', icon: <User className="h-4 w-4" /> },
];

const INITIAL_GEAR_CHECKLIST = [
  { id: 'g1', item: 'Sepatu trekking ber-grip vibram', checked: true },
  { id: 'g2', item: 'Jaket tahan angin & hujan', checked: true },
  { id: 'g3', item: 'Headlamp + baterai cadangan', checked: false },
  { id: 'g4', item: 'Surat keterangan sehat dokter (H-2)', checked: false },
];

export function CustomerDashboardPage() {
  const { profile, user } = useAuth();
  const [activeSection, setActiveSection] = useState('overview');
  const [gearList, setGearList] = useState(INITIAL_GEAR_CHECKLIST);
  const [bookings, setBookings] = useState<DashboardPreviewBooking[]>([]);
  const [suggestedTrips, setSuggestedTrips] = useState<TripWithSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function loadCustomerPreview() {
      setIsLoading(true);
      setLoadError(false);
      try {
        const [bookingData, tripData] = await Promise.all([
          tripService.getCustomerPreviewBookings(),
          tripService.getFeaturedTrips(),
        ]);
        if (!isMounted) return;
        setBookings(bookingData);
        setSuggestedTrips(tripData);
      } catch {
        if (isMounted) setLoadError(true);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadCustomerPreview();
    return () => {
      isMounted = false;
    };
  }, []);

  function toggleGear(id: string) {
    setGearList((prev) =>
      prev.map((entry) =>
        entry.id === id ? { ...entry, checked: !entry.checked } : entry
      )
    );
  }

  return (
    <DashboardLayout
      roleLabel={profile ? getRoleDisplayLabel(profile.role) : 'Customer'}
      userName={profile?.full_name ?? user?.email ?? 'Pendaki'}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      navItems={CUSTOMER_NAV}
    >
      {isLoading ? (
        <DashboardTableSkeleton />
      ) : loadError ? (
        <EmptyState
          variant="error"
          title="Gagal memuat pratinjau Customer Dashboard"
          description="Terjadi kendala saat mengambil data pratinjau."
        />
      ) : (
        <>
          {activeSection === 'overview' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold tracking-tight text-[#172C28]">
                    Ringkasan Pendakian
                  </h1>
                  <p className="mt-1 text-sm text-[#343C39]">
                    Struktur panel pendaki untuk memantau jadwal, pemandu, dan kesiapan
                    perlengkapan.
                  </p>
                </div>
                <Link
                  to="/trips"
                  className="inline-flex h-10 items-center rounded-lg bg-[#172C28] px-4 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] whitespace-nowrap shrink-0"
                >
                  Jelajahi Trip Baru
                </Link>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-5">
                  <p className="text-xs text-[#343C39]">Rencana Trip (Pratinjau)</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#172C28]">
                    {bookings.length}
                  </p>
                </div>
                <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-5">
                  <p className="text-xs text-[#343C39]">Checklist Siap</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#172C28]">
                    {gearList.filter((g) => g.checked).length} / {gearList.length}
                  </p>
                </div>
                <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-5">
                  <p className="text-xs text-[#343C39]">Status Akun</p>
                  <p className="mt-2 font-display text-base font-bold text-[#172C28]">
                    {profile?.is_active ? 'Terverifikasi & Aktif' : 'Aktif'}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-5">
                <div className="flex items-center justify-between border-b border-[#172C28]/10 pb-3">
                  <h2 className="font-display text-base font-bold text-[#172C28]">
                    Daftar Rencana Pendakian (Data Sementara)
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveSection('trips')}
                    className="text-xs font-semibold text-[#172C28] hover:underline cursor-pointer"
                  >
                    Lihat semua
                  </button>
                </div>
                <div className="divide-y divide-[#172C28]/10">
                  {bookings.map((booking) => (
                    <div
                      key={booking.id}
                      className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="font-display text-sm font-bold text-[#172C28]">
                          {booking.tripTitle}
                        </p>
                        <p className="mt-1 text-xs tabular-nums text-[#343C39]">
                          {booking.departureDate} · {booking.participants} peserta ·
                          Pemandu: {booking.guideName}
                        </p>
                      </div>
                      <span className="text-xs font-medium text-[#343C39]">
                        {booking.statusLabel}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeSection === 'trips' && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#172C28]">
                Rencana Trip &amp; Simpanan Rute
              </h1>
              <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-5">
                {suggestedTrips.length === 0 ? (
                  <p className="text-xs text-[#343C39]">
                    Belum ada paket trip terpublikasi saat ini.
                  </p>
                ) : (
                  <div className="divide-y divide-[#172C28]/10">
                    {suggestedTrips.map(({ trip, nextDeparture }) => (
                      <div
                        key={trip.id}
                        className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="font-display text-sm font-bold text-[#172C28]">
                            {trip.title}
                          </p>
                          <p className="mt-1 text-xs text-[#343C39]">
                            {nextDeparture
                              ? nextDeparture.scheduleLabel ??
                                formatDateID(nextDeparture.startDate)
                              : 'Jadwal segera hadir'}{' '}
                            · {trip.meetingPoint ?? trip.mountainName}
                          </p>
                        </div>
                        <Link
                          to={`/trips/${trip.slug}`}
                          className="inline-flex h-9 items-center rounded-lg border border-[#172C28]/20 px-3.5 text-xs font-semibold text-[#172C28] hover:bg-[#172C28]/5 whitespace-nowrap shrink-0"
                        >
                          Buka Detail Trip
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeSection === 'gear' && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#172C28]">
                Checklist Perlengkapan Pribadi
              </h1>
              <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-5">
                <p className="mb-4 text-xs text-[#343C39]">
                  Simulasi checklist interaktif lokal (belum tersimpan ke database).
                </p>
                <div className="space-y-2.5">
                  {gearList.map((gear) => (
                    <label
                      key={gear.id}
                      className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg border border-[#172C28]/10 bg-[#F5F3ED] px-4 py-2 text-sm text-[#172C28]"
                    >
                      <input
                        type="checkbox"
                        checked={gear.checked}
                        onChange={() => toggleGear(gear.id)}
                        className="h-4 w-4 accent-[#172C28]"
                      />
                      <span className={gear.checked ? 'text-[#343C39] line-through' : ''}>
                        {gear.item}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeSection === 'profile' && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#172C28]">
                Profil &amp; Data Darurat Pendaki
              </h1>
              <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-6">
                <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-[#343C39]">Nama Lengkap</p>
                    <p className="mt-1 font-medium text-[#172C28]">
                      {profile?.full_name ?? '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#343C39]">Email</p>
                    <p className="mt-1 font-medium text-[#172C28]">
                      {user?.email ?? '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#343C39]">Nomor Telepon / WhatsApp</p>
                    <p className="mt-1 font-medium tabular-nums text-[#172C28]">
                      {profile?.phone ?? '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#343C39]">Peran Akun</p>
                    <p className="mt-1 font-medium text-[#172C28]">
                      {profile ? getRoleDisplayLabel(profile.role) : '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#343C39]">Surat Keterangan Sehat</p>
                    <p className="mt-1 inline-flex items-center gap-1.5 font-medium text-[#343C39]">
                      <FileText className="h-4 w-4" aria-hidden="true" />
                      Slot unggah dokumen tahap berikutnya
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
}
