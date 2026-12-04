import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { PRESET_MOUNTAIN_IMAGES } from '../../data/previewData';
import { TripInput } from '../../services/tripService';
import {
  AdminGuideRecord,
  Destination,
  DifficultyLevel,
  Trip,
  TripPublicationStatus,
  TripType,
} from '../../types';

interface TripFormModalProps {
  isOpen: boolean;
  editingTrip: Trip | null;
  editingGuideName?: string;
  destinations: Destination[];
  guides: AdminGuideRecord[];
  guidesError?: string | null;
  onClose: () => void;
  onSave: (input: TripInput, editingTripId?: string) => Promise<void>;
}

function formatGuideOptionLabel(guide: AdminGuideRecord): string {
  const statusLabel =
    guide.verificationStatus === 'verified'
      ? 'Terverifikasi'
      : guide.verificationStatus === 'rejected'
        ? 'Ditolak'
        : guide.verificationStatus === 'pending'
          ? 'Pending'
          : 'Profil Belum Lengkap';
  return `${guide.fullName} — ${statusLabel}${guide.isActive ? '' : ' [Nonaktif]'}`;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

const PUBLICATION_OPTIONS: Array<{
  value: TripPublicationStatus;
  label: string;
}> = [
  { value: 'draft', label: 'Draft' },
  { value: 'pending_approval', label: 'Menunggu Persetujuan' },
  { value: 'published', label: 'Published' },
  { value: 'rejected', label: 'Rejected (Revisi)' },
  { value: 'suspended', label: 'Suspended' },
];

export function TripFormModal({
  isOpen,
  editingTrip,
  editingGuideName,
  destinations,
  guides,
  guidesError,
  onClose,
  onSave,
}: TripFormModalProps) {
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEditedManually, setSlugEditedManually] = useState(false);
  const [destinationId, setDestinationId] = useState('');
  const [routeName, setRouteName] = useState('');
  const [guideId, setGuideId] = useState('');
  const [description, setDescription] = useState('');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Menengah');
  const [tripType, setTripType] = useState<TripType>('Open Trip');
  const [durationDays, setDurationDays] = useState('2');
  const [meetingPoint, setMeetingPoint] = useState('');
  const [includedText, setIncludedText] = useState('');
  const [requiredGearText, setRequiredGearText] = useState('');
  const [imageUrl, setImageUrl] = useState(PRESET_MOUNTAIN_IMAGES[0].url);
  const [publicationStatus, setPublicationStatus] =
    useState<TripPublicationStatus>('draft');
  const [rejectionNote, setRejectionNote] = useState('');

  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    if (editingTrip) {
      setTitle(editingTrip.title);
      setSlug(editingTrip.slug);
      setSlugEditedManually(true);
      setDestinationId(editingTrip.destinationId);
      setRouteName(editingTrip.routeName ?? '');
      setGuideId(editingTrip.guideId);
      setDescription(editingTrip.description ?? '');
      setDifficulty(editingTrip.difficulty);
      setTripType(editingTrip.tripType);
      setDurationDays(String(editingTrip.durationDays));
      setMeetingPoint(editingTrip.meetingPoint);
      setIncludedText(editingTrip.included.join('\n'));
      setRequiredGearText(editingTrip.requiredGear.join('\n'));
      setImageUrl(editingTrip.imageUrl);
      setPublicationStatus(editingTrip.publicationStatus);
      setRejectionNote(editingTrip.rejectionNote ?? '');
    } else {
      setTitle('');
      setSlug('');
      setSlugEditedManually(false);
      const defaultGuide =
        guides.find((g) => g.isActive && g.verificationStatus === 'verified') ??
        guides.find((g) => g.isActive) ??
        guides[0];
      setDestinationId(destinations[0]?.id ?? '');
      setRouteName('');
      setGuideId(defaultGuide?.userId ?? '');
      setDescription('');
      setDifficulty('Menengah');
      setTripType('Open Trip');
      setDurationDays('2');
      setMeetingPoint('');
      setIncludedText(
        'Pemandu bersertifikat APGI\nIzin masuk Taman Nasional\nTenda & logistik makan selama pendakian'
      );
      setRequiredGearText(
        'Sepatu trekking ber-grip\nJaket tahan angin & hujan\nHeadlamp + baterai cadangan'
      );
      setImageUrl(PRESET_MOUNTAIN_IMAGES[0].url);
      setPublicationStatus('published');
      setRejectionNote('');
    }
    setErrorMessage('');
  }, [isOpen, editingTrip, destinations, guides]);

  if (!isOpen) return null;

  function handleTitleChange(nextTitle: string) {
    setTitle(nextTitle);
    if (!slugEditedManually) {
      setSlug(slugify(nextTitle));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');

    if (title.trim().length < 4) {
      setErrorMessage('Nama trip minimal 4 karakter.');
      return;
    }
    if (!slug.trim()) {
      setErrorMessage('Slug trip wajib diisi.');
      return;
    }
    if (!destinationId) {
      setErrorMessage('Pilih destinasi gunung.');
      return;
    }
    if (!routeName.trim()) {
      setErrorMessage('Rute pendakian wajib diisi.');
      return;
    }
    if (!guideId) {
      setErrorMessage('Pilih pemandu pemilik / penanggung jawab.');
      return;
    }
    const parsedDays = Number(durationDays);
    if (!Number.isFinite(parsedDays) || parsedDays < 1) {
      setErrorMessage('Durasi pendakian minimal 1 hari.');
      return;
    }
    if (publicationStatus === 'rejected' && !rejectionNote.trim()) {
      setErrorMessage('Sertakan catatan revisi saat status disetel ke Rejected.');
      return;
    }

    const selectedGuide = guides.find((g) => g.userId === guideId);

    const input: TripInput = {
      title,
      slug,
      destinationId,
      routeName,
      guideId,
      guideName:
        selectedGuide?.fullName ??
        (editingTrip && guideId === editingTrip.guideId
          ? editingGuideName || editingTrip.guideName
          : undefined),
      description,
      difficulty,
      tripType,
      durationDays: parsedDays,
      meetingPoint,
      included: includedText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      requiredGear: requiredGearText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      imageUrl,
      publicationStatus,
      rejectionNote,
    };

    setIsSubmitting(true);
    try {
      await onSave(input, editingTrip?.id);
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal menyimpan data trip.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#172C28]/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trip-form-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#172C28]/15 bg-[#F5F3ED] text-[#172C28] shadow-xl">
        <div className="flex items-center justify-between border-b border-[#172C28]/12 bg-[#FAF9F5] px-6 py-4">
          <div>
            <h2
              id="trip-form-modal-title"
              className="font-display text-lg font-bold tracking-tight text-[#172C28]"
            >
              {editingTrip ? 'Edit Informasi Trip' : 'Tambah Trip Baru'}
            </h2>
            <p className="mt-0.5 text-xs text-[#343C39]">
              Informasi paket terpisah dari jadwal keberangkatan (TripDeparture).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form trip"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#343C39] hover:bg-[#172C28]/8 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-4">
          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-red-800/20 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-900"
            >
              {errorMessage}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="trip-title"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Nama Trip
              </label>
              <input
                id="trip-title"
                type="text"
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Contoh: Gunung Sindoro — Jalur Kledung 2H1M"
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="trip-slug"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Slug URL
              </label>
              <input
                id="trip-slug"
                type="text"
                value={slug}
                onChange={(e) => {
                  setSlugEditedManually(true);
                  setSlug(e.target.value);
                }}
                placeholder="gunung-sindoro-kledung"
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="trip-destination"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Destinasi Gunung
              </label>
              <select
                id="trip-destination"
                value={destinationId}
                onChange={(e) => setDestinationId(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none"
              >
                {destinations.map((dest) => (
                  <option key={dest.id} value={dest.id}>
                    {dest.name}
                    {dest.province ? ` (${dest.province})` : ''}
                    {!dest.isActive ? ' [Nonaktif]' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="trip-route"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Rute Pendakian
              </label>
              <input
                id="trip-route"
                type="text"
                value={routeName}
                onChange={(e) => setRouteName(e.target.value)}
                placeholder="Misal: Sembalun – Plawangan – Torean"
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="trip-guide"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Guide Pemilik / Penanggung Jawab
              </label>
              <select
                id="trip-guide"
                value={guideId}
                onChange={(e) => setGuideId(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none"
              >
                {guides.length === 0 &&
                  !(editingTrip && editingTrip.guideId) && (
                    <option value="">Belum ada pemandu terdaftar</option>
                  )}
                {editingTrip &&
                  editingTrip.guideId &&
                  !guides.some((g) => g.userId === editingTrip.guideId) && (
                    <option value={editingTrip.guideId}>
                      {editingGuideName ||
                        editingTrip.guideName ||
                        'Pemandu Sebelumnya'}{' '}
                      (Data Pratinjau)
                    </option>
                  )}
                {guides.map((g) => (
                  <option key={g.userId} value={g.userId}>
                    {formatGuideOptionLabel(g)}
                  </option>
                ))}
              </select>
              {guidesError && (
                <p className="mt-1 text-[11px] text-red-900">{guidesError}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="trip-type"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Jenis Trip
              </label>
              <select
                id="trip-type"
                value={tripType}
                onChange={(e) => setTripType(e.target.value as TripType)}
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none"
              >
                <option value="Open Trip">Open Trip</option>
                <option value="Private Trip">Private Trip</option>
                <option value="Expedition">Expedition</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="trip-difficulty"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Tingkat Kesulitan
              </label>
              <select
                id="trip-difficulty"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none"
              >
                <option value="Pemula">Pemula</option>
                <option value="Menengah">Menengah</option>
                <option value="Teknis">Teknis</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="trip-duration"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Durasi (Hari)
              </label>
              <input
                id="trip-duration"
                type="number"
                min={1}
                max={14}
                value={durationDays}
                onChange={(e) => setDurationDays(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm tabular-nums text-[#172C28] focus:border-[#172C28] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="trip-status"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Status Publikasi
              </label>
              <select
                id="trip-status"
                value={publicationStatus}
                onChange={(e) =>
                  setPublicationStatus(e.target.value as TripPublicationStatus)
                }
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none"
              >
                {PUBLICATION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {publicationStatus === 'rejected' && (
              <div className="sm:col-span-2">
                <label
                  htmlFor="trip-rejection-note"
                  className="mb-1 block text-xs font-medium text-red-900"
                >
                  Catatan Revisi untuk Pemandu
                </label>
                <input
                  id="trip-rejection-note"
                  type="text"
                  value={rejectionNote}
                  onChange={(e) => setRejectionNote(e.target.value)}
                  placeholder="Contoh: Lengkapi daftar perlengkapan keselamatan."
                  className="h-10 w-full rounded-lg border border-red-800/30 bg-[#FAF9F5] px-3 text-sm text-[#172C28] focus:border-red-900 focus:outline-none"
                />
              </div>
            )}

            <div className="sm:col-span-2">
              <label
                htmlFor="trip-meeting-point"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Titik Kumpul (Meeting Point)
              </label>
              <input
                id="trip-meeting-point"
                type="text"
                value={meetingPoint}
                onChange={(e) => setMeetingPoint(e.target.value)}
                placeholder="Misal: Basecamp Kledung / Stasiun Yogyakarta"
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="trip-description"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Deskripsi Ekspedisi
              </label>
              <textarea
                id="trip-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ringkasan karakter rute, ritme perjalanan, dan nilai utama paket ini."
                className="w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] p-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="trip-included"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Fasilitas Termasuk (1 baris per item)
              </label>
              <textarea
                id="trip-included"
                rows={3}
                value={includedText}
                onChange={(e) => setIncludedText(e.target.value)}
                className="w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] p-3 text-xs leading-relaxed text-[#172C28] focus:border-[#172C28] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="trip-gear"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Perlengkapan Wajib (1 baris per item)
              </label>
              <textarea
                id="trip-gear"
                rows={3}
                value={requiredGearText}
                onChange={(e) => setRequiredGearText(e.target.value)}
                className="w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] p-3 text-xs leading-relaxed text-[#172C28] focus:border-[#172C28] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="trip-image-preset"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Foto Utama (Pilih Preset atau Masukkan Path/URL)
              </label>
              <select
                id="trip-image-preset"
                value={
                  PRESET_MOUNTAIN_IMAGES.some((p) => p.url === imageUrl)
                    ? imageUrl
                    : ''
                }
                onChange={(e) => {
                  if (e.target.value) setImageUrl(e.target.value);
                }}
                className="mb-2 h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none"
              >
                <option value="">URL Kustom</option>
                {PRESET_MOUNTAIN_IMAGES.map((preset) => (
                  <option key={preset.url} value={preset.url}>
                    {preset.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="/src/assets/images/..."
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-xs text-[#172C28] focus:border-[#172C28] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-[#172C28]/10 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="h-10 rounded-lg border border-[#172C28]/20 px-4 text-xs font-semibold text-[#172C28] hover:bg-[#172C28]/5 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-10 rounded-lg bg-[#172C28] px-5 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting
                ? 'Menyimpan...'
                : editingTrip
                  ? 'Simpan Perubahan'
                  : 'Simpan Trip'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
