import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, ExternalLink, Info, X } from 'lucide-react';
import { formatRouteDifficulty } from '../../services/routeService';
import { formatTripType, tripService } from '../../services/tripService';
import {
  DepartureStatus,
  Trip,
  TripDeparture,
  TripPublicationStatus,
} from '../../types';
import { formatDateID, formatDateRangeID, formatRupiah } from '../../utils/formatters';

interface DepartureManagerModalProps {
  isOpen: boolean;
  trip: Trip | null;
  onClose: () => void;
  onChanged: (message: string, type?: 'success' | 'error') => void;
}

const DEPARTURE_STATUS_LABELS: Record<DepartureStatus, string> = {
  open: 'Tersedia (Open)',
  full: 'Penuh (Full)',
  closed: 'Ditutup (Closed)',
  cancelled: 'Dibatalkan (Cancelled)',
  flexible: 'Fleksibel',
};

export function DepartureManagerModal({
  isOpen,
  trip,
  onClose,
  onChanged,
}: DepartureManagerModalProps) {
  const [departures, setDepartures] = useState<TripDeparture[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isModerating, setIsModerating] = useState(false);

  const loadDepartures = useCallback(async () => {
    if (!trip) return;
    setIsLoading(true);
    setLoadError(null);
    try {
      const list = await tripService.getTripDepartures(trip.id);
      setDepartures(list);
    } catch (err) {
      setDepartures([]);
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Gagal membaca jadwal keberangkatan dari Supabase.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [trip]);

  useEffect(() => {
    if (isOpen && trip) {
      void loadDepartures();
    }
  }, [isOpen, trip, loadDepartures]);

  if (!isOpen || !trip) return null;

  async function handleModerate(nextStatus: TripPublicationStatus) {
    if (!trip) return;
    setIsModerating(true);
    try {
      await tripService.moderateTripPublication(trip.id, nextStatus);
      onChanged(
        nextStatus === 'published'
          ? 'Trip disetujui dan dipublikasikan ke katalog.'
          : nextStatus === 'rejected'
            ? 'Status trip diubah menjadi Rejected (perlu revisi).'
            : nextStatus === 'suspended'
              ? 'Trip disuspend dan disembunyikan dari katalog publik.'
              : 'Status publikasi trip diperbarui.',
        'success'
      );
      onClose();
    } catch (err) {
      onChanged(
        err instanceof Error ? err.message : 'Gagal memperbarui status publikasi.',
        'error'
      );
    } finally {
      setIsModerating(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#172C28]/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="departure-manager-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#172C28]/15 bg-[#F5F3ED] text-[#172C28] shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#172C28]/12 bg-[#FAF9F5] px-6 py-4">
          <div>
            <p className="text-xs font-medium text-[#C28F51]">
              Ringkasan Trip, Moderasi &amp; Jadwal Keberangkatan
            </p>
            <h2
              id="departure-manager-title"
              className="mt-0.5 font-display text-lg font-bold tracking-tight text-[#172C28]"
            >
              {trip.title}
            </h2>
            <p className="mt-1 text-xs text-[#343C39]">
              {trip.mountainName} · {trip.route?.name ?? 'Rute belum ditetapkan'} ·{' '}
              {trip.durationLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail trip"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#343C39] hover:bg-[#172C28]/8 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5 space-y-6">
          {/* Trip Detail Summary */}
          <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#172C28]">
                Ringkasan Detail Trip
              </p>
              {trip.publicationStatus === 'published' && (
                <Link
                  to={`/trips/${trip.slug}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#172C28] underline underline-offset-4 hover:text-[#C28F51]"
                >
                  <span>Lihat Halaman Publik</span>
                  <ExternalLink className="h-3 w-3" />
                </Link>
              )}
            </div>
            {trip.description && (
              <p className="text-xs leading-relaxed text-[#343C39]">
                {trip.description}
              </p>
            )}
            <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-[#343C39]">Tingkat Kesulitan Rute</dt>
                <dd className="font-medium text-[#172C28]">
                  {formatRouteDifficulty(trip.route?.difficulty)}
                </dd>
              </div>
              <div>
                <dt className="text-[#343C39]">Jenis Trip</dt>
                <dd className="font-medium text-[#172C28]">
                  {formatTripType(trip.tripType)}
                </dd>
              </div>
              <div>
                <dt className="text-[#343C39]">Titik Kumpul</dt>
                <dd className="font-medium text-[#172C28]">
                  {trip.meetingPoint ?? '-'}
                </dd>
              </div>
            </dl>
          </div>

          {/* Publication Moderation Panel */}
          <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#172C28]">
                  Moderasi Publikasi Trip
                </p>
                <p className="mt-0.5 text-xs text-[#343C39]">
                  Status saat ini:{' '}
                  <span className="font-semibold text-[#172C28]">
                    {trip.publicationStatus}
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isModerating}
                  onClick={() => void handleModerate('published')}
                  className="h-9 rounded-lg bg-[#172C28] px-3.5 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] disabled:opacity-50 cursor-pointer"
                >
                  Setujui &amp; Publikasikan
                </button>
                <button
                  type="button"
                  disabled={isModerating}
                  onClick={() => void handleModerate('rejected')}
                  className="h-9 rounded-lg border border-red-800/30 bg-red-50 px-3.5 text-xs font-semibold text-red-900 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                >
                  Tolak (Revisi)
                </button>
                <button
                  type="button"
                  disabled={isModerating}
                  onClick={() => void handleModerate('suspended')}
                  className="h-9 rounded-lg border border-[#172C28]/20 px-3.5 text-xs font-semibold text-[#172C28] hover:bg-[#172C28]/5 disabled:opacity-50 cursor-pointer"
                >
                  Suspend
                </button>
              </div>
            </div>
          </div>

          {/* Read-Only Departures Header */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#172C28]">
                  Daftar Jadwal Keberangkatan ({departures.length})
                </h3>
                <p className="text-xs text-[#343C39]">
                  Data jadwal dibaca langsung dari tabel{' '}
                  <code className="text-[11px]">trip_departures</code> Supabase.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-[#172C28]/15 bg-[#FAF9F5] p-3.5 text-xs text-[#343C39]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#C28F51]" />
              <p>
                Mode baca-saja: penambahan, pengubahan, dan penghapusan jadwal
                keberangkatan akan dibuka pada tahap integrasi sistem jadwal &amp;
                booking berikutnya.
              </p>
            </div>
          </div>

          {/* Departures List */}
          {isLoading ? (
            <p className="text-xs text-[#343C39]">Memuat jadwal dari Supabase...</p>
          ) : loadError ? (
            <div className="rounded-xl border border-red-800/20 bg-red-50 p-4 text-xs text-red-900">
              {loadError}
            </div>
          ) : departures.length === 0 ? (
            <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-6 text-center">
              <Calendar className="mx-auto h-5 w-5 text-[#343C39]" />
              <p className="mt-2 text-sm font-semibold text-[#172C28]">
                Belum ada jadwal keberangkatan
              </p>
              <p className="mt-1 text-xs text-[#343C39]">
                Trip ini belum memiliki entri pada tabel{' '}
                <code className="text-[11px]">trip_departures</code>.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {departures.map((dep) => (
                <div
                  key={dep.id}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <p className="font-display text-sm font-bold text-[#172C28]">
                      {formatDateRangeID(dep.startDate, dep.endDate)}
                    </p>
                    <p className="text-xs tabular-nums text-[#343C39]">
                      {formatRupiah(dep.pricePerPerson)} · Kuota maks:{' '}
                      <strong className="text-[#172C28]">
                        {dep.maxParticipants} peserta
                      </strong>{' '}
                      · Deadline: {formatDateID(dep.bookingDeadline)}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#172C28] shrink-0">
                    {DEPARTURE_STATUS_LABELS[dep.status]}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
