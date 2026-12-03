import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { PRESET_MOUNTAIN_IMAGES } from '../../data/previewData';
import { DestinationInput } from '../../services/destinationService';
import { Destination, DifficultyLevel } from '../../types';

interface DestinationFormModalProps {
  isOpen: boolean;
  editingDestination: Destination | null;
  onClose: () => void;
  onSave: (
    input: DestinationInput,
    editingDestinationId?: string
  ) => Promise<void>;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function DestinationFormModal({
  isOpen,
  editingDestination,
  onClose,
  onSave,
}: DestinationFormModalProps) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [province, setProvince] = useState('');
  const [elevationMeters, setElevationMeters] = useState('2500');
  const [description, setDescription] = useState('');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Menengah');
  const [hikingDistance, setHikingDistance] = useState('');
  const [estimatedDuration, setEstimatedDuration] = useState('');
  const [trailInfo, setTrailInfo] = useState('');
  const [trailheadsText, setTrailheadsText] = useState('');
  const [facilitiesText, setFacilitiesText] = useState('');
  const [waterSources, setWaterSources] = useState('');
  const [safetyNotes, setSafetyNotes] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    if (editingDestination) {
      setName(editingDestination.name);
      setSlug(editingDestination.slug);
      setSlugEdited(true);
      setProvince(editingDestination.province);
      setElevationMeters(String(editingDestination.elevationMeters));
      setDescription(editingDestination.description);
      setDifficulty(editingDestination.difficulty);
      setHikingDistance(editingDestination.hikingDistance ?? '');
      setEstimatedDuration(editingDestination.estimatedDuration ?? '');
      setTrailInfo(editingDestination.trailInfo ?? '');
      setTrailheadsText(editingDestination.trailheads.join(', '));
      setFacilitiesText((editingDestination.facilities ?? []).join('\n'));
      setWaterSources(editingDestination.waterSources ?? '');
      setSafetyNotes(editingDestination.safetyNotes ?? '');
      setImageUrl(editingDestination.imageUrl ?? '');
      setIsActive(editingDestination.isActive);
    } else {
      setName('');
      setSlug('');
      setSlugEdited(false);
      setProvince('');
      setElevationMeters('2800');
      setDescription('');
      setDifficulty('Menengah');
      setHikingDistance('14 km PP');
      setEstimatedDuration('2 Hari 1 Malam');
      setTrailInfo('');
      setTrailheadsText('Basecamp Utama');
      setFacilitiesText('Pos Registrasi\nArea Camp Terbuka');
      setWaterSources('');
      setSafetyNotes('');
      setImageUrl('');
      setIsActive(true);
    }
    setErrorMessage('');
  }, [isOpen, editingDestination]);

  if (!isOpen) return null;

  function handleNameChange(value: string) {
    setName(value);
    if (!slugEdited) {
      setSlug(slugify(value));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');

    if (name.trim().length < 3) {
      setErrorMessage('Nama destinasi minimal 3 karakter.');
      return;
    }
    if (!slug.trim()) {
      setErrorMessage('Slug destinasi wajib diisi.');
      return;
    }
    if (!province.trim()) {
      setErrorMessage('Provinsi/kabupaten wajib diisi.');
      return;
    }
    const parsedElevation = Number(elevationMeters);
    if (!Number.isFinite(parsedElevation) || parsedElevation < 100) {
      setErrorMessage('Ketinggian gunung minimal 100 mdpl.');
      return;
    }
    if (!description.trim()) {
      setErrorMessage('Deskripsi destinasi wajib diisi.');
      return;
    }

    const input: DestinationInput = {
      name,
      slug,
      province,
      elevationMeters: parsedElevation,
      description,
      difficulty,
      hikingDistance,
      estimatedDuration,
      trailInfo,
      trailheads: trailheadsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      facilities: facilitiesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      waterSources,
      safetyNotes,
      imageUrl,
      isActive,
    };

    setIsSubmitting(true);
    try {
      await onSave(input, editingDestination?.id);
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal menyimpan destinasi.'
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
      aria-labelledby="destination-form-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#172C28]/15 bg-[#F5F3ED] text-[#172C28] shadow-xl">
        <div className="flex items-center justify-between border-b border-[#172C28]/12 bg-[#FAF9F5] px-6 py-4">
          <div>
            <h2
              id="destination-form-title"
              className="font-display text-lg font-bold tracking-tight text-[#172C28]"
            >
              {editingDestination ? 'Edit Destinasi Gunung' : 'Tambah Destinasi Baru'}
            </h2>
            <p className="mt-0.5 text-xs text-[#343C39]">
              Lengkapi informasi ketinggian, jalur, sumber air, dan keselamatan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form destinasi"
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
            <div>
              <label
                htmlFor="dest-name"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Nama Destinasi
              </label>
              <input
                id="dest-name"
                type="text"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="Contoh: Gunung Sindoro"
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28]"
              />
            </div>

            <div>
              <label
                htmlFor="dest-slug"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Slug
              </label>
              <input
                id="dest-slug"
                type="text"
                value={slug}
                onChange={(e) => {
                  setSlugEdited(true);
                  setSlug(e.target.value);
                }}
                placeholder="gunung-sindoro"
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28]"
              />
            </div>

            <div>
              <label
                htmlFor="dest-province"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Provinsi / Kabupaten
              </label>
              <input
                id="dest-province"
                type="text"
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                placeholder="Jawa Tengah (Wonosobo & Temanggung)"
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28]"
              />
            </div>

            <div>
              <label
                htmlFor="dest-elevation"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Ketinggian (mdpl)
              </label>
              <input
                id="dest-elevation"
                type="number"
                min={100}
                max={9000}
                value={elevationMeters}
                onChange={(e) => setElevationMeters(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm tabular-nums text-[#172C28]"
              />
            </div>

            <div>
              <label
                htmlFor="dest-difficulty"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Tingkat Kesulitan
              </label>
              <select
                id="dest-difficulty"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28]"
              >
                <option value="Pemula">Pemula</option>
                <option value="Menengah">Menengah</option>
                <option value="Teknis">Teknis</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="dest-active"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Status Aktif
              </label>
              <select
                id="dest-active"
                value={isActive ? 'active' : 'inactive'}
                onChange={(e) => setIsActive(e.target.value === 'active')}
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28]"
              >
                <option value="active">Aktif (Tampil di Katalog)</option>
                <option value="inactive">Nonaktif (Disembunyikan)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="dest-distance"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Jarak Pendakian
              </label>
              <input
                id="dest-distance"
                type="text"
                value={hikingDistance}
                onChange={(e) => setHikingDistance(e.target.value)}
                placeholder="Misal: 14 km PP"
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28]"
              />
            </div>

            <div>
              <label
                htmlFor="dest-duration"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Estimasi Durasi
              </label>
              <input
                id="dest-duration"
                type="text"
                value={estimatedDuration}
                onChange={(e) => setEstimatedDuration(e.target.value)}
                placeholder="Misal: 2 Hari 1 Malam"
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28]"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="dest-description"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Deskripsi
              </label>
              <textarea
                id="dest-description"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] p-3 text-sm text-[#172C28]"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="dest-trail-info"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Informasi Jalur
              </label>
              <textarea
                id="dest-trail-info"
                rows={2}
                value={trailInfo}
                onChange={(e) => setTrailInfo(e.target.value)}
                placeholder="Karakter medan, kemiringan lereng, dan titik penting jalur."
                className="w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] p-3 text-sm text-[#172C28]"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="dest-trailheads"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Pintu Jalur Resmi (pisahkan dengan koma)
              </label>
              <input
                id="dest-trailheads"
                type="text"
                value={trailheadsText}
                onChange={(e) => setTrailheadsText(e.target.value)}
                placeholder="Kledung, Sigedang, Ndoro Arum"
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28]"
              />
            </div>

            <div>
              <label
                htmlFor="dest-facilities"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Fasilitas Basecamp/Jalur (1 per baris)
              </label>
              <textarea
                id="dest-facilities"
                rows={3}
                value={facilitiesText}
                onChange={(e) => setFacilitiesText(e.target.value)}
                className="w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] p-3 text-xs text-[#172C28]"
              />
            </div>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="dest-water"
                  className="mb-1 block text-xs font-medium text-[#343C39]"
                >
                  Sumber Air
                </label>
                <input
                  id="dest-water"
                  type="text"
                  value={waterSources}
                  onChange={(e) => setWaterSources(e.target.value)}
                  placeholder="Misal: Tidak ada di puncak; bawa dari basecamp"
                  className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-xs text-[#172C28]"
                />
              </div>

              <div>
                <label
                  htmlFor="dest-safety"
                  className="mb-1 block text-xs font-medium text-[#343C39]"
                >
                  Catatan Keselamatan
                </label>
                <input
                  id="dest-safety"
                  type="text"
                  value={safetyNotes}
                  onChange={(e) => setSafetyNotes(e.target.value)}
                  placeholder="Misal: Waspadai gas belerang kawah & suhu dingin"
                  className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-xs text-[#172C28]"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="dest-image-preset"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Foto Utama (Opsional — kosongkan untuk kartu kontur topografi)
              </label>
              <select
                id="dest-image-preset"
                value={
                  PRESET_MOUNTAIN_IMAGES.some((p) => p.url === imageUrl)
                    ? imageUrl
                    : ''
                }
                onChange={(e) => setImageUrl(e.target.value)}
                className="mb-2 h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28]"
              >
                <option value="">Tanpa Foto (Kartu Topografi) / Kustom</option>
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
                placeholder="URL atau path gambar..."
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-xs text-[#172C28]"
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
                : editingDestination
                  ? 'Simpan Perubahan'
                  : 'Simpan Destinasi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
