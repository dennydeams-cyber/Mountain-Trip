import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RotateCcw } from 'lucide-react';
import { PublicLayout } from '../components/layout/PublicLayout';
import { SectionHeader } from '../components/ui/SectionHeader';
import { PreviewNoticeBanner } from '../components/ui/PreviewNoticeBanner';
import { CardGridSkeleton } from '../components/ui/LoadingSkeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { TripSearchBar } from '../components/trips/TripSearchBar';
import { TripCard } from '../components/trips/TripCard';
import { destinationService } from '../services/destinationService';
import { tripService, TripSortOption } from '../services/tripService';
import { Destination, DifficultyLevel, TripType, TripWithSummary } from '../types';

const TYPE_TABS: Array<'Semua' | TripType> = [
  'Semua',
  'Open Trip',
  'Private Trip',
  'Expedition',
];

const DIFFICULTY_FILTERS: Array<'Semua' | DifficultyLevel> = [
  'Semua',
  'Pemula',
  'Menengah',
  'Teknis',
];

export function ExploreTripsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const initialDestination = searchParams.get('destination') || '';
  const initialMonth = searchParams.get('month') || '';
  const initialType = searchParams.get('type') || '';

  const [destination, setDestination] = useState(initialDestination);
  const [month, setMonth] = useState(initialMonth);
  const [tripType, setTripType] = useState<'Semua' | TripType>(
    TYPE_TABS.includes(initialType as TripType) ? (initialType as TripType) : 'Semua'
  );
  const [difficulty, setDifficulty] = useState<'Semua' | DifficultyLevel>('Semua');
  const [sortBy, setSortBy] = useState<TripSortOption>('featured');

  const [trips, setTrips] = useState<TripWithSummary[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const fetchTrips = useCallback(async () => {
    setIsLoading(true);
    setLoadError(false);
    try {
      const [tripsData, destinationsData] = await Promise.all([
        tripService.getTrips({
          destination,
          month,
          tripType,
          difficulty,
          sortBy,
        }),
        destinationService.getDestinations().catch(() => [] as Destination[]),
      ]);
      setTrips(tripsData);
      setDestinations(destinationsData);
    } catch {
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }, [destination, month, tripType, difficulty, sortBy]);

  useEffect(() => {
    fetchTrips();
  }, [fetchTrips]);

  function syncUrlParams(nextDest: string, nextMonth: string, nextType: string) {
    const params = new URLSearchParams();
    if (nextDest) params.set('destination', nextDest);
    if (nextMonth) params.set('month', nextMonth);
    if (nextType && nextType !== 'Semua') params.set('type', nextType);
    setSearchParams(params, { replace: true });
  }

  function handleSearchBarSubmit(filters: {
    destination: string;
    month: string;
    type: string;
  }) {
    setDestination(filters.destination);
    setMonth(filters.month);
    const resolvedType = TYPE_TABS.includes(filters.type as TripType)
      ? (filters.type as TripType)
      : 'Semua';
    setTripType(resolvedType);
    syncUrlParams(filters.destination, filters.month, resolvedType);
  }

  function handleTypeTab(tab: 'Semua' | TripType) {
    setTripType(tab);
    syncUrlParams(destination, month, tab);
  }

  function resetAllFilters() {
    setDestination('');
    setMonth('');
    setTripType('Semua');
    setDifficulty('Semua');
    setSortBy('featured');
    setSearchParams({}, { replace: true });
  }

  return (
    <PublicLayout>
      <section className="border-b border-[#172C28]/10 bg-[#FAF9F5] py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            kicker="Katalog Jadwal Pendakian"
            title="Explore Trips"
            description="Filter rencana pendakian berdasarkan destinasi gunung, bulan keberangkatan, tipe perjalanan, serta tingkat kesulitan medan."
          />

          <div className="mt-6">
            <PreviewNoticeBanner compact />
          </div>

          <div className="mt-6">
            <TripSearchBar
              key={`${destination}-${month}-${tripType}`}
              destinations={destinations}
              initialDestination={destination}
              initialMonth={month}
              initialType={tripType === 'Semua' ? '' : tripType}
              onSearch={handleSearchBarSubmit}
              compact
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Filter controls bar */}
        <div className="flex flex-col gap-4 border-b border-[#172C28]/10 pb-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Filter jenis trip"
              className="flex flex-wrap items-center gap-1 rounded-lg border border-[#172C28]/12 bg-[#FAF9F5] p-1"
            >
              {TYPE_TABS.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => handleTypeTab(tab)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tripType === tab
                      ? 'bg-[#172C28] text-[#F5F3ED]'
                      : 'text-[#343C39] hover:text-[#172C28]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div
              role="group"
              aria-label="Filter tingkat kesulitan"
              className="flex flex-wrap items-center gap-1 rounded-lg border border-[#172C28]/12 bg-[#FAF9F5] p-1"
            >
              {DIFFICULTY_FILTERS.map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setDifficulty(level)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    difficulty === level
                      ? 'bg-[#D9A86C] font-semibold text-[#172C28]'
                      : 'text-[#343C39] hover:text-[#172C28]'
                  }`}
                >
                  {level === 'Semua' ? 'Semua Level' : level}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 sm:justify-end">
            <span className="text-xs text-[#343C39] tabular-nums">
              Menampilkan <strong className="text-[#172C28]">{trips.length}</strong> trip
            </span>

            <select
              aria-label="Urutkan hasil trip"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as TripSortOption)}
              className="h-9 rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-xs font-medium text-[#172C28] focus:border-[#172C28] focus:outline-none"
            >
              <option value="featured">Urutan: Rekomendasi</option>
              <option value="price-asc">Harga Terendah</option>
              <option value="elevation-desc">Ketinggian Tertinggi</option>
              <option value="duration-asc">Durasi Terpendek</option>
            </select>
          </div>
        </div>

        {/* Results Grid */}
        <div className="mt-8">
          {isLoading ? (
            <CardGridSkeleton count={6} />
          ) : loadError ? (
            <EmptyState
              variant="error"
              title="Gagal memuat katalog trip"
              description="Terjadi kendala saat mengambil daftar jadwal pendakian."
              action={
                <button
                  type="button"
                  onClick={fetchTrips}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#172C28] px-5 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Coba Lagi</span>
                </button>
              }
            />
          ) : trips.length === 0 ? (
            <EmptyState
              title="Tidak ada jadwal yang cocok dengan filter saat ini"
              description="Ubah pilihan gunung, bulan keberangkatan, atau reset seluruh filter untuk melihat katalog pratinjau yang tersedia."
              action={
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#172C28] px-5 text-xs font-semibold text-[#F5F3ED] transition-colors hover:bg-[#223E39] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset Semua Filter</span>
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {trips.map(({ trip, nextDeparture, guide }) => (
                <TripCard
                  key={trip.id}
                  trip={trip}
                  nextDeparture={nextDeparture}
                  guideName={guide.name}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </PublicLayout>
  );
}
