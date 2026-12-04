import { X } from 'lucide-react';
import {
  extractRouteTrailheads,
  formatRouteDifficulty,
  summarizeRouteDifficulties,
} from '../../services/routeService';
import { Destination } from '../../types';
import { SafeImage } from '../ui/SafeImage';
import { TopographicGraphic } from '../ui/TopographicGraphic';

interface DestinationDetailModalProps {
  destination: Destination | null;
  onClose: () => void;
}

export function DestinationDetailModal({
  destination,
  onClose,
}: DestinationDetailModalProps) {
  if (!destination) return null;

  const locationLabel =
    [destination.province, destination.region].filter(Boolean).join(' · ') ||
    'Lokasi belum diisi';
  const routes = destination.routes ?? [];
  const trailheads = extractRouteTrailheads(routes, { activeOnly: false });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#172C28]/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="destination-detail-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-[#172C28]/15 bg-[#F5F3ED] text-[#172C28] shadow-xl">
        <div className="flex items-center justify-between border-b border-[#172C28]/12 bg-[#FAF9F5] px-6 py-4">
          <div>
            <p className="text-xs font-medium text-[#C28F51]">
              {locationLabel} · {destination.isActive ? 'Aktif' : 'Nonaktif'}
            </p>
            <h2
              id="destination-detail-title"
              className="mt-0.5 font-display text-lg font-bold text-[#172C28]"
            >
              {destination.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail destinasi"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#343C39] hover:bg-[#172C28]/8 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5 space-y-4">
          <div className="aspect-[16/9] overflow-hidden rounded-lg border border-[#172C28]/10 bg-[#172C28]">
            {destination.imageUrl ? (
              <SafeImage
                key={destination.imageUrl ?? destination.id}
                src={destination.imageUrl}
                alt={destination.name}
                fallbackTitle={destination.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <TopographicGraphic
                elevationMeters={destination.elevationM}
                label={destination.name}
                province={destination.province ?? destination.region}
              />
            )}
          </div>

          <p className="text-sm leading-relaxed text-[#343C39]">
            {destination.description || 'Belum ada deskripsi destinasi.'}
          </p>

          <dl className="grid grid-cols-2 gap-3 rounded-lg border border-[#172C28]/12 bg-[#FAF9F5] p-4 text-xs">
            <div>
              <dt className="text-[#343C39]">Ketinggian</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-[#172C28]">
                {destination.elevationM !== null
                  ? `${destination.elevationM.toLocaleString('id-ID')} mdpl`
                  : '-'}
              </dd>
            </div>
            <div>
              <dt className="text-[#343C39]">Tingkat Kesulitan Rute</dt>
              <dd className="mt-0.5 font-semibold text-[#172C28]">
                {summarizeRouteDifficulties(routes, { activeOnly: false })}
              </dd>
            </div>
            <div>
              <dt className="text-[#343C39]">Koridor / Kawasan</dt>
              <dd className="mt-0.5 font-medium text-[#172C28]">
                {destination.region || '-'}
              </dd>
            </div>
            <div>
              <dt className="text-[#343C39]">Trip Terpublikasi</dt>
              <dd className="mt-0.5 font-medium tabular-nums text-[#172C28]">
                {destination.activeTripsCountStatus === 'ok' &&
                destination.activeTripsCount !== null
                  ? `${destination.activeTripsCount} trip`
                  : destination.activeTripsCountError ||
                    'Jumlah trip aktif tidak tersedia'}
              </dd>
            </div>
            <div>
              <dt className="text-[#343C39]">Jarak Pendakian</dt>
              <dd className="mt-0.5 font-medium tabular-nums text-[#172C28]">
                {destination.hikingDistanceKm !== null
                  ? `${destination.hikingDistanceKm} km`
                  : '-'}
              </dd>
            </div>
            <div>
              <dt className="text-[#343C39]">Estimasi Durasi</dt>
              <dd className="mt-0.5 font-medium tabular-nums text-[#172C28]">
                {destination.estimatedDurationHours !== null
                  ? `${destination.estimatedDurationHours} jam`
                  : '-'}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-[#343C39]">Pintu Jalur (Trailhead Rute)</dt>
              <dd className="mt-0.5 font-medium text-[#172C28]">
                {trailheads.length > 0 ? trailheads.join(', ') : '-'}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-[#343C39]">Informasi Jalur</dt>
              <dd className="mt-0.5 leading-relaxed text-[#172C28]">
                {destination.trailInfo || '-'}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-[#343C39]">Fasilitas</dt>
              <dd className="mt-0.5 text-[#172C28]">
                {destination.facilities.length > 0
                  ? destination.facilities.join(' · ')
                  : '-'}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-[#343C39]">Sumber Air</dt>
              <dd className="mt-0.5 leading-relaxed text-[#172C28]">
                {destination.waterSources.length > 0
                  ? destination.waterSources.join(' · ')
                  : '-'}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-[#343C39]">Catatan Keselamatan</dt>
              <dd className="mt-0.5 leading-relaxed text-[#172C28]">
                {destination.safetyNotes || '-'}
              </dd>
            </div>
          </dl>

          <div className="rounded-lg border border-[#172C28]/12 bg-[#FAF9F5] p-4 space-y-2.5">
            <h3 className="font-display text-sm font-bold text-[#172C28]">
              Daftar Rute ({routes.length})
            </h3>
            {routes.length === 0 ? (
              <p className="text-xs text-[#343C39]">
                Belum ada rute terdaftar untuk destinasi ini.
              </p>
            ) : (
              <ul className="divide-y divide-[#172C28]/10 text-xs">
                {routes.map((route) => (
                  <li key={route.id} className="py-2 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#172C28]">
                        {route.name}
                      </span>
                      <span className="text-[#C28F51] font-medium">
                        {formatRouteDifficulty(route.difficulty)} ·{' '}
                        {route.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </div>
                    <p className="mt-0.5 tabular-nums text-[#343C39]">
                      Trailhead: {route.trailhead ?? '-'} · Summit:{' '}
                      {route.summit ?? '-'}
                      {route.distanceKm !== null ? ` · ${route.distanceKm} km` : ''}
                      {route.elevationGainM !== null
                        ? ` · +${route.elevationGainM} m`
                        : ''}
                      {route.estimatedDurationHours !== null
                        ? ` · ${route.estimatedDurationHours} jam`
                        : ''}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
