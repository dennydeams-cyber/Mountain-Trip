import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { PublicLayout } from '../components/layout/PublicLayout';
import { SectionHeader } from '../components/ui/SectionHeader';
import { PreviewNoticeBanner } from '../components/ui/PreviewNoticeBanner';
import { SafeImage } from '../components/ui/SafeImage';
import { TopographicGraphic } from '../components/ui/TopographicGraphic';
import { CardGridSkeleton } from '../components/ui/LoadingSkeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { destinationService } from '../services/destinationService';
import { Destination, DifficultyLevel } from '../types';

const DIFFICULTY_OPTIONS: Array<'Semua' | DifficultyLevel> = [
  'Semua',
  'Pemula',
  'Menengah',
  'Teknis',
];

export function DestinationsPage() {
  const [selectedDifficulty, setSelectedDifficulty] = useState<'Semua' | DifficultyLevel>(
    'Semua'
  );
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const loadDestinations = useCallback(async () => {
    setIsLoading(true);
    setLoadError(false);
    try {
      const data = await destinationService.getDestinations(selectedDifficulty);
      setDestinations(data);
    } catch {
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }, [selectedDifficulty]);

  useEffect(() => {
    loadDestinations();
  }, [loadDestinations]);

  return (
    <PublicLayout>
      <section className="border-b border-[#172C28]/10 bg-[#FAF9F5] py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            kicker="Direktori Pegunungan Nusantara"
            title="Destinasi Pendakian"
            description="Pelajari karakteristik jalur, ketinggian puncak, musim pendakian optimal, serta pintu masuk resmi setiap gunung."
          />

          <div className="mt-6">
            <PreviewNoticeBanner compact />
          </div>

          <div className="mt-6 flex w-fit flex-wrap items-center gap-1 rounded-lg border border-[#172C28]/12 bg-[#F5F3ED] p-1">
            {DIFFICULTY_OPTIONS.map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setSelectedDifficulty(level)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedDifficulty === level
                    ? 'bg-[#172C28] text-[#F5F3ED]'
                    : 'text-[#343C39] hover:text-[#172C28]'
                }`}
              >
                {level === 'Semua' ? 'Semua Level' : level}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        {isLoading ? (
          <CardGridSkeleton count={6} />
        ) : loadError ? (
          <EmptyState
            variant="error"
            title="Gagal memuat destinasi"
            description="Terjadi gangguan saat membaca daftar destinasi gunung."
            action={
              <button
                type="button"
                onClick={loadDestinations}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#172C28] px-5 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Coba Lagi</span>
              </button>
            }
          />
        ) : destinations.length === 0 ? (
          <EmptyState
            title="Belum ada destinasi untuk level ini"
            description="Pilih tingkat kesulitan lain untuk melihat daftar gunung yang tersedia."
            action={
              <button
                type="button"
                onClick={() => setSelectedDifficulty('Semua')}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#172C28] px-5 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] cursor-pointer"
              >
                <span>Tampilkan Semua</span>
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {destinations.map((dest) => (
              <article
                key={dest.id}
                className="flex flex-col overflow-hidden rounded-xl border border-[#172C28]/12 bg-[#FAF9F5]"
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-[#172C28]">
                  {dest.imageUrl ? (
                    <SafeImage
                      src={dest.imageUrl}
                      alt={dest.imageAlt || dest.name}
                      fallbackTitle={dest.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <TopographicGraphic
                      elevationMeters={dest.elevationMeters}
                      label={dest.name}
                      province={dest.province}
                    />
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#343C39]">
                      <span>{dest.province}</span>
                      <span className="tabular-nums font-semibold text-[#172C28]">
                        {dest.elevationMeters.toLocaleString('id-ID')} mdpl
                      </span>
                    </div>

                    <h2 className="mt-2 font-display text-xl font-bold tracking-tight text-[#172C28]">
                      {dest.name}
                    </h2>

                    <p className="mt-2 text-sm leading-relaxed text-[#343C39]">
                      {dest.description}
                    </p>

                    <div className="mt-4 space-y-1.5 border-t border-[#172C28]/10 pt-3 text-xs text-[#343C39]">
                      <p>
                        <span className="font-medium text-[#172C28]">Pintu Jalur:</span>{' '}
                        {dest.trailheads.join(', ')}
                      </p>
                      <p>
                        <span className="font-medium text-[#172C28]">Musim Ideal:</span>{' '}
                        {dest.bestSeason}
                      </p>
                      <p>
                        <span className="font-medium text-[#172C28]">Tingkat Medan:</span>{' '}
                        {dest.difficulty}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 pt-2">
                    <Link
                      to={`/trips?destination=${encodeURIComponent(dest.name)}`}
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#172C28] px-4 text-xs font-semibold text-[#F5F3ED] transition-colors hover:bg-[#223E39]"
                    >
                      <span>Lihat Jadwal {dest.name}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </PublicLayout>
  );
}
