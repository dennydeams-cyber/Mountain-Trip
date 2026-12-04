import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, RotateCcw, ShieldCheck } from 'lucide-react';
import { PublicLayout } from '../components/layout/PublicLayout';
import { SafeImage } from '../components/ui/SafeImage';
import { SectionHeader } from '../components/ui/SectionHeader';
import { TopographicGraphic } from '../components/ui/TopographicGraphic';
import { CardGridSkeleton } from '../components/ui/LoadingSkeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { TripSearchBar } from '../components/trips/TripSearchBar';
import { TripCard } from '../components/trips/TripCard';
import { GuideCard } from '../components/guides/GuideCard';
import { PrivateTripModal } from '../components/trips/PrivateTripModal';
import { destinationService } from '../services/destinationService';
import { guideService, GuideServiceError } from '../services/guideService';
import { summarizeRouteDifficulties } from '../services/routeService';
import { tripService } from '../services/tripService';
import {
  Destination,
  PublicGuideRecord,
  TripWithSummary,
} from '../types';

interface HomeHighlights {
  heroMedia: { imageUrl: string; imageAlt: string };
  privateMedia: { imageUrl: string; imageAlt: string };
  howItWorksSteps: Array<{ stepNumber: string; title: string; description: string }>;
}

export function HomePage() {
  const [privateModalOpen, setPrivateModalOpen] = useState(false);
  const [featuredTrips, setFeaturedTrips] = useState<TripWithSummary[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [guides, setGuides] = useState<PublicGuideRecord[]>([]);
  const [highlights, setHighlights] = useState<HomeHighlights | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isLoadingDestinations, setIsLoadingDestinations] = useState(true);
  const [destinationsError, setDestinationsError] = useState<string | null>(null);
  const [isLoadingGuides, setIsLoadingGuides] = useState(true);
  const [guidesError, setGuidesError] = useState<string | null>(null);

  const loadPublicDestinations = useCallback(async () => {
    setIsLoadingDestinations(true);
    setDestinationsError(null);
    try {
      const data = await destinationService.getDestinations();
      setDestinations(data);
    } catch (err) {
      setDestinations([]);
      setDestinationsError(
        err instanceof Error
          ? err.message
          : 'Gagal memuat daftar destinasi gunung dari server.'
      );
    } finally {
      setIsLoadingDestinations(false);
    }
  }, []);

  const loadPublicGuides = useCallback(async () => {
    setIsLoadingGuides(true);
    setGuidesError(null);
    try {
      const publicGuides = await guideService.listPublicVerifiedGuides();
      setGuides(publicGuides.slice(0, 3));
    } catch (err) {
      setGuides([]);
      setGuidesError(
        err instanceof GuideServiceError || err instanceof Error
          ? err.message
          : 'Gagal memuat daftar pemandu terverifikasi.'
      );
    } finally {
      setIsLoadingGuides(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadHomeData() {
      setIsLoading(true);
      setLoadError(false);
      try {
        const [tripsData, highlightsData] = await Promise.all([
          tripService.getFeaturedTrips(),
          tripService.getHomeHighlights(),
        ]);

        if (!isMounted) return;
        setFeaturedTrips(tripsData);
        setHighlights(highlightsData);
      } catch {
        if (isMounted) setLoadError(true);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    void loadHomeData();
    void loadPublicDestinations();
    void loadPublicGuides();
    return () => {
      isMounted = false;
    };
  }, [loadPublicDestinations, loadPublicGuides]);

  const photoDestinations = destinations.slice(0, 3);
  const contourDestinations = destinations.slice(3, 6);

  return (
    <PublicLayout>
      {/* 2. Hero Section */}
      <section className="relative overflow-hidden bg-[#172C28]">
        <div className="relative min-h-[540px] lg:min-h-[620px]">
          <SafeImage
            src={highlights?.heroMedia.imageUrl}
            alt={
              highlights?.heroMedia.imageAlt ??
              'Panorama pegunungan Nusantara saat fajar'
            }
            priority
            fallbackTitle="MOUNTAIN TRIP"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#172C28]/90 via-[#172C28]/65 to-[#172C28]/30" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#172C28]/80 via-transparent to-[#172C28]/25" />

          <div className="relative z-10 mx-auto flex min-h-[540px] max-w-6xl flex-col justify-center px-4 py-20 sm:px-6 lg:min-h-[620px] lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-medium tracking-wide text-[#D9A86C]">
                Ekspedisi Gunung Nusantara · Pemandu Bersertifikat APGI
              </p>

              <h1 className="mt-4 font-display text-4xl font-extrabold leading-[1.1] tracking-tight text-[#F5F3ED] sm:text-5xl lg:text-[3.5rem]">
                Jelajahi Puncak Nusantara dengan Standar Ekspedisi Profesional
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#F5F3ED]/85 sm:text-lg">
                Temukan jadwal Open Trip, Private Trip, hingga ekspedisi lintas jalur bersama
                pemandu lapangan terverifikasi dan logistik pegunungan yang transparan.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to="/trips"
                  className="inline-flex h-12 items-center gap-2.5 rounded-lg bg-[#D9A86C] px-6 text-sm font-bold text-[#172C28] transition-colors duration-150 hover:bg-[#C28F51] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F3ED] whitespace-nowrap shrink-0"
                >
                  <span>Jelajahi Jadwal Trip</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>

                <button
                  type="button"
                  onClick={() => setPrivateModalOpen(true)}
                  className="inline-flex h-12 items-center gap-2 rounded-lg border border-[#F5F3ED]/30 bg-[#172C28]/50 px-5 text-sm font-medium text-[#F5F3ED] backdrop-blur-xs transition-colors duration-150 hover:border-[#D9A86C] hover:text-[#D9A86C] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Rencanakan Private Trip</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Search Trip Bar */}
      <section className="relative z-20 mx-auto -mt-10 max-w-6xl px-4 sm:px-6 lg:px-8">
        <TripSearchBar destinations={destinations} />
      </section>

      {/* 4. Featured Trips */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <SectionHeader
          kicker="Keberangkatan Pilihan"
          title="Jadwal Pendakian Terkurasi"
          description="Rute-rute unggulan dengan rasio pemandu terjaga, perizinan taman nasional resmi, dan perlengkapan camp berstandar ekspedisi."
          action={
            <Link
              to="/trips"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#172C28] underline-offset-4 hover:underline whitespace-nowrap shrink-0"
            >
              <span>Lihat semua trip</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />

        <div className="mt-8">
          {isLoading ? (
            <CardGridSkeleton count={3} />
          ) : loadError ? (
            <EmptyState
              variant="error"
              title="Gagal memuat jadwal pilihan"
              description="Terjadi kendala saat mengambil data paket pendakian dari Supabase."
            />
          ) : featuredTrips.length === 0 ? (
            <EmptyState
              title="Belum ada trip terpublikasi"
              description="Paket pendakian yang telah dipublikasikan admin akan tampil di bagian ini."
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {featuredTrips.map(({ trip, nextDeparture, leadGuide, guides: tripGuides }) => (
                <TripCard
                  key={trip.id}
                  trip={trip}
                  nextDeparture={nextDeparture}
                  guideName={leadGuide?.fullName ?? 'Pemandu Terdaftar'}
                  coGuideCount={Math.max(0, tripGuides.length - 1)}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. Popular Destinations */}
      <section className="border-y border-[#172C28]/10 bg-[#FAF9F5] py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            kicker="Koridor Pegunungan Indonesia"
            title="Destinasi Populer"
            description="Dari kaldera vulkanik Nusa Tenggara hingga sabana dataran tinggi Jawa dan atap Sumatra."
            action={
              <Link
                to="/destinations"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#172C28] underline-offset-4 hover:underline whitespace-nowrap shrink-0"
              >
                <span>Semua destinasi</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            }
          />

          <div className="mt-8">
            {isLoadingDestinations ? (
              <CardGridSkeleton count={3} />
            ) : destinationsError ? (
              <EmptyState
                variant="error"
                title="Gagal memuat destinasi populer"
                description={destinationsError}
                action={
                  <button
                    type="button"
                    onClick={() => void loadPublicDestinations()}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#172C28] px-4 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Coba Lagi</span>
                  </button>
                }
              />
            ) : destinations.length === 0 ? (
              <EmptyState
                title="Belum ada destinasi aktif"
                description="Destinasi gunung aktif yang ditambahkan admin akan tampil di sini."
              />
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
                {photoDestinations.map((dest, idx) => {
                  const photoColClass =
                    photoDestinations.length === 1
                      ? 'aspect-[16/9] md:col-span-12'
                      : photoDestinations.length === 2
                        ? 'aspect-[16/10] md:col-span-6'
                        : idx === 0
                          ? 'aspect-[16/10] md:col-span-6'
                          : 'aspect-[4/3] md:col-span-3 md:aspect-auto';

                  return (
                    <Link
                      key={dest.id}
                      to={`/trips?destination=${encodeURIComponent(dest.name)}`}
                      className={`group relative overflow-hidden rounded-xl border border-[#172C28]/12 bg-[#172C28] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#172C28] ${photoColClass}`}
                    >
                      {dest.imageUrl ? (
                        <>
                          <SafeImage
                            key={dest.imageUrl ?? dest.id}
                            src={dest.imageUrl}
                            alt={dest.name}
                            fallbackTitle={dest.name}
                            className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                          />
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#172C28]/90 via-[#172C28]/30 to-transparent" />
                          <div className="absolute inset-x-0 bottom-0 p-5 text-[#F5F3ED]">
                            <div className="flex items-center gap-2 text-xs text-[#D9A86C]">
                              <span>{dest.province ?? dest.region ?? 'Indonesia'}</span>
                              {dest.elevationM !== null && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="tabular-nums">
                                    {dest.elevationM.toLocaleString('id-ID')} mdpl
                                  </span>
                                </>
                              )}
                            </div>
                            <h3 className="mt-1 font-display text-xl font-bold tracking-tight">
                              {dest.name}
                            </h3>
                            <p className="mt-1 text-xs text-[#F5F3ED]/80">
                              {summarizeRouteDifficulties(dest.routes)} ·{' '}
                              {dest.activeTripsCountStatus === 'ok' &&
                              dest.activeTripsCount !== null
                                ? `${dest.activeTripsCount} jadwal`
                                : 'Jadwal tidak tersedia'}
                            </p>
                          </div>
                        </>
                      ) : (
                        <div className="flex h-full flex-col justify-between bg-[#172C28]">
                          <TopographicGraphic
                            elevationMeters={dest.elevationM}
                            label={dest.name}
                            province={dest.province ?? dest.region}
                          />
                          <div className="flex items-center justify-between border-t border-[#F5F3ED]/10 bg-[#172C28] px-6 py-3.5 text-xs text-[#F5F3ED]/80">
                            <span>
                              {summarizeRouteDifficulties(dest.routes)} ·{' '}
                              {dest.activeTripsCountStatus === 'ok' &&
                              dest.activeTripsCount !== null
                                ? `${dest.activeTripsCount} jadwal`
                                : 'Jadwal tidak tersedia'}
                            </span>
                            <span className="inline-flex items-center gap-1 font-semibold text-[#D9A86C]">
                              Lihat jadwal
                              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                            </span>
                          </div>
                        </div>
                      )}
                    </Link>
                  );
                })}

                {contourDestinations.map((dest) => {
                  const contourColClass =
                    contourDestinations.length === 1
                      ? 'md:col-span-12'
                      : contourDestinations.length === 2
                        ? 'md:col-span-6'
                        : 'md:col-span-4';

                  return (
                    <Link
                      key={dest.id}
                      to={`/trips?destination=${encodeURIComponent(dest.name)}`}
                      className={`group overflow-hidden rounded-xl border border-[#172C28]/15 transition-colors duration-150 hover:border-[#D9A86C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#172C28] ${contourColClass}`}
                    >
                      <div className="flex h-full flex-col justify-between bg-[#172C28]">
                        <TopographicGraphic
                          elevationMeters={dest.elevationM}
                          label={dest.name}
                          province={dest.province ?? dest.region}
                        />
                        <div className="flex items-center justify-between border-t border-[#F5F3ED]/10 bg-[#172C28] px-6 py-3.5 text-xs text-[#F5F3ED]/80">
                          <span>{summarizeRouteDifficulties(dest.routes)}</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#D9A86C]">
                            Lihat jadwal
                            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 6. How It Works */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <SectionHeader
          kicker="Alur Persiapan Pendakian"
          title="Bagaimana MOUNTAIN TRIP Bekerja"
          description="Dirancang agar setiap pendaki memahami profil medan, kesiapan perlengkapan, serta dukungan pemandu sebelum melangkah ke jalur."
        />

        <div className="mt-10 grid grid-cols-1 gap-8 border-t border-[#172C28]/15 pt-8 sm:grid-cols-2 lg:grid-cols-4">
          {(highlights?.howItWorksSteps ?? []).map((item) => (
            <div key={item.stepNumber} className="flex flex-col">
              <span className="font-display text-sm font-bold tabular-nums text-[#C28F51]">
                {item.stepNumber}.
              </span>
              <h3 className="mt-2 font-display text-lg font-bold tracking-tight text-[#172C28]">
                {item.title}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#343C39]">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 7. Guide Highlights */}
      <section className="border-t border-[#172C28]/10 bg-[#FAF9F5] py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            kicker="Tim Lapangan Terverifikasi"
            title="Pemandu Ekspedisi Berlisensi"
            description="Setiap keberangkatan dipimpin oleh pemandu gunung bersertifikat dengan pemahaman mendalam tentang jalur, cuaca mikro, dan pertolongan pertama alam bebas."
            action={
              <Link
                to="/guides"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#172C28] underline-offset-4 hover:underline whitespace-nowrap shrink-0"
              >
                <span>Kenali para pemandu</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            }
          />

          <div className="mt-8">
            {isLoadingGuides ? (
              <CardGridSkeleton count={3} />
            ) : guidesError ? (
              <EmptyState
                variant="error"
                title="Gagal memuat daftar pemandu"
                description={guidesError}
                action={
                  <button
                    type="button"
                    onClick={() => void loadPublicGuides()}
                    className="inline-flex h-10 items-center rounded-lg bg-[#172C28] px-4 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] cursor-pointer"
                  >
                    Coba Lagi
                  </button>
                }
              />
            ) : guides.length === 0 ? (
              <EmptyState
                title="Belum ada pemandu terverifikasi"
                description="Pemandu gunung aktif yang telah diverifikasi akan muncul di bagian ini."
              />
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                {guides.slice(0, 3).map((guide) => (
                  <GuideCard key={guide.id} guide={guide} />
                ))}
              </div>
            )}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-6 border-t border-[#172C28]/10 pt-6 text-xs text-[#343C39]">
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#172C28]" aria-hidden="true" />
              Sertifikasi Asosiasi Pemandu Gunung Indonesia (APGI)
            </span>
            <span aria-hidden="true" className="hidden sm:inline">
              ·
            </span>
            <span className="inline-flex items-center gap-2">
              <Compass className="h-4 w-4 text-[#172C28]" aria-hidden="true" />
              Rasio pemandu dan peserta terjaga di seluruh rute
            </span>
          </div>
        </div>
      </section>

      {/* 8. CTA Private Trip */}
      <section className="bg-[#F5F3ED] px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-2xl bg-[#172C28]">
          <SafeImage
            src={highlights?.privateMedia.imageUrl}
            alt={highlights?.privateMedia.imageAlt ?? 'Basecamp ekspedisi dataran tinggi'}
            fallbackTitle="Private Expedition"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#172C28]/95 via-[#172C28]/80 to-[#172C28]/45" />

          <div className="relative z-10 grid grid-cols-1 gap-8 px-6 py-12 sm:px-10 sm:py-16 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-8">
              <p className="text-xs font-medium tracking-wide text-[#D9A86C]">
                Ekspedisi Rombongan Kecil &amp; Tim Korporasi
              </p>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F5F3ED] sm:text-4xl">
                Ingin Jadwal &amp; Rute Khusus untuk Rombongan Anda?
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#F5F3ED]/80 sm:text-base">
                Sesuaikan tanggal keberangkatan, ritme pendakian, jumlah porter, hingga menu
                lapangan bersama koordinator ekspedisi kami.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row lg:col-span-4 lg:justify-end">
              <button
                type="button"
                onClick={() => setPrivateModalOpen(true)}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[#D9A86C] px-6 text-sm font-bold text-[#172C28] transition-colors hover:bg-[#C28F51] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Konsultasi Private Trip</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      <PrivateTripModal
        isOpen={privateModalOpen}
        onClose={() => setPrivateModalOpen(false)}
        destinations={destinations}
      />
    </PublicLayout>
  );
}
