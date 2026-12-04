import { useState } from 'react';
import { Calendar, Edit2, Plus, Trash2 } from 'lucide-react';
import {
  TripSaveInput,
  formatTripType,
  tripService,
} from '../../services/tripService';
import {
  AdminGuideRecord,
  AdminTripSummary,
  Destination,
  Trip,
  TripPublicationStatus,
} from '../../types';
import { formatDateID, formatRupiah } from '../../utils/formatters';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { EmptyState } from '../ui/EmptyState';
import { DepartureManagerModal } from './DepartureManagerModal';
import { TripFormModal } from './TripFormModal';

interface TripManagementSectionProps {
  trips: AdminTripSummary[];
  destinations: Destination[];
  guides: AdminGuideRecord[];
  guidesError?: string | null;
  onRefresh: () => Promise<void>;
  onNotify: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const STATUS_LABELS: Record<TripPublicationStatus, string> = {
  draft: 'Draft',
  pending_approval: 'Menunggu Persetujuan',
  published: 'Published',
  rejected: 'Rejected',
  suspended: 'Suspended',
};

export function TripManagementSection({
  trips,
  destinations,
  guides,
  guidesError,
  onRefresh,
  onNotify,
}: TripManagementSectionProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | TripPublicationStatus>(
    'all'
  );
  const [searchQuery, setSearchQuery] = useState('');

  const [tripFormOpen, setTripFormOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null);
  const [scheduleTrip, setScheduleTrip] = useState<Trip | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AdminTripSummary | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const filteredTrips = trips.filter((item) => {
    if (statusFilter !== 'all' && item.trip.publicationStatus !== statusFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        item.trip.title.toLowerCase().includes(q) ||
        item.destinationName.toLowerCase().includes(q) ||
        item.routeName.toLowerCase().includes(q) ||
        item.guideNames.some((name) => name.toLowerCase().includes(q))
      );
    }
    return true;
  });

