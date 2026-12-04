import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Compass,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { PublicLayout } from '../components/layout/PublicLayout';
import { SafeImage } from '../components/ui/SafeImage';
import { DetailPageSkeleton } from '../components/ui/LoadingSkeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { GuideCard } from '../components/guides/GuideCard';
import { TripCard } from '../components/trips/TripCard';
import { guideService, GuideServiceError } from '../services/guideService';
import { tripService } from '../services/tripService';
import type { GuideTripSummary, PublicGuideRecord } from '../types';
import { buildWhatsAppUrl } from '../utils/whatsapp';

export function GuideProfilePage() {
  const { slug } = useParams<{ slug?: string }>();

  const [allGuides, setAllGuides] = useState<PublicGuideRecord[]>([]);
  const [assignedTrips, setAssignedTrips] = useState<GuideTripSummary[]>([]);
  const [tripsWarning, setTripsWarning] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadGuideData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    setTripsWarning(null);

    try {
      const guidesPromise = guideService.listPublicVerifiedGuides();
      const tripsPromise = slug
        ? tripService.getTripsForGuide(slug).then(
            (data) => ({ data, error: null as string | null }),
            (err: unknown) => ({
              data: [] as GuideTripSummary[],
              error:
                err instanceof Error
                  ? err.message
                  : 'Gagal memuat jadwal ekspedisi pemandu.',
            })
          )
        : Promise.resolve({ data: [] as GuideTripSummary[], error: null as string | null });

      const [guidesList, tripsResult] = await Promise.all([
        guidesPromise,
        tripsPromise,
      ]);

      setAllGuides(guidesList);

      if (slug) {
        const matched = guidesList.find((item) => item.id === slug);
        setAssignedTrips(matched ? tripsResult.data : []);
        setTripsWarning(matched ? tripsResult.error : null);
      } else {
        setAssignedTrips([]);
      }
    } catch (err) {
      const message =
        err instanceof GuideServiceError || err instanceof Error
          ? err.message
          : 'Terjadi gangguan saat memuat data pemandu terverifikasi.';
      setLoadError(message);
      setAllGuides([]);
      setAssignedTrips([]);
    } finally {
      setIsLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void loadGuideData();
  }, [loadGuideData]);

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
            title="Gagal memuat daftar pemandu"
            description={loadError}
            action={
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => void loadGuideData()}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#172C28] px-5 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>Coba Lagi</span>
                </button>
                <Link
                  to="/"
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#172C28]/20 px-5 text-xs font-semibold text-[#172C28] hover:bg-[#172C28]/5"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Kembali ke Beranda</span>
                </Link>
              </div>
            }
          />
        </div>
      </PublicLayout>
    );
  }

  if (allGuides.length === 0) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
          <EmptyState
            title="Belum ada pemandu terverifikasi"
            description="Saat ini belum ada akun pemandu aktif dengan status terverifikasi untuk ditampilkan di direktori publik."
            action={
              <Link
                to="/"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#172C28] px-5 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Kembali ke Beranda</span>
              </Link>
            }
          />
        </div>
      </PublicLayout>
    );
  }

  // Mode Direktori (/guides)
  if (!slug) {
    return (
      <PublicLayout>
        <section className="border-b border-[#172C28]/10 bg-[#FAF9F5] py-10 sm:py-12">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-xs font-semibold text-[#343C39] hover:text-[#172C28]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </Link>

            <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-medium tracking-wide text-[#C28F51]">
                  Direktori Resmi · Pemandu Aktif &amp; Terverifikasi
                </p>
                <h1 className="mt-1.5 font-display text-3xl font-extrabold tracking-tight text-[#172C28] sm:text-4xl">
                  Pemandu Ekspedisi MOUNTAIN TRIP
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#343C39] sm:text-base">
                  Daftar pemandu gunung aktif yang profil dan kelayakan lapangannya telah
                  diverifikasi. Pilih pemandu untuk melihat detail pengalaman dan bio
                  profesional.
                </p>
              </div>
              <p className="text-xs font-semibold tabular-nums text-[#172C28] whitespace-nowrap shrink-0">
                {allGuides.length} pemandu terverifikasi
              </p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {allGuides.map((guide) => (
              <GuideCard key={guide.id} guide={guide} />
            ))}
          </div>
        </section>
      </PublicLayout>
    );
  }

  // Mode Detail Profil (/guides/:slug dimana :slug adalah UUID pemandu)
  const guide = allGuides.find((item) => item.id === slug) ?? null;

  if (!guide) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
          <EmptyState
            title="Pemandu tidak ditemukan"
            description="Profil pemandu yang Anda cari tidak ditemukan, belum terverifikasi, atau sedang tidak aktif."
            action={
              <div className="flex flex-wrap justify-center gap-3">
                <Link
                  to="/guides"
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#172C28] px-5 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39]"
                >
                  <span>Lihat Direktori Pemandu</span>
                </Link>
                <Link
                  to="/"
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#172C28]/20 px-5 text-xs font-semibold text-[#172C28] hover:bg-[#172C28]/5"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Kembali ke Beranda</span>
                </Link>
              </div>
            }
          />
        </div>
      </PublicLayout>
    );
  }

  const contactGuideHref = buildWhatsAppUrl(
    `Halo tim MOUNTAIN TRIP, saya ingin berkonsultasi mengenai jadwal pendakian bersama pemandu ${guide.fullName}.`
  );

  return (
    <PublicLayout>
      <section className="border-b border-[#172C28]/10 bg-[#FAF9F5] py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link
              to="/guides"
              className="inline-flex items-center gap-2 text-xs font-semibold text-[#343C39] hover:text-[#172C28]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Semua Pemandu Terverifikasi</span>
            </Link>

            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#172C28]/12 bg-[#F5F3ED] p-1">
              {allGuides.map((item) => (
                <Link
                  key={item.id}
                  to={`/guides/${item.id}`}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    item.id === guide.id
                      ? 'bg-[#172C28] text-[#F5F3ED]'
                      : 'text-[#343C39] hover:text-[#172C28]'
                  }`}
                >
                  {item.fullName}
                </Link>
              ))}
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-3">
              {guide.avatarUrl ? (
                <div className="aspect-square max-w-[220px] overflow-hidden rounded-xl border border-[#172C28]/12 bg-[#172C28]">
                  <SafeImage
                    key={guide.avatarUrl}
                    src={guide.avatarUrl}
                    alt={`Foto profil ${guide.fullName}`}
                    fallbackTitle={guide.initials}
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex aspect-square max-w-[220px] items-center justify-center rounded-xl bg-[#172C28] font-display text-4xl font-extrabold text-[#D9A86C]">
                  {guide.initials}
                </div>
              )}
            </div>

            <div className="lg:col-span-9">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C28F51]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Pemandu Gunung Terverifikasi</span>
              </p>
              <h1 className="mt-1.5 font-display text-3xl font-extrabold tracking-tight text-[#172C28] sm:text-4xl">
                {guide.fullName}
              </h1>

              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#343C39] sm:text-base">
                {guide.bio ??
                  'Pemandu gunung aktif yang telah terverifikasi pada jaringan ekspedisi MOUNTAIN TRIP.'}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-6 border-t border-[#172C28]/10 pt-5">
                <div>
                  <p className="text-xs text-[#343C39]">Pengalaman Lapangan</p>
                  <p className="font-display text-2xl font-bold tabular-nums text-[#172C28]">
                    {guide.experienceYears !== null
                      ? `${guide.experienceYears} Tahun`
                      : 'Terverifikasi'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#343C39]">Status Kelayakan</p>
                  <p className="inline-flex items-center gap-1.5 font-display text-base font-bold text-[#172C28]">
                    <Compass className="h-4 w-4 text-[#C28F51]" aria-hidden="true" />
                    <span>Aktif &amp; Terverifikasi</span>
                  </p>
                </div>

                <div className="sm:ml-auto">
                  <a
                    href={contactGuideHref}
                    className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#172C28] px-5 text-sm font-semibold text-[#F5F3ED] transition-colors hover:bg-[#223E39] whitespace-nowrap shrink-0"
                  >
                    <MessageCircle className="h-4 w-4 text-[#D9A86C]" aria-hidden="true" />
                    <span>Konsultasi Rute</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#172C28]">
              Ekspedisi yang Diampu {guide.fullName}
            </h2>
            {assignedTrips.length > 0 && (
              <span className="text-xs font-medium text-[#343C39] tabular-nums">
                {assignedTrips.length} trip aktif
              </span>
            )}
          </div>

          {tripsWarning ? (
            <div className="mt-6">
              <EmptyState
                variant="error"
                title="Gagal memuat jadwal trip pemandu"
                description={tripsWarning}
                action={
                  <button
                    type="button"
                    onClick={() => void loadGuideData()}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#172C28] px-5 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    <span>Muat Ulang</span>
                  </button>
                }
              />
            </div>
          ) : assignedTrips.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                title="Belum ada trip aktif"
                description="Pemandu ini belum ditugaskan pada trip terpublikasi untuk periode ini."
              />
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {assignedTrips.map(
                ({ trip, nextDeparture, leadGuide, guides, assignedRole }) => (
                  <TripCard
                    key={trip.id}
                    trip={trip}
                    nextDeparture={nextDeparture}
                    guideName={leadGuide?.fullName ?? 'Pemandu Terdaftar'}
                    coGuideCount={Math.max(0, guides.length - 1)}
                    roleBadge={
                      assignedRole === 'lead' ? 'Lead Guide' : 'Asisten Pemandu'
                    }
                  />
                )
              )}
            </div>
          )}
        </div>
      </section>
    </PublicLayout>
  );
}
