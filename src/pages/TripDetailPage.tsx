import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  Check,
  Clock,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { PublicLayout } from '../components/layout/PublicLayout';
import { SafeImage } from '../components/ui/SafeImage';
import { DetailPageSkeleton } from '../components/ui/LoadingSkeleton';
import { EmptyState } from '../components/ui/EmptyState';
import {
  DepartureCalendar,
  isDepartureBookable,
} from '../components/trips/DepartureCalendar';
import { formatRouteDifficulty } from '../services/routeService';
import {
  formatDepartureLabel,
  formatTripType,
  tripService,
} from '../services/tripService';
import { TripDetailData } from '../types';
import {
  formatDateRangeID,
  formatDateTimeID,
  formatRupiah,
} from '../utils/formatters';
import { buildWhatsAppUrl } from '../utils/whatsapp';

export function TripDetailPage() {
  const { slug } = useParams<{ slug: string }>();

  const [detail, setDetail] = useState<TripDetailData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [selectedDepartureId, setSelectedDepartureId] = useState<string>('');
  const [selectedMediaIndex, setSelectedMediaIndex] = useState(0);
  const [participants, setParticipants] = useState(2);
  const [activeTab, setActiveTab] = useState<'itinerary' | 'facilities' | 'gear'>(
    'itinerary'
  );

  useEffect(() => {
    let isMounted = true;

    async function loadTripDetail() {
      if (!slug) {
        setDetail(null);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setLoadError(false);
      try {
        const result = await tripService.getTripBySlug(slug);
        if (!isMounted) return;
        setDetail(result);
        setSelectedMediaIndex(0);

        if (result) {
          const firstBookable =
            result.departures.find((d) => isDepartureBookable(d)) ??
            result.departures[0];
          setSelectedDepartureId(firstBookable?.id ?? '');
        } else {
          setSelectedDepartureId('');
        }
        setParticipants(2);
      } catch {
        if (isMounted) setLoadError(true);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    void loadTripDetail();
    return () => {
      isMounted = false;
    };
  }, [slug]);

  if (isLoading) {
    return (
      <PublicLayout>
        <DetailPageSkeleton />
      </PublicLayout>
    );
  }

  if (loadError) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
          <EmptyState
            variant="error"
            title="Gagal memuat detail perjalanan"
            description="Terjadi gangguan saat membaca data rute pendakian dari Supabase. Silakan kembali ke katalog trip."
            action={
              <Link
                to="/trips"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#172C28] px-5 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Kembali ke Explore Trips</span>
              </Link>
            }
          />
        </div>
      </PublicLayout>
    );
  }

  if (!detail) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
          <EmptyState
            title="Trip tidak ditemukan"
            description="Rute atau paket pendakian yang Anda cari tidak tersedia, masih berstatus draft/nonaktif, atau telah dihapus."
            action={
              <Link
                to="/trips"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#172C28] px-5 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Jelajahi Semua Trip</span>
              </Link>
            }
          />
        </div>
      </PublicLayout>
    );
  }

  const { trip, departures, guides } = detail;
  const activeDeparture =
    departures.find((d) => d.id === selectedDepartureId) ?? null;

  const galleryMedia = trip.media;
  const activeMedia = galleryMedia[selectedMediaIndex] ?? null;
  const heroImageUrl = activeMedia?.publicUrl ?? trip.coverImageUrl ?? undefined;
  const heroImageAlt = activeMedia?.caption ?? trip.coverImageAlt;

  const bookableActive = activeDeparture
    ? isDepartureBookable(activeDeparture)
    : false;
  const maxAllowed =
    activeDeparture &&
    activeDeparture.availableSlots !== null &&
    activeDeparture.availableSlots > 0
      ? Math.min(activeDeparture.availableSlots, activeDeparture.maxParticipants)
      : activeDeparture?.maxParticipants ?? 8;

  const clampedParticipants = Math.max(1, Math.min(participants, maxAllowed));
  const pricePerPerson = activeDeparture?.pricePerPerson ?? 0;
  const estimatedTotal = pricePerPerson * clampedParticipants;
  const departureDisplayLabel = activeDeparture
    ? formatDepartureLabel(activeDeparture)
    : 'Belum ada jadwal aktif';

  const consultationHref = buildWhatsAppUrl(
    activeDeparture
      ? `Halo tim MOUNTAIN TRIP, saya ingin menanyakan detail rute "${trip.title}" (${formatDateRangeID(activeDeparture.startDate, activeDeparture.endDate)}, ID Jadwal: ${activeDeparture.id}) untuk ${clampedParticipants} peserta.`
      : `Halo tim MOUNTAIN TRIP, saya ingin menanyakan jadwal pendakian terbaru untuk "${trip.title}".`
  );

  return (
    <PublicLayout>
      {/* Breadcrumb & Hero Image + Gallery */}
      <section className="border-b border-[#172C28]/10 bg-[#FAF9F5] pb-10 pt-6">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link
              to="/trips"
              className="inline-flex items-center gap-2 text-xs font-semibold text-[#343C39] transition-colors hover:text-[#172C28]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Kembali ke Explore Trips</span>
            </Link>

            <div className="flex flex-wrap items-center gap-2 text-xs text-[#343C39]">
              <span>{trip.regionLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{formatTripType(trip.tripType)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatRouteDifficulty(trip.route?.difficulty)}</span>
              {trip.elevationM !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums font-medium text-[#172C28]">
                    {trip.elevationM.toLocaleString('id-ID')} mdpl
                  </span>
                </>
              )}
            </div>
          </div>

          <h1 className="mt-5 max-w-3xl font-display text-3xl font-extrabold tracking-tight text-[#172C28] sm:text-4xl">
            {trip.title}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#343C39]">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-[#172C28]" aria-hidden="true" />
              {trip.durationLabel} · {departureDisplayLabel}
            </span>
            {trip.meetingPoint && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#172C28]" aria-hidden="true" />
                Titik kumpul: {trip.meetingPoint}
              </span>
            )}
            {activeDeparture && (
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Users className="h-4 w-4 text-[#172C28]" aria-hidden="true" />
                Kuota maks {activeDeparture.maxParticipants} peserta
                {activeDeparture.availableSlots !== null
                  ? ` · Sisa ${activeDeparture.availableSlots} slot`
                  : ''}
              </span>
            )}
          </div>

          <div className="mt-6 overflow-hidden rounded-xl border border-[#172C28]/12 bg-[#172C28]">
            <div className="aspect-[16/9] max-h-[460px] w-full">
              <SafeImage
                key={heroImageUrl ?? trip.id}
                src={heroImageUrl}
                alt={heroImageAlt}
                priority
                fallbackTitle={trip.mountainName}
                className="h-full w-full object-cover"
              />
            </div>
            {activeMedia?.caption && (
              <div className="border-t border-[#F5F3ED]/10 bg-[#172C28] px-4 py-2.5 text-xs text-[#F5F3ED]/85">
                {activeMedia.caption}
              </div>
            )}
          </div>

          {galleryMedia.length > 1 && (
            <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-6">
              {galleryMedia.map((media, idx) => {
                const isSelected = idx === selectedMediaIndex;
                return (
                  <button
                    key={media.id || `${media.storagePath}-${idx}`}
                    type="button"
                    onClick={() => setSelectedMediaIndex(idx)}
                    aria-label={media.caption || `Pilih foto galeri ${idx + 1}`}
                    aria-pressed={isSelected}
                    className={`group relative aspect-[16/10] overflow-hidden rounded-lg border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#172C28] ring-2 ring-[#D9A86C]'
                        : 'border-[#172C28]/15 opacity-80 hover:opacity-100'
                    }`}
                  >
                    <SafeImage
                      src={media.publicUrl}
                      alt={media.caption || `Galeri ${trip.title} ${idx + 1}`}
                      fallbackTitle={trip.mountainName}
                      className="h-full w-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Main Content + Estimation Sidebar */}
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Left Column */}
          <div className="space-y-10 lg:col-span-8">
            {/* Interactive Departure Calendar */}
            <DepartureCalendar
              key={trip.id}
              departures={departures}
              selectedDepartureId={selectedDepartureId}
              onSelectDeparture={(depId) => setSelectedDepartureId(depId)}
            />

            <div>
              <h2 className="font-display text-xl font-bold tracking-tight text-[#172C28]">
                Ringkasan Ekspedisi &amp; Rute
              </h2>
              {trip.description && (
                <p className="mt-2.5 text-sm leading-relaxed text-[#343C39]">
                  {trip.description}
                </p>
              )}

              {(trip.route || trip.meetingInstructions || trip.cancellationPolicy) && (
                <dl className="mt-4 grid grid-cols-1 gap-4 rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-5 text-xs sm:grid-cols-2">
                  {trip.route && (
                    <div>
                      <dt className="text-[#343C39]">Jalur Pendakian</dt>
                      <dd className="mt-1 font-semibold text-[#172C28]">
                        {trip.route.name}
                        {trip.route.trailhead ? ` · Pintu: ${trip.route.trailhead}` : ''}
                      </dd>
                    </div>
                  )}
                  {trip.route?.distanceKm !== null && trip.route?.distanceKm !== undefined && (
                    <div>
                      <dt className="text-[#343C39]">Jarak &amp; Gain Elevasi</dt>
                      <dd className="mt-1 font-semibold tabular-nums text-[#172C28]">
                        {trip.route.distanceKm} km
                        {trip.route.elevationGainM !== null
                          ? ` · +${trip.route.elevationGainM.toLocaleString('id-ID')} m`
                          : ''}
                      </dd>
                    </div>
                  )}
                  {trip.meetingInstructions && (
                    <div className="sm:col-span-2">
                      <dt className="text-[#343C39]">Instruksi Titik Kumpul</dt>
                      <dd className="mt-1 leading-relaxed text-[#172C28]">
                        {trip.meetingInstructions}
                      </dd>
                    </div>
                  )}
                  {trip.cancellationPolicy && (
                    <div className="sm:col-span-2">
                      <dt className="text-[#343C39]">Kebijakan Pembatalan</dt>
                      <dd className="mt-1 leading-relaxed text-[#172C28]">
                        {trip.cancellationPolicy}
                      </dd>
                    </div>
                  )}
                </dl>
              )}
            </div>

            {/* Detail Section Tabs */}
            <div>
              <div
                role="tablist"
                aria-label="Detail rute dan perlengkapan"
                className="flex flex-wrap gap-1 border-b border-[#172C28]/12 pb-3"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'itinerary'}
                  onClick={() => setActiveTab('itinerary')}
                  className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'itinerary'
                      ? 'bg-[#172C28] text-[#F5F3ED]'
                      : 'text-[#343C39] hover:bg-[#172C28]/6 hover:text-[#172C28]'
                  }`}
                >
                  Rencana Perjalanan
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'facilities'}
                  onClick={() => setActiveTab('facilities')}
                  className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'facilities'
                      ? 'bg-[#172C28] text-[#F5F3ED]'
                      : 'text-[#343C39] hover:bg-[#172C28]/6 hover:text-[#172C28]'
                  }`}
                >
                  Termasuk &amp; Tidak Termasuk
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'gear'}
                  onClick={() => setActiveTab('gear')}
                  className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'gear'
                      ? 'bg-[#172C28] text-[#F5F3ED]'
                      : 'text-[#343C39] hover:bg-[#172C28]/6 hover:text-[#172C28]'
                  }`}
                >
                  Persyaratan &amp; Perlengkapan
                </button>
              </div>

              {activeTab === 'itinerary' && (
                <div className="mt-6 space-y-4">
                  {trip.itineraries.length === 0 ? (
                    <EmptyState
                      title="Belum ada detail itinerary"
                      description="Rencana perjalanan harian untuk trip ini sedang dilengkapi oleh tim pemandu."
                    />
                  ) : (
                    trip.itineraries.map((dayItem) => (
                      <div
                        key={dayItem.id}
                        className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-display text-xs font-bold text-[#C28F51]">
                            Hari {String(dayItem.dayNumber).padStart(2, '0')}
                          </span>
                          {dayItem.activityTime && (
                            <span className="inline-flex items-center gap-1 text-xs tabular-nums text-[#343C39]">
                              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                              {dayItem.activityTime}
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1.5 font-display text-base font-bold text-[#172C28]">
                          {dayItem.title}
                        </h3>
                        {dayItem.description && (
                          <p className="mt-2 text-sm leading-relaxed text-[#343C39]">
                            {dayItem.description}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === 'facilities' && (
                <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-5">
                    <h3 className="font-display text-base font-bold text-[#172C28]">
                      Sudah Termasuk Paket
                    </h3>
                    {trip.inclusions.length === 0 ? (
                      <p className="mt-3 text-xs text-[#343C39]">
                        Belum ada rincian fasilitas termasuk.
                      </p>
                    ) : (
                      <ul className="mt-3 space-y-2 text-sm text-[#343C39]">
                        {trip.inclusions.map((item) => (
                          <li key={item} className="flex items-start gap-2.5">
                            <Check
                              className="mt-0.5 h-4 w-4 shrink-0 text-[#172C28]"
                              aria-hidden="true"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-5">
                    <h3 className="font-display text-base font-bold text-[#172C28]">
                      Belum Termasuk
                    </h3>
                    {trip.exclusions.length === 0 ? (
                      <p className="mt-3 text-xs text-[#343C39]">
                        Belum ada rincian biaya tidak termasuk.
                      </p>
                    ) : (
                      <ul className="mt-3 space-y-2 text-sm text-[#343C39]">
                        {trip.exclusions.map((item) => (
                          <li key={item} className="flex items-start gap-2.5">
                            <span
                              aria-hidden="true"
                              className="font-semibold text-[#C28F51]"
                            >
                              —
                            </span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'gear' && (
                <div className="mt-6 rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-5">
                  <h3 className="font-display text-base font-bold text-[#172C28]">
                    Persyaratan &amp; Perlengkapan Wajib Peserta
                  </h3>
                  <p className="mt-1 text-xs text-[#343C39]">
                    Pemandu akan memeriksa kelengkapan perlengkapan ini sebelum
                    keberangkatan.
                  </p>
                  {trip.requirements.length === 0 ? (
                    <p className="mt-4 text-xs text-[#343C39]">
                      Belum ada daftar persyaratan khusus yang tercatat.
                    </p>
                  ) : (
                    <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {trip.requirements.map((gear) => (
                        <li
                          key={gear}
                          className="flex items-start gap-2.5 rounded-lg border border-[#172C28]/10 bg-[#F5F3ED] p-3 text-sm text-[#172C28]"
                        >
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#172C28]" />
                          <span>{gear}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Assigned Guides (Multi-Guide) */}
            <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-6 space-y-4">
              <div>
                <p className="text-xs font-medium text-[#343C39]">
                  Tim Pemandu Ekspedisi ({guides.length})
                </p>
                <h2 className="mt-0.5 font-display text-lg font-bold text-[#172C28]">
                  Lead &amp; Asisten Pemandu Bertugas
                </h2>
              </div>

              {guides.length === 0 ? (
                <p className="text-xs text-[#343C39]">
                  Informasi pemandu publik belum tersedia untuk trip ini.
                </p>
              ) : (
                <div className="divide-y divide-[#172C28]/10">
                  {guides.map((guideItem) => (
                    <div
                      key={guideItem.id}
                      className="flex flex-col justify-between gap-4 py-4 first:pt-1 last:pb-1 sm:flex-row sm:items-center"
                    >
                      <div className="flex items-center gap-4">
                        {guideItem.avatarUrl ? (
                          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[#172C28]">
                            <SafeImage
                              src={guideItem.avatarUrl}
                              alt={guideItem.fullName}
                              fallbackTitle={guideItem.initials}
                              className="h-full w-full object-cover"
                            />
                          </div>
                        ) : (
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-[#172C28] font-display text-base font-bold text-[#D9A86C]">
                            {guideItem.initials}
                          </div>
                        )}
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-base font-bold text-[#172C28]">
                              {guideItem.fullName}
                            </h3>
                            <span
                              className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                                guideItem.isLeadGuide
                                  ? 'bg-[#172C28] text-[#D9A86C]'
                                  : 'border border-[#172C28]/20 text-[#343C39]'
                              }`}
                            >
                              {guideItem.isLeadGuide ? 'Lead Guide' : 'Asisten Pemandu'}
                            </span>
                          </div>
                          <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#343C39]">
                            <ShieldCheck
                              className="h-3.5 w-3.5 text-[#172C28]"
                              aria-hidden="true"
                            />
                            <span>
                              {guideItem.experienceYears !== null
                                ? `${guideItem.experienceYears} tahun pengalaman lapangan`
                                : 'Pemandu Terverifikasi'}
                            </span>
                          </p>
                        </div>
                      </div>

                      <Link
                        to={`/guides/${guideItem.id}`}
                        className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#172C28]/20 px-4 text-xs font-semibold text-[#172C28] transition-colors hover:bg-[#172C28]/5 whitespace-nowrap shrink-0"
                      >
                        <span>Lihat Profil Pemandu</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Cost Estimator & Selected Departure Summary */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24 rounded-xl border border-[#172C28]/15 bg-[#FAF9F5] p-6">
              <div className="border-b border-[#172C28]/10 pb-4">
                <p className="text-xs text-[#343C39]">Estimasi Biaya Keberangkatan</p>
                {activeDeparture ? (
                  <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#172C28]">
                    {formatRupiah(pricePerPerson)}
                    <span className="text-sm font-normal text-[#343C39]"> / pendaki</span>
                  </p>
                ) : (
                  <p className="mt-1 font-display text-lg font-bold text-[#172C28]">
                    Belum Ada Jadwal Terbuka
                  </p>
                )}
              </div>

              <div className="mt-5 space-y-4">
                {activeDeparture && (
                  <div className="rounded-lg border border-[#172C28]/12 bg-[#F5F3ED] p-3 text-xs">
                    <p className="text-[#343C39]">Jadwal Terpilih di Kalender</p>
                    <p className="mt-1 font-display text-sm font-bold text-[#172C28]">
                      {formatDateRangeID(
                        activeDeparture.startDate,
                        activeDeparture.endDate
                      )}
                    </p>
                    <p className="mt-1 tabular-nums text-[#343C39]">
                      Batas booking: {formatDateTimeID(activeDeparture.bookingDeadline)} ·{' '}
                      {activeDeparture.availableSlots !== null
                        ? `${activeDeparture.availableSlots} slot tersisa`
                        : `Kuota maks ${activeDeparture.maxParticipants} peserta`}
                    </p>
                    {!bookableActive && (
                      <p className="mt-1.5 font-semibold text-red-900">
                        Jadwal ini tidak dapat dipesan. Pilih tanggal tersedia lain di
                        kalender.
                      </p>
                    )}
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#343C39]">
                    Simulasi Jumlah Peserta
                  </label>
                  <div className="flex items-center justify-between rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-3 py-2">
                    <button
                      type="button"
                      disabled={!bookableActive}
                      onClick={() => setParticipants((p) => Math.max(1, p - 1))}
                      aria-label="Kurangi jumlah peserta"
                      className="flex h-8 w-8 items-center justify-center rounded-md text-[#172C28] hover:bg-[#172C28]/10 disabled:opacity-40 cursor-pointer"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="font-display text-sm font-bold tabular-nums text-[#172C28]">
                      {clampedParticipants} Peserta
                    </span>
                    <button
                      type="button"
                      disabled={!bookableActive}
                      onClick={() =>
                        setParticipants((p) => Math.min(maxAllowed, p + 1))
                      }
                      aria-label="Tambah jumlah peserta"
                      className="flex h-8 w-8 items-center justify-center rounded-md text-[#172C28] hover:bg-[#172C28]/10 disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {activeDeparture && (
                  <div className="flex items-center justify-between border-t border-[#172C28]/10 pt-4 text-sm">
                    <span className="text-[#343C39]">Estimasi Total</span>
                    <span className="font-display text-lg font-bold tabular-nums text-[#172C28]">
                      {formatRupiah(estimatedTotal)}
                    </span>
                  </div>
                )}

                <a
                  href={consultationHref}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#172C28] px-5 text-sm font-semibold text-[#F5F3ED] transition-colors hover:bg-[#223E39] whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="h-4 w-4 text-[#D9A86C]" aria-hidden="true" />
                  <span>Tanya Jadwal via WhatsApp</span>
                </a>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </PublicLayout>
  );
}