  async function handleSaveTrip(
    input: TripSaveInput,
    editingTripId?: string,
    removedOldStoragePaths: string[] = [],
    onCommitted?: (committedTripId: string) => void
  ) {
    const result = editingTripId
      ? await tripService.updateTrip(editingTripId, input, removedOldStoragePaths)
      : await tripService.createTrip(input);

    onCommitted?.(result.tripId);

    try {
      await onRefresh();
      if (result.refreshError) {
        onNotify(
          `${
            editingTripId
              ? 'Perubahan trip berhasil disimpan di Supabase'
              : 'Trip baru berhasil disimpan ke database Supabase'
          }, namun detail terbaru belum sepenuhnya termuat (${result.refreshError}).`,
          'info'
        );
      } else {
        onNotify(
          editingTripId
            ? 'Informasi trip berhasil diperbarui di Supabase.'
            : 'Trip baru berhasil disimpan ke database Supabase.',
          'success'
        );
      }
    } catch (refreshErr) {
      const refreshMsg =
        refreshErr instanceof Error
          ? refreshErr.message
          : 'Gagal menyegarkan daftar trip dari Supabase.';
      onNotify(
        `Trip berhasil disimpan ke Supabase, namun gagal menyegarkan daftar tampilan (${refreshMsg}).`,
        'info'
      );
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await tripService.deleteTrip(deleteTarget.trip.id);
      setDeleteTarget(null);
      await onRefresh();
      onNotify('Trip berhasil dihapus dari database.', 'success');
    } catch (err) {
      setDeleteTarget(null);
      onNotify(
        err instanceof Error ? err.message : 'Gagal menghapus trip.',
        'error'
      );
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleSuspendTrip(trip: Trip) {
    try {
      await tripService.moderateTripPublication(trip.id, 'suspended');
      await onRefresh();
      onNotify(
        `Trip "${trip.title}" dinonaktifkan (Suspended) dari katalog publik.`,
        'info'
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal menonaktifkan trip.',
        'error'
      );
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#172C28]">
            Manajemen Trip
          </h1>
          <p className="mt-1 text-sm text-[#343C39]">
            Kelola paket pendakian, rute destinasi, penugasan multi-guide, itinerary,
            dan galeri foto di Supabase.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingTrip(null);
            setTripFormOpen(true);
          }}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#172C28] px-4 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Trip</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#172C28]/12 bg-[#FAF9F5] p-1">
          {(
            ['all', 'published', 'pending_approval', 'draft', 'rejected', 'suspended'] as const
          ).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#172C28] text-[#F5F3ED]'
                  : 'text-[#343C39] hover:text-[#172C28]'
              }`}
            >
              {st === 'all' ? 'Semua' : STATUS_LABELS[st]}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Cari nama trip, gunung, rute, atau guide..."
          aria-label="Cari trip"
          className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-xs text-[#172C28] focus:border-[#172C28] focus:outline-none sm:w-72"
        />
      </div>

      {/* Table (Desktop) & Cards (Mobile) */}
      {filteredTrips.length === 0 ? (
        <EmptyState
          title="Tidak ada trip ditemukan"
          description="Sesuaikan filter status atau kata kunci pencarian, atau tambahkan paket trip baru."
        />
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] lg:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#172C28]/10 text-xs text-[#343C39]">
                  <th className="px-4 py-3.5 font-medium">Nama Trip</th>
                  <th className="px-4 py-3.5 font-medium">Destinasi &amp; Rute</th>
                  <th className="px-4 py-3.5 font-medium">Tim Pemandu</th>
                  <th className="px-4 py-3.5 font-medium">Jenis</th>
                  <th className="px-4 py-3.5 font-medium">Harga Mulai</th>
                  <th className="px-4 py-3.5 font-medium">Jadwal Terdekat</th>
                  <th className="px-4 py-3.5 font-medium">Status</th>
                  <th className="px-4 py-3.5 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#172C28]/10">
                {filteredTrips.map((row) => {
                  const assistantCount = Math.max(0, row.guideCount - 1);
                  return (
                    <tr key={row.trip.id} className="hover:bg-[#F5F3ED]/60">
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-[#172C28]">{row.trip.title}</p>
                        <p className="text-[11px] text-[#343C39]">
                          /{row.trip.slug} · {row.trip.itineraries.length} agenda ·{' '}
                          {row.trip.media.length} foto
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#343C39]">
                        <p className="font-medium text-[#172C28]">
                          {row.destinationName}
                        </p>
                        <p className="text-[11px] text-[#343C39]">{row.routeName}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#172C28]">
                        <p className="font-medium">{row.leadGuideName}</p>
                        {assistantCount > 0 && (
                          <p className="text-[11px] text-[#343C39]">
                            +{assistantCount} asisten pemandu
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#343C39]">
                        {formatTripType(row.trip.tripType)}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold tabular-nums text-[#172C28]">
                        {row.startingPrice !== null
                          ? formatRupiah(row.startingPrice)
                          : 'Belum ada'}
                      </td>
                      <td className="px-4 py-3.5 text-xs tabular-nums text-[#343C39]">
                        {row.nearestDeparture
                          ? formatDateID(row.nearestDeparture.startDate)
                          : 'Belum ada jadwal'}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-[#172C28]">
                        {STATUS_LABELS[row.trip.publicationStatus]}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setScheduleTrip(row.trip)}
                            title="Lihat Jadwal & Moderasi"
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-[#172C28]/20 px-2.5 text-xs font-medium text-[#172C28] hover:bg-[#172C28]/5 cursor-pointer"
                          >
                            <Calendar className="h-3.5 w-3.5" />
                            <span>Jadwal ({row.departuresCount})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTrip(row.trip);
                              setTripFormOpen(true);
                            }}
                            title="Edit Trip"
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-[#172C28]/20 px-2.5 text-xs font-medium text-[#172C28] hover:bg-[#172C28]/5 cursor-pointer"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          {row.hasDepartures ? (
                            <button
                              type="button"
                              disabled={row.trip.publicationStatus === 'suspended'}
                              onClick={() => void handleSuspendTrip(row.trip)}
                              title="Memiliki jadwal keberangkatan — nonaktifkan dengan Suspend"
                              className="inline-flex h-8 items-center rounded-md border border-red-800/25 px-2.5 text-xs font-medium text-red-900 hover:bg-red-50 disabled:opacity-45 cursor-pointer"
                            >
                              Suspend
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(row)}
                              title="Hapus Trip"
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-red-800/25 px-2.5 text-xs font-medium text-red-900 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card Layout */}
          <div className="grid grid-cols-1 gap-4 lg:hidden">
            {filteredTrips.map((row) => {
              const assistantCount = Math.max(0, row.guideCount - 1);
              return (
                <div
                  key={row.trip.id}
                  className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-[#343C39]">
                        {row.destinationName} · {row.routeName} ·{' '}
                        {formatTripType(row.trip.tripType)}
                      </p>
                      <h3 className="mt-0.5 font-display text-base font-bold text-[#172C28]">
                        {row.trip.title}
                      </h3>
                    </div>
                    <span className="text-xs font-semibold text-[#172C28]">
                      {STATUS_LABELS[row.trip.publicationStatus]}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs text-[#343C39]">
                    <div>
                      Lead:{' '}
                      <strong className="text-[#172C28]">
                        {row.leadGuideName}
                      </strong>
                      {assistantCount > 0 && ` (+${assistantCount})`}
                    </div>
                    <div className="tabular-nums">
                      Mulai:{' '}
                      <strong className="text-[#172C28]">
                        {row.startingPrice !== null
                          ? formatRupiah(row.startingPrice)
                          : '-'}
                      </strong>
                    </div>
                    <div className="col-span-2 tabular-nums">
                      Jadwal terdekat:{' '}
                      {row.nearestDeparture
                        ? formatDateID(row.nearestDeparture.startDate)
                        : 'Belum ada jadwal'}{' '}
                      ({row.departuresCount} jadwal)
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-[#172C28]/10 pt-3">
                    <button
                      type="button"
                      onClick={() => setScheduleTrip(row.trip)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#172C28]/20 px-3 text-xs font-semibold text-[#172C28] cursor-pointer"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      <span>Detail &amp; Jadwal ({row.departuresCount})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTrip(row.trip);
                        setTripFormOpen(true);
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#172C28]/20 px-3 text-xs font-semibold text-[#172C28] cursor-pointer"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    {row.hasDepartures ? (
                      <button
                        type="button"
                        disabled={row.trip.publicationStatus === 'suspended'}
                        onClick={() => void handleSuspendTrip(row.trip)}
                        className="inline-flex h-9 items-center rounded-lg border border-red-800/25 px-3 text-xs font-semibold text-red-900 disabled:opacity-45 cursor-pointer"
                      >
                        Suspend
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(row)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-800/25 px-3 text-xs font-semibold text-red-900 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <TripFormModal
        isOpen={tripFormOpen}
        editingTrip={editingTrip}
        destinations={destinations}
        guides={guides}
        guidesError={guidesError}
        onClose={() => setTripFormOpen(false)}
        onSave={handleSaveTrip}
      />

      <DepartureManagerModal
        isOpen={Boolean(scheduleTrip)}
        trip={scheduleTrip}
        onClose={() => {
          setScheduleTrip(null);
          void onRefresh();
        }}
        onChanged={(msg, type) => {
          onNotify(msg, type);
          void onRefresh();
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Hapus Trip?"
        description={
          deleteTarget
            ? `Trip "${deleteTarget.trip.title}" beserta penugasan pemandu, itinerary, dan medianya akan dihapus permanen dari Supabase.`
            : ''
        }
        confirmLabel="Hapus Trip"
        isSubmitting={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
