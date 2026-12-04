import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Compass, MapPin, Search } from 'lucide-react';
import { destinationService } from '../../services/destinationService';
import { TRIP_TYPE_OPTIONS } from '../../services/tripService';
import { Destination, TripType } from '../../types';

interface TripSearchBarProps {
  destinations?: Destination[];
  initialDestination?: string;
  initialMonth?: string;
  initialType?: string;
  onSearch?: (filters: { destination: string; month: string; type: string }) => void;
  compact?: boolean;
}

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function formatMonthOptionLabel(yearMonth: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth);
  if (!match) return yearMonth;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const monthName = MONTH_NAMES_ID[monthIndex];
  return monthName ? `${monthName} ${year}` : yearMonth;
}

function buildUpcomingMonthOptions(count = 12): Array<{ value: string; label: string }> {
  const now = new Date();
  const baseYear = now.getFullYear();
  const baseMonth = now.getMonth();
  const options: Array<{ value: string; label: string }> = [
    { value: '', label: 'Semua Tanggal' },
  ];

  for (let i = 0; i < count; i++) {
    const dt = new Date(baseYear, baseMonth + i, 1);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    options.push({
      value: `${y}-${m}`,
      label: `${MONTH_NAMES_ID[dt.getMonth()]} ${y}`,
    });
  }

  return options;
}

const SEARCH_TYPE_OPTIONS: Array<{ value: '' | TripType; label: string }> = [
  { value: '', label: 'Semua Jenis Trip' },
  ...TRIP_TYPE_OPTIONS,
];

export function TripSearchBar({
  destinations: destinationsProp,
  initialDestination = '',
  initialMonth = '',
  initialType = '',
  onSearch,
  compact = false,
}: TripSearchBarProps) {
  const navigate = useNavigate();
  const [destination, setDestination] = useState(initialDestination);
  const [month, setMonth] = useState(initialMonth);
  const [type, setType] = useState(initialType);
  const [destinations, setDestinations] = useState<Destination[]>(
    destinationsProp ?? []
  );
  const monthOptions = useMemo(() => buildUpcomingMonthOptions(12), []);

  useEffect(() => {
    if (destinationsProp !== undefined) {
      setDestinations(destinationsProp);
      return;
    }

    let isMounted = true;
    destinationService
      .getDestinations()
      .then((data) => {
        if (isMounted) setDestinations(data);
      })
      .catch(() => {
        if (isMounted) setDestinations([]);
      });

    return () => {
      isMounted = false;
    };
  }, [destinationsProp]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (onSearch) {
      onSearch({ destination, month, type });
      return;
    }

    const params = new URLSearchParams();
    if (destination) params.set('destination', destination);
    if (month) params.set('month', month);
    if (type) params.set('type', type);
    const query = params.toString();
    navigate(query ? `/trips?${query}` : '/trips');
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`rounded-xl border border-[#172C28]/15 bg-[#FAF9F5] shadow-sm ${
        compact ? 'p-4' : 'p-4 sm:p-5'
      }`}
      aria-label="Cari trip pendakian"
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
        <div className="md:col-span-4">
          <label
            htmlFor="search-destination"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#343C39]"
          >
            <MapPin className="h-3.5 w-3.5 text-[#172C28]" aria-hidden="true" />
            Destinasi Gunung
          </label>
          <select
            id="search-destination"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            className="h-11 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none"
          >
            <option value="">Semua Destinasi</option>
            {destination &&
              !destinations.some((dest) => dest.name === destination) && (
                <option value={destination}>{destination}</option>
              )}
            {destinations.map((dest) => (
              <option key={dest.id} value={dest.name}>
                {dest.name}
                {dest.province ? ` (${dest.province})` : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label
            htmlFor="search-month"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#343C39]"
          >
            <Calendar className="h-3.5 w-3.5 text-[#172C28]" aria-hidden="true" />
            Bulan Keberangkatan
          </label>
          <select
            id="search-month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="h-11 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none"
          >
            {month && !monthOptions.some((opt) => opt.value === month) && (
              <option value={month}>{formatMonthOptionLabel(month)}</option>
            )}
            {monthOptions.map((opt) => (
              <option key={opt.value || 'all'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label
            htmlFor="search-type"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#343C39]"
          >
            <Compass className="h-3.5 w-3.5 text-[#172C28]" aria-hidden="true" />
            Jenis Trip
          </label>
          <select
            id="search-type"
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="h-11 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none"
          >
            {SEARCH_TYPE_OPTIONS.map((opt) => (
              <option key={opt.label} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <button
            type="submit"
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#172C28] px-4 text-sm font-semibold text-[#F5F3ED] transition-colors duration-150 hover:bg-[#223E39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9A86C] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Cari Trip</span>
          </button>
        </div>
      </div>
    </form>
  );
}
