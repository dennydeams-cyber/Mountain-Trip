import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Edit2, ExternalLink, Plus, Trash2, X } from 'lucide-react';
import {
  getDepartureBookingCount,
  tripService,
} from '../../services/tripService';
import {
  DepartureStatus,
  Trip,
  TripDeparture,
  TripPublicationStatus,
} from '../../types';
import { formatDateID, formatDateRangeID, formatRupiah } from '../../utils/formatters';
import { ConfirmDialog } from '../ui/ConfirmDialog';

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

  const [formOpen, setFormOpen] = useState(false);
  const [editingDep, setEditingDep] = useState<TripDeparture | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [pricePerPerson, setPricePerPerson] = useState('1500000');
  const [maxParticipants, setMaxParticipants] = useState('10');
  const [availableSlots, setAvailableSlots] = useState('10');
  const [bookingDeadline, setBookingDeadline] = useState('');
  const [status, setStatus] = useState<DepartureStatus>('open');
  const [scheduleLabel, setScheduleLabel] = useState('');
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<TripDeparture | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [rejectionInput, setRejectionInput] = useState('');

  const loadDepartures = useCallback(async () => {
    if (!trip) return;
    setIsLoading(true);
    try {
      const list = await tripService.getTripDepartures(trip.id);
      setDepartures(list);
    } finally {
      setIsLoading(false);
    }
  }, [trip]);

  useEffect(() => {
    if (isOpen && trip) {
      loadDepartures();
      setFormOpen(false);
      setEditingDep(null);
      setRejectionInput(trip.rejectionNote ?? '');
    }
  }, [isOpen, trip, loadDepartures]);

  if (!isOpen || !trip) return null;

  function openCreateForm() {
    setEditingDep(null);
    setStartDate('2027-07-10');
    setEndDate('2027-07-12');
    setPricePerPerson('1850000');
    setMaxParticipants('10');
    setAvailableSlots('10');
    setBookingDeadline('2027-07-03');
    setStatus('open');
    setScheduleLabel('');
    setFormError('');
    setFormOpen(true);
  }

  function openEditForm(dep: TripDeparture) {
    setEditingDep(dep);
    setStartDate(dep.startDate);
    setEndDate(dep.endDate);
    setPricePerPerson(String(dep.pricePerPerson));
    setMaxParticipants(String(dep.maxParticipants));
    setAvailableSlots(String(dep.availableSlots));
    setBookingDeadline(dep.bookingDeadline);
    setStatus(dep.status);
    setScheduleLabel(dep.scheduleLabel ?? '');
    setFormError('');
    setFormOpen(true);
  }

  async function handleSaveDeparture(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!trip) return;
    setFormError('');

    const payload = {
      startDate,
      endDate,
      pricePerPerson: Number(pricePerPerson),
      maxParticipants: Number(maxParticipants),
      availableSlots: Number(availableSlots),
      bookingDeadline,
      status,
      scheduleLabel,
    };

    setIsSaving(true);
    try {
      if (editingDep) {
        await tripService.updateTripDeparture(editingDep.id, payload);
        onChanged('Jadwal keberangkatan berhasil diperbarui.', 'success');
      } else {
        await tripService.createTripDeparture({
          tripId: trip.id,
          ...payload,
        });
        onChanged('Jadwal keberangkatan baru berhasil ditambahkan.', 'success');
      }
      setFormOpen(false);
      await loadDepartures();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan jadwal keberangkatan.'
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await tripService.deleteTripDeparture(deleteTarget.id);
      setDeleteTarget(null);
      await loadDepartures();
      onChanged('Jadwal keberangkatan berhasil dihapus.', 'success');
    } catch (err) {
      setDeleteTarget(null);
      onChanged(
        err instanceof Error ? err.message : 'Gagal menghapus jadwal.',
        'error'
      );
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleCancelDeparture(dep: TripDeparture) {
    try {
      await tripService.updateTripDeparture(dep.id, { status: 'cancelled' });
      await loadDepartures();
      onChanged(
        'Status jadwal diubah menjadi Cancelled (data transaksi tetap terjaga).',
        'success'
      );
    } catch (err) {
      onChanged(
        err instanceof Error ? err.message : 'Gagal membatalkan jadwal.',
        'error'
      );
    }
  }

  async function handleModerate(nextStatus: TripPublicationStatus) {
    if (!trip) return;
    if (nextStatus === 'rejected' && !rejectionInput.trim()) {
      onChanged('Isi catatan revisi sebelum mengembalikan trip.', 'error');
      return;
    }
    try {
      await tripService.moderateTripPublication(
        trip.id,
        nextStatus,
        nextStatus === 'rejected' ? rejectionInput.trim() : undefined
      );
      onChanged(
        nextStatus === 'published'
          ? 'Trip disetujui dan dipublikasikan ke katalog.'
          : nextStatus === 'rejected'
            ? 'Trip dikembalikan untuk revisi.'
            : 'Status publikasi trip diperbarui.',
        'success'
      );
      onClose();
    } catch (err) {
      onChanged(
        err instanceof Error ? err.message : 'Gagal memperbarui status publikasi.',
        'error'
      );
    }
  }

  return (
    <>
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
                Detail &amp; Manajemen Jadwal Keberangkatan
              </p>
              <h2
                id="departure-manager-title"
                className="mt-0.5 font-display text-lg font-bold tracking-tight text-[#172C28]"
              >
                {trip.title}
              </h2>
              <p className="mt-1 text-xs text-[#343C39]">
                {trip.mountainName} · {trip.routeName || '-'} · {trip.durationLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pengelola jadwal"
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
                  <dt className="text-[#343C39]">Tingkat Kesulitan</dt>
                  <dd className="font-medium text-[#172C28]">{trip.difficulty}</dd>
                </div>
                <div>
                  <dt className="text-[#343C39]">Jenis Trip</dt>
                  <dd className="font-medium text-[#172C28]">{trip.tripType}</dd>
                </div>
                <div>
                  <dt className="text-[#343C39]">Titik Kumpul</dt>
                  <dd className="font-medium text-[#172C28]">{trip.meetingPoint}</dd>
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
                    onClick={() => handleModerate('published')}
                    className="h-9 rounded-lg bg-[#172C28] px-3.5 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] cursor-pointer"
                  >
                    Setujui &amp; Publikasikan
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModerate('suspended')}
                    className="h-9 rounded-lg border border-[#172C28]/20 px-3.5 text-xs font-semibold text-[#172C28] hover:bg-[#172C28]/5 cursor-pointer"
                  >
                    Suspend
                  </button>
                </div>
              </div>

              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={rejectionInput}
                  onChange={(e) => setRejectionInput(e.target.value)}
                  placeholder="Catatan revisi (wajib jika mengembalikan trip untuk revisi)"
                  className="h-9 flex-1 rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-3 text-xs text-[#172C28] focus:border-[#172C28] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleModerate('rejected')}
                  className="h-9 rounded-lg border border-red-800/30 bg-red-50 px-3.5 text-xs font-semibold text-red-900 hover:bg-red-100 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Kembalikan untuk Revisi
                </button>
              </div>
            </div>

            {/* Departures Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#172C28]">
                  Daftar Jadwal Keberangkatan ({departures.length})
                </h3>
                <p className="text-xs text-[#343C39]">
                  Jadwal yang sudah memiliki booking tidak dapat dihapus permanen; gunakan
                  status Cancelled.
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateForm}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#172C28] px-3.5 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Jadwal</span>
              </button>
            </div>

            {/* Add/Edit Departure Form */}
            {formOpen && (
              <form
                onSubmit={handleSaveDeparture}
                className="rounded-xl border border-[#172C28]/20 bg-[#FAF9F5] p-4 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[#172C28]/10 pb-2">
                  <p className="font-display text-sm font-bold text-[#172C28]">
                    {editingDep ? 'Edit Jadwal Keberangkatan' : 'Jadwal Baru'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="text-xs text-[#343C39] hover:text-[#172C28] cursor-pointer"
                  >
                    Tutup form
                  </button>
                </div>

                {formError && (
                  <p className="rounded-lg border border-red-800/20 bg-red-50 px-3 py-2 text-xs text-red-900">
                    {formError}
                  </p>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#343C39]">
                      Tanggal Mulai
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-2.5 text-xs text-[#172C28]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#343C39]">
                      Tanggal Selesai
                    </label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-2.5 text-xs text-[#172C28]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#343C39]">
                      Booking Deadline
                    </label>
                    <input
                      type="date"
                      value={bookingDeadline}
                      onChange={(e) => setBookingDeadline(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-2.5 text-xs text-[#172C28]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#343C39]">
                      Harga per Peserta (Rp)
                    </label>
                    <input
                      type="number"
                      min={10000}
                      step={10000}
                      value={pricePerPerson}
                      onChange={(e) => setPricePerPerson(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-2.5 text-xs tabular-nums text-[#172C28]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#343C39]">
                      Kuota Maksimal
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={maxParticipants}
                      onChange={(e) => setMaxParticipants(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-2.5 text-xs tabular-nums text-[#172C28]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#343C39]">
                      Slot Tersisa
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={availableSlots}
                      onChange={(e) => setAvailableSlots(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-2.5 text-xs tabular-nums text-[#172C28]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#343C39]">
                      Status Jadwal
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as DepartureStatus)}
                      className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-2.5 text-xs text-[#172C28]"
                    >
                      {Object.entries(DEPARTURE_STATUS_LABELS).map(([val, lbl]) => (
                        <option key={val} value={val}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-[#343C39]">
                      Label Batch / Catatan Jadwal (Opsional)
                    </label>
                    <input
                      type="text"
                      value={scheduleLabel}
                      onChange={(e) => setScheduleLabel(e.target.value)}
                      placeholder="Misal: Batch 2 · Jalur Senaru"
                      className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-2.5 text-xs text-[#172C28]"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="h-9 rounded-lg border border-[#172C28]/20 px-3.5 text-xs font-semibold text-[#172C28] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="h-9 rounded-lg bg-[#172C28] px-4 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] disabled:opacity-50 cursor-pointer"
                  >
                    {isSaving ? 'Menyimpan...' : 'Simpan Jadwal'}
                  </button>
                </div>
              </form>
            )}

            {/* Departures List */}
            {isLoading ? (
              <p className="text-xs text-[#343C39]">Memuat jadwal...</p>
            ) : departures.length === 0 ? (
              <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-6 text-center">
                <Calendar className="mx-auto h-5 w-5 text-[#343C39]" />
                <p className="mt-2 text-sm font-semibold text-[#172C28]">
                  Belum ada jadwal keberangkatan
                </p>
                <p className="mt-1 text-xs text-[#343C39]">
                  Tambahkan jadwal pertama agar trip ini dapat dipilih di kalender
                  pendaki.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {departures.map((dep) => {
                  const bookingCount = getDepartureBookingCount(dep.id);
                  const hasBooking = bookingCount > 0;
                  return (
                    <div
                      key={dep.id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-4 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-display font-bold text-[#172C28]">
                            {formatDateRangeID(dep.startDate, dep.endDate)}
                          </span>
                          {dep.scheduleLabel && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#343C39]">
                                {dep.scheduleLabel}
                              </span>
                            </>
                          )}
                          {hasBooking && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-[#C28F51]">
                                {bookingCount} Booking Terkait
                              </span>
                            </>
                          )}
                        </div>
                        <p className="text-xs tabular-nums text-[#343C39]">
                          {formatRupiah(dep.pricePerPerson)} · Slot:{' '}
                          <strong className="text-[#172C28]">
                            {dep.availableSlots}/{dep.maxParticipants}
                          </strong>{' '}
                          · Deadline: {formatDateID(dep.bookingDeadline)} · Status:{' '}
                          <strong className="text-[#172C28]">
                            {DEPARTURE_STATUS_LABELS[dep.status]}
                          </strong>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditForm(dep)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#172C28]/20 px-2.5 text-xs font-medium text-[#172C28] hover:bg-[#172C28]/5 cursor-pointer"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>

                        {hasBooking ? (
                          <button
                            type="button"
                            disabled={dep.status === 'cancelled'}
                            onClick={() => handleCancelDeparture(dep)}
                            className="inline-flex h-8 items-center rounded-lg border border-red-800/25 px-2.5 text-xs font-medium text-red-900 hover:bg-red-50 disabled:opacity-45 cursor-pointer"
                          >
                            {dep.status === 'cancelled'
                              ? 'Sudah Cancelled'
                              : 'Batalkan'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(dep)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-800/25 px-2.5 text-xs font-medium text-red-900 hover:bg-red-50 cursor-pointer"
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
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Hapus Jadwal Keberangkatan?"
        description={
          deleteTarget
            ? `Jadwal ${formatDateRangeID(deleteTarget.startDate, deleteTarget.endDate)} akan dihapus dari daftar keberangkatan.`
            : ''
        }
        confirmLabel="Hapus Jadwal"
        isSubmitting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
