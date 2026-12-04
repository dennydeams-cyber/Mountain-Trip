import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { formatRouteDifficulty } from '../../services/routeService';
import { formatTripType } from '../../services/tripService';
import { Trip, TripDeparture } from '../../types';
import { formatDateID, formatRupiah } from '../../utils/formatters';
import { SafeImage } from '../ui/SafeImage';

interface TripCardProps {
  trip: Trip;
  nextDeparture: TripDeparture | null;
  guideName: string;
  coGuideCount?: number;
  roleBadge?: string;
}

export function TripCard({
  trip,
  nextDeparture,
  guideName,
  coGuideCount = 0,
  roleBadge,
}: TripCardProps) {
  const departureLabel = nextDeparture
    ? nextDeparture.scheduleLabel ?? formatDateID(nextDeparture.startDate)
    : 'Jadwal segera hadir';

  const difficultyLabel = formatRouteDifficulty(trip.route?.difficulty);

  return (
    <Link
      to={`/trips/${trip.slug}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] transition-colors duration-150 hover:border-[#172C28]/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#172C28]"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#172C28]">
        <SafeImage
          src={trip.coverImageUrl ?? undefined}
          alt={trip.coverImageAlt}
          fallbackTitle={trip.mountainName}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#172C28]/70 via-[#172C28]/10 to-transparent" />
        <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs font-medium text-[#F5F3ED]">
          <span>{trip.regionLabel}</span>
          {trip.elevationM !== null && (
            <span className="tabular-nums text-[#D9A86C]">
              {trip.elevationM.toLocaleString('id-ID')} mdpl
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#343C39]">
            <span className="font-medium text-[#172C28]">
              {formatTripType(trip.tripType)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{trip.durationLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{difficultyLabel}</span>
            {roleBadge && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#C28F51]">{roleBadge}</span>
              </>
            )}
          </div>

          <h3 className="mt-2 font-display text-lg font-bold leading-snug tracking-tight text-[#172C28] transition-colors group-hover:text-[#223E39]">
            {trip.title}
          </h3>

          {trip.route?.name && (
            <p className="mt-1 text-xs text-[#343C39]">Jalur: {trip.route.name}</p>
          )}

          <p className="mt-2 text-xs text-[#343C39]">
            Jadwal terdekat:{' '}
            <span className="font-medium text-[#172C28]">{departureLabel}</span>
          </p>
        </div>

        <div className="mt-5 flex items-end justify-between border-t border-[#172C28]/10 pt-4">
          <div>
            <p className="text-[11px] text-[#343C39]/80">
              Pemandu: {guideName}
              {coGuideCount > 0 ? ` (+${coGuideCount} asisten)` : ''}
            </p>
            {nextDeparture ? (
              <p className="mt-0.5 font-display text-lg font-bold tabular-nums text-[#172C28]">
                {formatRupiah(nextDeparture.pricePerPerson)}
                <span className="text-xs font-normal text-[#343C39]"> / orang</span>
              </p>
            ) : (
              <p className="mt-0.5 font-display text-sm font-bold text-[#172C28]">
                Hubungi untuk jadwal
              </p>
            )}
          </div>

          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#172C28] whitespace-nowrap shrink-0">
            Detail
            <ArrowUpRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
