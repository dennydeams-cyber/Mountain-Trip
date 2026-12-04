import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { PublicLayout } from '../components/layout/PublicLayout';
import { SectionHeader } from '../components/ui/SectionHeader';
import { SafeImage } from '../components/ui/SafeImage';
import { TopographicGraphic } from '../components/ui/TopographicGraphic';
import { CardGridSkeleton } from '../components/ui/LoadingSkeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { destinationService } from '../services/destinationService';
import {
  extractRouteTrailheads,
  formatRouteDifficulty,
  ROUTE_DIFFICULTY_LABELS,
  summarizeRouteDifficulties,
} from '../services/routeService';
import { Destination, RouteDifficulty } from '../types';

const DIFFICULTY_OPTIONS: Array<'Semua' | RouteDifficulty> = [
  'Semua',
  'easy',
  'moderate',
  'hard',
  'very_hard',
];

export function DestinationsPage() {
  const [selectedDifficulty, setSelectedDifficulty] = useState<'Semua' | RouteDifficulty>(
    'Semua'
  );
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadDestinations = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await destinationService.getDestinations(selectedDifficulty);
      setDestinations(data);
    } catch (err) {
      setDestinations([]);
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Terjadi gangguan saat membaca daftar destinasi gunung.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [selectedDifficulty]);

  useEffect(() => {
    void loadDestinations();
  }, [loadDestinations]);

  return (
    <PublicLayout>
      <section className="border-b border-[#172C28]/10 bg-[#FAF9F5] py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            kicker="Direktori Pegunungan Nusantara"
            title="Destinasi Pendakian"
            description="Pelajari karakteristik jalur, ketinggian puncak, daftar rute beserta tingkat kesulitannya, serta pintu masuk resmi setiap gunung."
          />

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
                {level === 'Semua' ? 'Semua Level' : ROUTE_DIFFICULTY_LABELS[level]}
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
            description={loadError}
            action={
              <button
                type="button"
                onClick={() => void loadDestinations()}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#172C28] px-5 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Coba Lagi</span>
              </button>
            }
          />
        ) : destinations.length === 0 ? (
          <EmptyState
            title={
              selectedDifficulty === 'Semua'
                ? 'Belum ada destinasi aktif'
                : 'Belum ada destinasi untuk level ini'
            }
            description={
              selectedDifficulty === 'Semua'
                ? 'Destinasi gunung aktif yang ditambahkan admin akan tampil pada halaman ini.'
                : 'Pilih tingkat kesulitan rute lain untuk melihat daftar gunung yang tersedia.'
            }
            action={
              selectedDifficulty !== 'Semua' ? (
                <button
                  type="button"
                  onClick={() => setSelectedDifficulty('Semua')}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#172C28] px-5 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] cursor-pointer"
                >
                  <span>Tampilkan Semua</span>
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {destinations.map((dest) => {
              const activeRoutes = (dest.routes ?? []).filter((r) => r.isActive);
              const trailheads = extractRouteTrailheads(activeRoutes);
              const difficultySummary = summarizeRouteDifficulties(activeRoutes);
              const locationLabel = dest.province ?? dest.region ?? 'Indonesia';
              const metricsParts = [
                dest.hikingDistanceKm !== null ? `${dest.hikingDistanceKm} km` : null,
                dest.estimatedDurationHours !== null
                  ? `${dest.estimatedDurationHours} jam`
                  : null,
              ].filter(Boolean);

              return (
                <article
                  key={dest.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-[#172C28]/12 bg-[#FAF9F5]"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden bg-[#172C28]">
                    {dest.imageUrl ? (
                      <SafeImage
                        key={dest.imageUrl ?? dest.id}
                        src={dest.imageUrl}
                        alt={dest.name}
                        fallbackTitle={dest.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <TopographicGraphic
                        elevationMeters={dest.elevationM}
                        label={dest.name}
                        province={dest.province ?? dest.region}
                      />
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center justify-between text-xs text-[#343C39]">
                        <span>{locationLabel}</span>
                        <span className="tabular-nums font-semibold text-[#172C28]">
                          {dest.elevationM !== null
                            ? `${dest.elevationM.toLocaleString('id-ID')} mdpl`
                            : '-'}
                        </span>
                      </div>

                      <h2 className="mt-2 font-display text-xl font-bold tracking-tight text-[#172C28]">
                        {dest.name}
                      </h2>

                      <p className="mt-2 text-sm leading-relaxed text-[#343C39]">
                        {dest.description ||
                          'Informasi detail destinasi dan jalur pendakian tersedia pada rute terkait.'}
                      </p>

                      <div className="mt-4 space-y-1.5 border-t border-[#172C28]/10 pt-3 text-xs text-[#343C39]">
                        <p>
                          <span className="font-medium text-[#172C28]">Pintu Jalur:</span>{' '}
                          {trailheads.length > 0
                            ? trailheads.join(', ')
                            : 'Belum ada rute aktif'}
                        </p>
                        <p>
                          <span className="font-medium text-[#172C28]">
                            Ringkasan Medan:
                          </span>{' '}
                          {difficultySummary}
                        </p>
                        {metricsParts.length > 0 && (
                          <p className="tabular-nums">
                            <span className="font-medium text-[#172C28]">
                              Jarak / Estimasi:
                            </span>{' '}
                            {metricsParts.join(' · ')}
                          </p>
                        )}
                      </div>

                      <div className="mt-3 rounded-lg border border-[#172C28]/10 bg-[#F5F3ED] p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#343C39]">
                          Daftar Rute ({activeRoutes.length})
                        </p>
                        {activeRoutes.length === 0 ? (
                          <p className="mt-1 text-xs text-[#343C39]">
                            Belum ada rute aktif terdaftar.
                          </p>
                        ) : (
                          <ul className="mt-1.5 space-y-1.5 text-xs">
                            {activeRoutes.map((route) => (
                              <li
                                key={route.id}
                                className="flex items-start justify-between gap-2"
                              >
                                <span className="font-medium text-[#172C28]">
                                  {route.name}
                                  {route.trailhead ? (
                                    <span className="font-normal text-[#343C39]">
                                      {' '}
                                      ({route.trailhead})
                                    </span>
                                  ) : null}
                                </span>
                                <span className="shrink-0 font-semibold text-[#C28F51]">
                                  {formatRouteDifficulty(route.difficulty)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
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
              );
            })}
          </div>
        )}
      </section>
    </PublicLayout>
  );
}
