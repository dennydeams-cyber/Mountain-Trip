import { X } from 'lucide-react';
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
              {destination.province} · {destination.isActive ? 'Aktif' : 'Nonaktif'}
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
                src={destination.imageUrl}
                alt={destination.imageAlt || destination.name}
                fallbackTitle={destination.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <TopographicGraphic
                elevationMeters={destination.elevationMeters}
                label={destination.name}
                province={destination.province}
              />
            )}
          </div>

          <p className="text-sm leading-relaxed text-[#343C39]">
            {destination.description}
          </p>

          <dl className="grid grid-cols-2 gap-3 rounded-lg border border-[#172C28]/12 bg-[#FAF9F5] p-4 text-xs">
            <div>
              <dt className="text-[#343C39]">Ketinggian</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-[#172C28]">
                {destination.elevationMeters.toLocaleString('id-ID')} mdpl
              </dd>
            </div>
            <div>
              <dt className="text-[#343C39]">Tingkat Kesulitan</dt>
              <dd className="mt-0.5 font-semibold text-[#172C28]">
                {destination.difficulty}
              </dd>
            </div>
            <div>
              <dt className="text-[#343C39]">Jarak Pendakian</dt>
              <dd className="mt-0.5 font-medium text-[#172C28]">
                {destination.hikingDistance || '-'}
              </dd>
            </div>
            <div>
              <dt className="text-[#343C39]">Estimasi Durasi</dt>
              <dd className="mt-0.5 font-medium text-[#172C28]">
                {destination.estimatedDuration || '-'}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-[#343C39]">Pintu Jalur</dt>
              <dd className="mt-0.5 font-medium text-[#172C28]">
                {destination.trailheads.join(', ') || '-'}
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
                {destination.facilities && destination.facilities.length > 0
                  ? destination.facilities.join(' · ')
                  : '-'}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-[#343C39]">Sumber Air</dt>
              <dd className="mt-0.5 leading-relaxed text-[#172C28]">
                {destination.waterSources || '-'}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-[#343C39]">Catatan Keselamatan</dt>
              <dd className="mt-0.5 leading-relaxed text-[#172C28]">
                {destination.safetyNotes || '-'}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
