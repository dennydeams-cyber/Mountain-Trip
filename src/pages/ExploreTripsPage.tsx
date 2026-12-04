import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RotateCcw } from 'lucide-react';
import { PublicLayout } from '../components/layout/PublicLayout';
import { SectionHeader } from '../components/ui/SectionHeader';
import { CardGridSkeleton } from '../components/ui/LoadingSkeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { TripSearchBar } from '../components/trips/TripSearchBar';
import { TripCard } from '../components/trips/TripCard';
import { destinationService } from '../services/destinationService';
import {
  ROUTE_DIFFICULTY_OPTIONS,
} from '../services/routeService';
import {
  TRIP_TYPE_OPTIONS,
  TripSortOption,
  normalizeTripType,
  tripService,
} from '../services/tripService';
import { Destination, RouteDifficulty, TripType, TripWithSummary } from '../types';

const TYPE_TABS: Array<{ value: 'Semua' | TripType; label: string }> = [
  { value: 'Semua', label: 'Semua' },
  ...TRIP_TYPE_OPTIONS,
];

const DIFFICULTY_FILTERS: Array<{ value: 'Semua' | RouteDifficulty; label: string }> = [
  { value: 'Semua', label: 'Semua Level' },
  ...ROUTE_DIFFICULTY_OPTIONS.map((opt) => ({
    value: opt.value,
    label: opt.label.split(' (')[0],
  })),
];

function parseInitialTripTypeParam(raw: string): 'Semua' | TripType {
  if (!raw.trim()) return 'Semua';
  const normalized = normalizeTripType(raw);
  return normalized;
}

export function ExploreTripsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const initialDestination = searchParams.get('destination') || '';
  const initialMonth = searchParams.get('month') || '';
  const initialType = searchParams.get('type') || '';

  const [destination, setDestination] = useState(initialDestination);
  const [month, setMonth] = useState(initialMonth);
  const [tripType, setTripType] = useState<'Semua' | TripType>(() =>
    parseInitialTripTypeParam(initialType)
  );
  const [difficulty, setDifficulty] = useState<'Semua' | RouteDifficulty>('Semua');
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
    void fetchTrips();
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
    const resolvedType: 'Semua' | TripType = filters.type
      ? normalizeTripType(filters.type)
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
            description="Filter rencana pendakian berdasarkan destinasi gunung, bulan keberangkatan, tipe perjalanan, serta tingkat kesulitan rute."
          />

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
                  key={tab.value}
                  type="button"
                  onClick={() => handleTypeTab(tab.value)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tripType === tab.value
                      ? 'bg-[#172C28] text-[#F5F3ED]'
                      : 'text-[#343C39] hover:text-[#172C28]'
                  }`}
                >
                  {tab.label}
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
                  key={level.value}
                  type="button"
                  onClick={() => setDifficulty(level.value)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    difficulty === level.value
                      ? 'bg-[#D9A86C] font-semibold text-[#172C28]'
                      : 'text-[#343C39] hover:text-[#172C28]'
                  }`}
                >
                  {level.label}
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
              description="Terjadi kendala saat mengambil daftar paket pendakian dari Supabase."
              action={
                <button
                  type="button"
                  onClick={() => void fetchTrips()}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#172C28] px-5 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Coba Lagi</span>
                </button>
              }
            />
          ) : trips.length === 0 ? (
            <EmptyState
              title="Tidak ada paket trip yang cocok dengan filter saat ini"
              description="Ubah pilihan gunung, bulan keberangkatan, atau reset seluruh filter untuk melihat katalog trip terpublikasi."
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
              {trips.map(({ trip, nextDeparture, leadGuide, guides }) => (
                <TripCard
                  key={trip.id}
                  trip={trip}
                  nextDeparture={nextDeparture}
                  guideName={leadGuide?.fullName ?? 'Pemandu Terdaftar'}
                  coGuideCount={Math.max(0, guides.length - 1)}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </PublicLayout>
  );
}
