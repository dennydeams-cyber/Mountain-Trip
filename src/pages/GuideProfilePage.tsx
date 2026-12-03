import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Award, Globe, MapPin, MessageCircle } from 'lucide-react';
import { PublicLayout } from '../components/layout/PublicLayout';
import { SafeImage } from '../components/ui/SafeImage';
import { PreviewNoticeBanner } from '../components/ui/PreviewNoticeBanner';
import { DetailPageSkeleton } from '../components/ui/LoadingSkeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { TripCard } from '../components/trips/TripCard';
import { guideService } from '../services/guideService';
import { tripService } from '../services/tripService';
import { Guide, TripWithSummary } from '../types';
import { buildWhatsAppUrl } from '../utils/whatsapp';

export function GuideProfilePage() {
  const { slug } = useParams<{ slug: string }>();

  const [guide, setGuide] = useState<Guide | null>(null);
  const [allGuides, setAllGuides] = useState<Guide[]>([]);
  const [ledTrips, setLedTrips] = useState<TripWithSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function loadGuideData() {
      if (!slug) {
        setGuide(null);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setLoadError(false);
      try {
        const [guideResult, guidesList, tripsList] = await Promise.all([
          guideService.getGuideBySlug(slug),
          guideService.getGuides(),
          tripService.getTripsByGuideSlug(slug),
        ]);

        if (!isMounted) return;
        setGuide(guideResult);
        setAllGuides(guidesList);
        setLedTrips(tripsList);
      } catch {
        if (isMounted) setLoadError(true);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadGuideData();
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
            title="Gagal memuat profil pemandu"
            description="Terjadi gangguan saat membaca data pemandu ekspedisi."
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

  if (!guide) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
          <EmptyState
            title="Pemandu tidak ditemukan"
            description="Profil pemandu yang Anda cari tidak terdaftar atau sudah tidak tersedia."
            action={
              <div className="flex flex-wrap justify-center gap-3">
                <Link
                  to="/"
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#172C28] px-5 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39]"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Kembali ke Beranda</span>
                </Link>
                {allGuides[0] && (
                  <Link
                    to={`/guides/${allGuides[0].slug}`}
                    className="inline-flex h-10 items-center rounded-lg border border-[#172C28]/20 px-5 text-xs font-semibold text-[#172C28] hover:bg-[#172C28]/5"
                  >
                    Lihat Pemandu Tersedia
                  </Link>
                )}
              </div>
            }
          />
        </div>
      </PublicLayout>
    );
  }

  const contactGuideHref = buildWhatsAppUrl(
    `Halo tim MOUNTAIN TRIP, saya ingin berkonsultasi mengenai jadwal pendakian bersama pemandu ${guide.name}.`
  );

  return (
    <PublicLayout>
      <section className="border-b border-[#172C28]/10 bg-[#FAF9F5] py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-xs font-semibold text-[#343C39] hover:text-[#172C28]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </Link>

            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#172C28]/12 bg-[#F5F3ED] p-1">
              {allGuides.map((item) => (
                <Link
                  key={item.id}
                  to={`/guides/${item.slug}`}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    item.slug === guide.slug
                      ? 'bg-[#172C28] text-[#F5F3ED]'
                      : 'text-[#343C39] hover:text-[#172C28]'
                  }`}
                >
                  {item.name}
                </Link>
              ))}
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-3">
              {guide.avatarUrl ? (
                <div className="aspect-square max-w-[220px] overflow-hidden rounded-xl border border-[#172C28]/12 bg-[#172C28]">
                  <SafeImage
                    src={guide.avatarUrl}
                    alt={`Foto profil ${guide.name}`}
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
              <p className="text-xs font-medium text-[#C28F51]">{guide.roleTitle}</p>
              <h1 className="mt-1.5 font-display text-3xl font-extrabold tracking-tight text-[#172C28] sm:text-4xl">
                {guide.name}
              </h1>

              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#343C39]">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[#172C28]" aria-hidden="true" />
                  Wilayah operasi: {guide.baseRegion}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="h-4 w-4 text-[#172C28]" aria-hidden="true" />
                  Bahasa: {guide.languages.join(', ')}
                </span>
              </div>

              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#343C39] sm:text-base">
                {guide.bio}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-6 border-t border-[#172C28]/10 pt-5">
                <div>
                  <p className="text-xs text-[#343C39]">Ekspedisi Selesai</p>
                  <p className="font-display text-2xl font-bold tabular-nums text-[#172C28]">
                    {guide.expeditionsCompleted}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#343C39]">Pengalaman Lapangan</p>
                  <p className="font-display text-2xl font-bold tabular-nums text-[#172C28]">
                    {guide.yearsExperience} Tahun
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
        <PreviewNoticeBanner compact />

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-6">
            <h2 className="font-display text-lg font-bold text-[#172C28]">
              Sertifikasi &amp; Pelatihan Resmi
            </h2>
            <ul className="mt-4 space-y-3">
              {guide.certifications.map((cert) => (
                <li
                  key={cert}
                  className="flex items-start gap-2.5 text-sm text-[#343C39]"
                >
                  <Award
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#172C28]"
                    aria-hidden="true"
                  />
                  <span>{cert}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-6">
            <h2 className="font-display text-lg font-bold text-[#172C28]">
              Spesialisasi Jalur &amp; Fokus Lapangan
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-[#343C39]">
              {guide.specialties.map((spec) => (
                <li
                  key={spec}
                  className="border-b border-[#172C28]/8 pb-2.5 last:border-b-0 last:pb-0"
                >
                  {spec}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#172C28]">
            Jadwal yang Dipimpin {guide.name}
          </h2>
          {ledTrips.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                title="Belum ada jadwal aktif"
                description="Pemandu ini belum memiliki jadwal keberangkatan terbuka untuk periode ini."
              />
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {ledTrips.map(({ trip, nextDeparture, guide: tripGuide }) => (
                <TripCard
                  key={trip.id}
                  trip={trip}
                  nextDeparture={nextDeparture}
                  guideName={tripGuide.name}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </PublicLayout>
  );
}
