import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  Edit2,
  ExternalLink,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEPARTURE_STATUS_LABELS,
  DEPARTURE_STATUS_OPTIONS,
  DepartureSaveInput,
  departureService,
  getTodayJakartaISO,
  localDateTimeInputToIso,
  timestampToLocalDateTimeInput,
} from '../../services/departureService';
import { formatRouteDifficulty } from '../../services/routeService';
import { formatTripType, tripService } from '../../services/tripService';
import {
  DepartureStatus,
  Trip,
  TripDeparture,
  TripPublicationStatus,
} from '../../types';
import {
  formatDateRangeID,
  formatDateTimeID,
  formatRupiah,
} from '../../utils/formatters';
import { ConfirmDialog } from '../ui/ConfirmDialog';

interface DepartureManagerModalProps {
  isOpen: boolean;
  trip: Trip | null;
  onClose: () => void;
  onChanged: (message: string, type?: 'success' | 'error') => void;
}

const STATUS_BADGE_CLASSES: Record<DepartureStatus, string> = {
  scheduled: 'border border-[#172C28]/20 bg-[#172C28]/8 text-[#172C28]',
  cancelled: 'border border-red-800/20 bg-red-50 text-red-900',
  completed: 'border border-[#172C28]/15 bg-[#F5F3ED] text-[#343C39]',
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

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingDeparture, setEditingDeparture] = useState<TripDeparture | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [pricePerPerson, setPricePerPerson] = useState('');
  const [maxParticipants, setMaxParticipants] = useState('12');
  const [bookingDeadline, setBookingDeadline] = useState('');
  const [status, setStatus] = useState<DepartureStatus>('scheduled');

  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<TripDeparture | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const resetForm = useCallback(() => {
    setIsFormOpen(false);
    setEditingDeparture(null);
    setStartDate('');
    setEndDate('');
    setPricePerPerson('');
    setMaxParticipants('12');
    setBookingDeadline('');
    setStatus('scheduled');
    setFormError(null);
  }, []);

  const loadDepartures = useCallback(async () => {
    if (!trip) return;
    setIsLoading(true);
    setLoadError(null);
    try {
      const list = await departureService.getDeparturesByTrip(trip.id);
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
      resetForm();
      setActionError(null);
      setDeleteTarget(null);
      void loadDepartures();
    }
  }, [isOpen, trip, loadDepartures, resetForm]);

  if (!isOpen || !trip) return null;

  function openCreateForm() {
    setEditingDeparture(null);
    setStartDate('');
    setEndDate('');
    setPricePerPerson('');
    setMaxParticipants('12');
    setBookingDeadline('');
    setStatus('scheduled');
    setFormError(null);
    setActionError(null);
    setIsFormOpen(true);
  }

  function openEditForm(dep: TripDeparture) {
    setEditingDeparture(dep);
    setStartDate(dep.startDate);
    setEndDate(dep.endDate);
    setPricePerPerson(String(dep.pricePerPerson));
    setMaxParticipants(String(dep.maxParticipants));
    setBookingDeadline(timestampToLocalDateTimeInput(dep.bookingDeadline));
    setStatus(dep.status);
    setFormError(null);
    setActionError(null);
    setIsFormOpen(true);
  }

  async function handleSubmitDeparture(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!trip) return;
    setFormError(null);
    setActionError(null);

    if (!startDate) {
      setFormError('Tanggal mulai keberangkatan wajib diisi.');
      return;
    }
    if (!endDate) {
      setFormError('Tanggal selesai keberangkatan wajib diisi.');
      return;
    }
    if (endDate < startDate) {
      setFormError('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
      return;
    }

    let normalizedDeadlineIso: string | null = null;
    try {
      normalizedDeadlineIso = localDateTimeInputToIso(bookingDeadline);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Format batas waktu booking tidak valid.'
      );
      return;
    }

    if (normalizedDeadlineIso) {
      const deadlineMs = Date.parse(normalizedDeadlineIso);
      const startDayEndWibMs = Date.parse(`${startDate}T23:59:59.999+07:00`);
      if (Number.isFinite(startDayEndWibMs) && deadlineMs > startDayEndWibMs) {
        setFormError(
          'Batas booking tidak boleh melewati hari keberangkatan (23:59 WIB pada tanggal mulai).'
        );
        return;
      }
    }

    const parsedPrice = Number(pricePerPerson);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setFormError('Harga per orang harus bernilai lebih dari Rp 0.');
      return;
    }

    const parsedMax = Math.floor(Number(maxParticipants));
    if (!Number.isFinite(parsedMax) || parsedMax < 1) {
      setFormError('Kuota maksimal peserta minimal 1 orang.');
      return;
    }

    if (status === 'completed' && endDate >= getTodayJakartaISO()) {
      setFormError(
        'Status Selesai (completed) hanya dapat dipilih jika tanggal selesai keberangkatan sudah melewati hari ini (WIB).'
      );
      return;
    }

    const payload: DepartureSaveInput = {
      tripId: trip.id,
      startDate,
      endDate,
      pricePerPerson: parsedPrice,
      maxParticipants: parsedMax,
      bookingDeadline: normalizedDeadlineIso,
      status,
    };

    setIsSaving(true);
    try {
      if (editingDeparture) {
        await departureService.updateDeparture(editingDeparture.id, payload);
        resetForm();
        await loadDepartures();
        onChanged('Jadwal keberangkatan berhasil diperbarui.', 'success');
      } else {
        await departureService.createDeparture(payload);
        resetForm();
        await loadDepartures();
        onChanged('Jadwal keberangkatan baru berhasil ditambahkan.', 'success');
      }
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan jadwal keberangkatan ke Supabase.'
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!trip || !deleteTarget) return;
    setIsDeleting(true);
    setActionError(null);
    try {
      await departureService.deleteDeparture(deleteTarget.id, trip.id);
      if (editingDeparture?.id === deleteTarget.id) {
        resetForm();
      }
      setDeleteTarget(null);
      await loadDepartures();
      onChanged('Jadwal keberangkatan berhasil dihapus.', 'success');
    } catch (err) {
      setDeleteTarget(null);
      setActionError(
        err instanceof Error
          ? err.message
          : 'Gagal menghapus jadwal keberangkatan.'
      );
    } finally {
      setIsDeleting(false);
    }
  }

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
                Ringkasan Trip, Moderasi &amp; Manajemen Jadwal Keberangkatan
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

            {/* Departures Header & Add Button */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#172C28]">
                    Jadwal Keberangkatan ({departures.length})
                  </h3>
                  <p className="text-xs text-[#343C39]">
                    Kelola tanggal keberangkatan, kuota maksimal, harga per peserta, dan
                    batas booking.
                  </p>
                </div>

                {!isFormOpen && (
                  <button
                    type="button"
                    onClick={openCreateForm}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#172C28] px-3.5 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Tambah Jadwal</span>
                  </button>
                )}
              </div>

              {actionError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-red-800/25 bg-red-50 p-3.5 text-xs text-red-900"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{actionError}</span>
                </div>
              )}

              {/* Create / Edit Departure Form */}
              {isFormOpen && (
                <form
                  onSubmit={(e) => void handleSubmitDeparture(e)}
                  className="rounded-xl border border-[#172C28]/20 bg-[#FAF9F5] p-4 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[#172C28]/10 pb-3">
                    <h4 className="font-display text-sm font-bold text-[#172C28]">
                      {editingDeparture
                        ? 'Edit Jadwal Keberangkatan'
                        : 'Tambah Jadwal Keberangkatan Baru'}
                    </h4>
                    <button
                      type="button"
                      onClick={resetForm}
                      disabled={isSaving}
                      className="text-xs font-medium text-[#343C39] hover:text-[#172C28] cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>

                  {formError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-lg border border-red-800/25 bg-red-50 p-3 text-xs text-red-900"
                    >
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{formError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor="dep-start-date"
                        className="mb-1.5 block text-xs font-medium text-[#343C39]"
                      >
                        Tanggal Mulai *
                      </label>
                      <input
                        id="dep-start-date"
                        type="date"
                        required
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#172C28]/20 bg-[#F5F3ED] px-3 text-xs text-[#172C28] focus:border-[#172C28] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="dep-end-date"
                        className="mb-1.5 block text-xs font-medium text-[#343C39]"
                      >
                        Tanggal Selesai *
                      </label>
                      <input
                        id="dep-end-date"
                        type="date"
                        required
                        min={startDate || undefined}
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#172C28]/20 bg-[#F5F3ED] px-3 text-xs text-[#172C28] focus:border-[#172C28] focus:outline-none"
                      />
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label
                          htmlFor="dep-booking-deadline"
                          className="block text-xs font-medium text-[#343C39]"
                        >
                          Batas Booking (Opsional)
                        </label>
                        {bookingDeadline && (
                          <button
                            type="button"
                            onClick={() => setBookingDeadline('')}
                            className="text-[11px] font-medium text-[#C28F51] hover:underline cursor-pointer"
                          >
                            Kosongkan
                          </button>
                        )}
                      </div>
                      <input
                        id="dep-booking-deadline"
                        type="datetime-local"
                        value={bookingDeadline}
                        onChange={(e) => setBookingDeadline(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#172C28]/20 bg-[#F5F3ED] px-3 text-xs text-[#172C28] focus:border-[#172C28] focus:outline-none"
                      />
                      <p className="mt-1 text-[11px] text-[#343C39]">
                        Menggunakan waktu WIB (Asia/Jakarta).
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="dep-price"
                        className="mb-1.5 block text-xs font-medium text-[#343C39]"
                      >
                        Harga per Orang (IDR) *
                      </label>
                      <input
                        id="dep-price"
                        type="number"
                        required
                        min={1}
                        step={1}
                        placeholder="1450000"
                        value={pricePerPerson}
                        onChange={(e) => setPricePerPerson(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#172C28]/20 bg-[#F5F3ED] px-3 text-xs tabular-nums text-[#172C28] focus:border-[#172C28] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="dep-max-participants"
                        className="mb-1.5 block text-xs font-medium text-[#343C39]"
                      >
                        Kuota Maksimal Peserta *
                      </label>
                      <input
                        id="dep-max-participants"
                        type="number"
                        required
                        min={1}
                        step={1}
                        value={maxParticipants}
                        onChange={(e) => setMaxParticipants(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#172C28]/20 bg-[#F5F3ED] px-3 text-xs tabular-nums text-[#172C28] focus:border-[#172C28] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="dep-status"
                        className="mb-1.5 block text-xs font-medium text-[#343C39]"
                      >
                        Status Jadwal *
                      </label>
                      <select
                        id="dep-status"
                        value={status}
                        onChange={(e) => setStatus(e.target.value as DepartureStatus)}
                        className="h-10 w-full rounded-lg border border-[#172C28]/20 bg-[#F5F3ED] px-3 text-xs text-[#172C28] focus:border-[#172C28] focus:outline-none"
                      >
                        {DEPARTURE_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {editingDeparture && (
                    <p className="text-[11px] text-[#343C39]">
                      Catatan: jika jadwal sudah memiliki booking aktif, tanggal mulai/selesai
                      tidak dapat diubah, kuota tidak boleh lebih kecil dari peserta aktif, dan
                      status tidak dapat langsung diubah ke Dibatalkan.
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#172C28]/10 pt-3">
                    <button
                      type="button"
                      onClick={resetForm}
                      disabled={isSaving}
                      className="h-9 rounded-lg border border-[#172C28]/20 px-4 text-xs font-semibold text-[#172C28] hover:bg-[#172C28]/5 disabled:opacity-50 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="h-9 rounded-lg bg-[#172C28] px-4 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] disabled:opacity-50 cursor-pointer"
                    >
                      {isSaving
                        ? 'Menyimpan...'
                        : editingDeparture
                          ? 'Simpan Perubahan'
                          : 'Simpan Jadwal'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Departures List */}
            {isLoading ? (
              <p className="text-xs text-[#343C39]">Memuat jadwal dari Supabase...</p>
            ) : loadError ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-800/20 bg-red-50 p-4 text-xs text-red-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{loadError}</span>
              </div>
            ) : departures.length === 0 ? (
              <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-6 text-center">
                <Calendar className="mx-auto h-5 w-5 text-[#343C39]" />
                <p className="mt-2 text-sm font-semibold text-[#172C28]">
                  Belum ada jadwal keberangkatan
                </p>
                <p className="mt-1 text-xs text-[#343C39]">
                  Tambahkan jadwal keberangkatan agar trip dapat dipilih pada kalender
                  halaman publik.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {departures.map((dep) => {
                  const isEditingThis = editingDeparture?.id === dep.id;
                  return (
                    <div
                      key={dep.id}
                      className={`flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-center ${
                        isEditingThis
                          ? 'border-[#172C28] bg-[#FAF9F5] ring-1 ring-[#172C28]/20'
                          : 'border-[#172C28]/12 bg-[#FAF9F5]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-display text-sm font-bold text-[#172C28]">
                            {formatDateRangeID(dep.startDate, dep.endDate)}
                          </p>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_CLASSES[dep.status]}`}
                          >
                            {DEPARTURE_STATUS_LABELS[dep.status]}
                          </span>
                        </div>
                        <p className="text-xs tabular-nums text-[#343C39]">
                          {formatRupiah(dep.pricePerPerson)} · Kuota maks:{' '}
                          <strong className="text-[#172C28]">
                            {dep.maxParticipants} peserta
                          </strong>{' '}
                          · Batas booking: {formatDateTimeID(dep.bookingDeadline)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditForm(dep)}
                          disabled={isSaving || isDeleting}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-[#172C28]/20 px-2.5 text-xs font-medium text-[#172C28] hover:bg-[#172C28]/5 disabled:opacity-50 cursor-pointer"
                        >
                          <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(dep)}
                          disabled={isSaving || isDeleting}
                          aria-label={`Hapus jadwal ${formatDateRangeID(dep.startDate, dep.endDate)}`}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-red-800/25 px-2.5 text-xs font-medium text-red-900 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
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
            ? `Jadwal ${formatDateRangeID(deleteTarget.startDate, deleteTarget.endDate)} akan dihapus permanen dari Supabase. Penghapusan ditolak jika jadwal ini sudah memiliki riwayat booking.`
            : ''
        }
        confirmLabel="Hapus Jadwal"
        isSubmitting={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
