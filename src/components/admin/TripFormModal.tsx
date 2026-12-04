import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Plus, Star, Trash2, Upload, X } from 'lucide-react';
import { PRESET_MOUNTAIN_IMAGES } from '../../data/previewData';
import { formatRouteDifficulty } from '../../services/routeService';
import {
  TRIP_TYPE_OPTIONS,
  TripItineraryInput,
  TripMediaInput,
  TripSaveInput,
  resolveTripMediaUrl,
  tripService,
} from '../../services/tripService';
import {
  AdminGuideRecord,
  Destination,
  Route,
  Trip,
  TripPublicationStatus,
  TripType,
} from '../../types';
import { SafeImage } from '../ui/SafeImage';

interface TripFormModalProps {
  isOpen: boolean;
  editingTrip: Trip | null;
  destinations: Destination[];
  guides: AdminGuideRecord[];
  guidesError?: string | null;
  onClose: () => void;
  onSave: (
    input: TripSaveInput,
    editingTripId?: string,
    removedOldStoragePaths?: string[],
    onCommitted?: (committedTripId: string) => void
  ) => Promise<void>;
}

interface DraftItineraryRow {
  localKey: string;
  id?: string;
  dayNumber: string;
  activityTime: string;
  title: string;
  description: string;
}

interface DraftMediaRow {
  localKey: string;
  id?: string;
  storagePath: string;
  publicUrl: string;
  caption: string;
  isCover: boolean;
  isNewlyUploaded: boolean;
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
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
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
  destinations,
  guides,
  guidesError,
  onClose,
  onSave,
}: TripFormModalProps) {
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEditedManually, setSlugEditedManually] = useState(false);

  const [selectedDestinationId, setSelectedDestinationId] = useState('');
  const [routeId, setRouteId] = useState('');

  const [selectedGuideIds, setSelectedGuideIds] = useState<string[]>([]);
  const [leadGuideId, setLeadGuideId] = useState('');

  const [tripType, setTripType] = useState<TripType>('open_trip');
  const [publicationStatus, setPublicationStatus] =
    useState<TripPublicationStatus>('draft');
  const [meetingPoint, setMeetingPoint] = useState('');
  const [meetingInstructions, setMeetingInstructions] = useState('');
  const [description, setDescription] = useState('');
  const [inclusionsText, setInclusionsText] = useState('');
  const [exclusionsText, setExclusionsText] = useState('');
  const [requirementsText, setRequirementsText] = useState('');
  const [cancellationPolicy, setCancellationPolicy] = useState('');

  const [itineraries, setItineraries] = useState<DraftItineraryRow[]>([]);
  const [mediaItems, setMediaItems] = useState<DraftMediaRow[]>([]);
  const [presetImageToAdd, setPresetImageToAdd] = useState(
    PRESET_MOUNTAIN_IMAGES[0]?.url ?? ''
  );
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);

  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const newlyUploadedPathsRef = useRef<string[]>([]);
  const originalPersistedPathsRef = useRef<string[]>([]);
  const committedTripIdRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!isOpen) return;

    newlyUploadedPathsRef.current = [];
    committedTripIdRef.current = editingTrip?.id;

    if (editingTrip) {
      setTitle(editingTrip.title);
      setSlug(editingTrip.slug);
      setSlugEditedManually(true);

      const initialDestId =
        editingTrip.destination?.id ??
        destinations.find((d) =>
          (d.routes ?? []).some((r) => r.id === editingTrip.routeId)
        )?.id ??
        destinations[0]?.id ??
        '';
      setSelectedDestinationId(initialDestId);
      setRouteId(editingTrip.routeId ?? '');

      const assignedIds = Array.from(
        new Set(
          [
            editingTrip.guideId,
            ...editingTrip.guideAssignments.map((a) => a.guideId),
          ].filter(Boolean)
        )
      );
      setSelectedGuideIds(assignedIds);
      setLeadGuideId(editingTrip.guideId || assignedIds[0] || '');

      setTripType(editingTrip.tripType);
      setPublicationStatus(editingTrip.publicationStatus);
      setMeetingPoint(editingTrip.meetingPoint ?? '');
      setMeetingInstructions(editingTrip.meetingInstructions ?? '');
      setDescription(editingTrip.description ?? '');
      setInclusionsText(editingTrip.inclusions.join('\n'));
      setExclusionsText(editingTrip.exclusions.join('\n'));
      setRequirementsText(editingTrip.requirements.join('\n'));
      setCancellationPolicy(editingTrip.cancellationPolicy ?? '');

      setItineraries(
        editingTrip.itineraries.map((item, idx) => ({
          localKey: item.id || `it-${idx}-${Date.now()}`,
          id: item.id,
          dayNumber: String(item.dayNumber),
          activityTime: item.activityTime ?? '',
          title: item.title,
          description: item.description ?? '',
        }))
      );

      const mappedMedia = editingTrip.media.map((item, idx) => ({
        localKey: item.id || `med-${idx}-${Date.now()}`,
        id: item.id,
        storagePath: item.storagePath,
        publicUrl: item.publicUrl,
        caption: item.caption ?? '',
        isCover: item.isCover,
        isNewlyUploaded: false,
      }));
      setMediaItems(mappedMedia);
      originalPersistedPathsRef.current = editingTrip.media.map((m) => m.storagePath);
    } else {
      setTitle('');
      setSlug('');
      setSlugEditedManually(false);

      const firstDestWithRoutes =
        destinations.find((d) => d.isActive && (d.routes?.length ?? 0) > 0) ??
        destinations.find((d) => (d.routes?.length ?? 0) > 0) ??
        destinations[0];
      const firstRoute =
        firstDestWithRoutes?.routes?.find((r) => r.isActive) ??
        firstDestWithRoutes?.routes?.[0];
      setSelectedDestinationId(firstDestWithRoutes?.id ?? '');
      setRouteId(firstRoute?.id ?? '');

      const defaultGuide =
        guides.find((g) => g.isActive && g.verificationStatus === 'verified') ??
        guides.find((g) => g.isActive) ??
        guides[0];
      setSelectedGuideIds(defaultGuide ? [defaultGuide.userId] : []);
      setLeadGuideId(defaultGuide?.userId ?? '');

      setTripType('open_trip');
      setPublicationStatus('draft');
      setMeetingPoint('');
      setMeetingInstructions('');
      setDescription('');
      setInclusionsText(
        'Pemandu bersertifikat APGI\nPerizinan masuk kawasan konservasi\nPeralatan camp komunal & logistik makan selama pendakian'
      );
      setExclusionsText(
        'Transportasi menuju titik kumpul dari kota asal\nPerlengkapan pribadi peserta'
      );
      setRequirementsText(
        'Sepatu trekking ber-grip\nJaket tahan angin & hujan\nHeadlamp + baterai cadangan'
      );
      setCancellationPolicy('');
      setItineraries([
        {
          localKey: `it-new-1-${Date.now()}`,
          dayNumber: '1',
          activityTime: '07:00',
          title: 'Registrasi Basecamp & Briefing Awal',
          description: '',
        },
      ]);
      setMediaItems([]);
      originalPersistedPathsRef.current = [];
    }

    setErrorMessage('');
  }, [isOpen, editingTrip, destinations, guides]);

  const selectedDestination = useMemo(
    () => destinations.find((d) => d.id === selectedDestinationId) ?? null,
    [destinations, selectedDestinationId]
  );

  const availableRoutes: Route[] = useMemo(() => {
    const destRoutes = selectedDestination?.routes ?? [];
    if (
      editingTrip?.route &&
      editingTrip.route.destinationId === selectedDestinationId &&
      !destRoutes.some((r) => r.id === editingTrip.route!.id)
    ) {
      return [editingTrip.route, ...destRoutes];
    }
    return destRoutes;
  }, [selectedDestination, selectedDestinationId, editingTrip]);

  const missingGuideIds = useMemo(
    () =>
      selectedGuideIds.filter((id) => !guides.some((g) => g.userId === id)),
    [selectedGuideIds, guides]
  );

  if (!isOpen) return null;

  function handleDestinationChange(nextDestId: string) {
    setSelectedDestinationId(nextDestId);
    const dest = destinations.find((d) => d.id === nextDestId);
    const firstActiveRoute =
      dest?.routes?.find((r) => r.isActive) ?? dest?.routes?.[0];
    setRouteId(firstActiveRoute?.id ?? '');
  }

  function handleTitleChange(nextTitle: string) {
    setTitle(nextTitle);
    if (!slugEditedManually) {
      setSlug(slugify(nextTitle));
    }
  }

  function toggleGuideSelection(guideUserId: string) {
    setSelectedGuideIds((prev) => {
      const exists = prev.includes(guideUserId);
      if (exists) {
        const next = prev.filter((id) => id !== guideUserId);
        if (leadGuideId === guideUserId) {
          setLeadGuideId(next[0] ?? '');
        }
        return next;
      }
      const next = [...prev, guideUserId];
      if (!leadGuideId) {
        setLeadGuideId(guideUserId);
      }
      return next;
    });
  }

  function selectLeadGuide(guideUserId: string) {
    setLeadGuideId(guideUserId);
    setSelectedGuideIds((prev) =>
      prev.includes(guideUserId) ? prev : [guideUserId, ...prev]
    );
  }

  function addItineraryRow() {
    const lastDay =
      itineraries.length > 0
        ? Math.max(1, Number(itineraries[itineraries.length - 1].dayNumber) || 1)
        : 1;
    setItineraries((prev) => [
      ...prev,
      {
        localKey: `it-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        dayNumber: String(lastDay),
        activityTime: '',
        title: '',
        description: '',
      },
    ]);
  }

  function updateItineraryRow(
    localKey: string,
    patch: Partial<Omit<DraftItineraryRow, 'localKey'>>
  ) {
    setItineraries((prev) =>
      prev.map((row) => (row.localKey === localKey ? { ...row, ...patch } : row))
    );
  }

  function moveItineraryRow(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= itineraries.length) return;
    setItineraries((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  }

  function removeItineraryRow(localKey: string) {
    setItineraries((prev) => prev.filter((row) => row.localKey !== localKey));
  }

  async function handleUploadTripMedia(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setErrorMessage('');
    setIsUploadingMedia(true);
    try {
      const uploaded = await tripService.uploadTripImage(
        file,
        slug || title || 'trip'
      );
      newlyUploadedPathsRef.current.push(uploaded.storagePath);
      setMediaItems((prev) => [
        ...prev,
        {
          localKey: `med-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          storagePath: uploaded.storagePath,
          publicUrl: uploaded.publicUrl,
          caption: '',
          isCover: prev.length === 0,
          isNewlyUploaded: true,
        },
      ]);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal mengunggah gambar trip.'
      );
    } finally {
      setIsUploadingMedia(false);
    }
  }

  function handleAddPresetMedia() {
    const cleanPath = presetImageToAdd.trim();
    if (!cleanPath) return;
    setMediaItems((prev) => [
      ...prev,
      {
        localKey: `med-preset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        storagePath: cleanPath,
        publicUrl: resolveTripMediaUrl(cleanPath),
        caption: '',
        isCover: prev.length === 0,
        isNewlyUploaded: false,
      },
    ]);
  }

  function handleSetCoverMedia(localKey: string) {
    setMediaItems((prev) =>
      prev.map((item) => ({ ...item, isCover: item.localKey === localKey }))
    );
  }

  function handleRemoveMediaItem(localKey: string) {
    const target = mediaItems.find((item) => item.localKey === localKey);
    if (target?.isNewlyUploaded) {
      newlyUploadedPathsRef.current = newlyUploadedPathsRef.current.filter(
        (p) => p !== target.storagePath
      );
      void tripService.removeTripStorageFiles([target.storagePath]);
    }

    setMediaItems((prev) => {
      const next = prev.filter((item) => item.localKey !== localKey);
      if (next.length > 0 && !next.some((item) => item.isCover)) {
        next[0] = { ...next[0], isCover: true };
      }
      return next;
    });
  }

  function moveMediaItem(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= mediaItems.length) return;
    setMediaItems((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  }

  async function handleCancelModal() {
    if (newlyUploadedPathsRef.current.length > 0) {
      await tripService.removeTripStorageFiles(newlyUploadedPathsRef.current);
      newlyUploadedPathsRef.current = [];
    }
    onClose();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');

    if (title.trim().length < 4) {
      setErrorMessage('Nama trip minimal 4 karakter.');
      return;
    }
    if (!slug.trim() || !/^[a-z0-9-]+$/.test(slug.trim().toLowerCase())) {
      setErrorMessage(
        'Slug trip wajib diisi dan hanya boleh menggunakan huruf kecil, angka, serta tanda hubung (-).'
      );
      return;
    }
    if (!routeId) {
      setErrorMessage('Pilih destinasi dan rute pendakian terlebih dahulu.');
      return;
    }
    if (selectedGuideIds.length === 0) {
      setErrorMessage('Pilih minimal satu pemandu yang ditugaskan pada trip ini.');
      return;
    }
    if (!leadGuideId || !selectedGuideIds.includes(leadGuideId)) {
      setErrorMessage('Lead guide wajib dipilih dari daftar pemandu yang ditugaskan.');
      return;
    }

    const dayOrderCounters = new Map<number, number>();
    const preparedItineraries: TripItineraryInput[] = [];
    for (let i = 0; i < itineraries.length; i++) {
      const row = itineraries[i];
      const parsedDay = Math.floor(Number(row.dayNumber));
      if (!Number.isFinite(parsedDay) || parsedDay < 1) {
        setErrorMessage(`Hari ke- pada baris itinerary #${i + 1} minimal 1.`);
        return;
      }
      if (!row.title.trim()) {
        setErrorMessage(`Judul agenda pada baris itinerary #${i + 1} wajib diisi.`);
        return;
      }
      const nextOrder = (dayOrderCounters.get(parsedDay) ?? 0) + 1;
      dayOrderCounters.set(parsedDay, nextOrder);
      preparedItineraries.push({
        id: row.id,
        dayNumber: parsedDay,
        activityTime: row.activityTime.trim() || null,
        title: row.title.trim(),
        description: row.description.trim() || null,
        displayOrder: nextOrder,
      });
    }

    const preparedMedia: TripMediaInput[] = mediaItems.map((item, idx) => ({
      id: item.id,
      storagePath: item.storagePath,
      caption: item.caption.trim() || null,
      displayOrder: idx + 1,
      isCover: item.isCover,
    }));
    if (preparedMedia.length > 0 && !preparedMedia.some((m) => m.isCover)) {
      preparedMedia[0].isCover = true;
    }

    const keptPaths = new Set(preparedMedia.map((m) => m.storagePath));
    const removedOldStoragePaths = originalPersistedPathsRef.current.filter(
      (oldPath) => !keptPaths.has(oldPath)
    );

    const input: TripSaveInput = {
      title: title.trim(),
      slug: slug.trim().toLowerCase(),
      routeId,
      leadGuideId,
      guideIds: selectedGuideIds,
      description: description.trim() || null,
      tripType,
      publicationStatus,
      meetingPoint: meetingPoint.trim() || null,
      meetingInstructions: meetingInstructions.trim() || null,
      inclusions: inclusionsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      exclusions: exclusionsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      requirements: requirementsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      cancellationPolicy: cancellationPolicy.trim() || null,
      itineraries: preparedItineraries,
      media: preparedMedia,
    };

    const targetTripId = committedTripIdRef.current ?? editingTrip?.id;
    const markCommitted = (committedTripId: string) => {
      committedTripIdRef.current = committedTripId;
      newlyUploadedPathsRef.current = [];
      originalPersistedPathsRef.current = preparedMedia.map((m) => m.storagePath);
      setMediaItems((prev) =>
        prev.map((item) => ({ ...item, isNewlyUploaded: false }))
      );
    };

    setIsSubmitting(true);
    try {
      await onSave(input, targetTripId, removedOldStoragePaths, markCommitted);
      newlyUploadedPathsRef.current = [];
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
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#172C28]/15 bg-[#F5F3ED] text-[#172C28] shadow-xl">
        <div className="flex items-center justify-between border-b border-[#172C28]/12 bg-[#FAF9F5] px-6 py-4">
          <div>
            <h2
              id="trip-form-modal-title"
              className="font-display text-lg font-bold tracking-tight text-[#172C28]"
            >
              {editingTrip ? 'Edit Informasi Trip' : 'Tambah Trip Baru'}
            </h2>
            <p className="mt-0.5 text-xs text-[#343C39]">
              Terhubung ke tabel Supabase (trips, trip_guides, trip_itineraries,
              trip_media) melalui rute destinasi.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleCancelModal()}
            aria-label="Tutup form trip"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#343C39] hover:bg-[#172C28]/8 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-6">
          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-red-800/20 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-900"
            >
              {errorMessage}
            </div>
          )}

          {/* Core Info & Route Selection */}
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
                placeholder="Contoh: Gunung Rinjani — Lintas Sembalun ke Torean"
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
                placeholder="rinjani-sembalun-torean"
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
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
                  {TRIP_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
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
            </div>

            <div>
              <label
                htmlFor="trip-destination"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Destinasi Gunung (Supabase)
              </label>
              <select
                id="trip-destination"
                value={selectedDestinationId}
                onChange={(e) => handleDestinationChange(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none"
              >
                {destinations.length === 0 && (
                  <option value="">Belum ada destinasi di database</option>
                )}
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
                Rute Pendakian (route_id)
              </label>
              <select
                id="trip-route"
                value={routeId}
                onChange={(e) => setRouteId(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none"
              >
                {availableRoutes.length === 0 ? (
                  <option value="">Destinasi ini belum memiliki rute</option>
                ) : (
                  availableRoutes.map((route) => (
                    <option key={route.id} value={route.id}>
                      {route.name} · {formatRouteDifficulty(route.difficulty)}
                      {!route.isActive ? ' [Nonaktif]' : ''}
                    </option>
                  ))
                )}
              </select>
              {selectedDestination && availableRoutes.length === 0 && (
                <p className="mt-1 text-[11px] text-red-900">
                  Tambahkan rute terlebih dahulu di menu Manajemen Destinasi sebelum
                  membuat trip untuk gunung ini.
                </p>
              )}
            </div>
          </div>

          {/* Multi-Guide Assignment */}
          <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-[#172C28]">
                  Penugasan Tim Pemandu (Multi-Guide)
                </h3>
                <p className="text-xs text-[#343C39]">
                  Pilih satu atau lebih pemandu dan tentukan tepat satu Lead Guide (
                  <code className="text-[11px]">trips.guide_id</code>).
                </p>
              </div>
              <span className="text-xs font-semibold tabular-nums text-[#172C28]">
                {selectedGuideIds.length} dipilih
              </span>
            </div>

            {guidesError && (
              <p className="rounded-lg border border-red-800/20 bg-red-50 px-3 py-2 text-xs text-red-900">
                {guidesError}
              </p>
            )}

            <div className="max-h-48 overflow-y-auto divide-y divide-[#172C28]/10 rounded-lg border border-[#172C28]/12 bg-[#F5F3ED]">
              {missingGuideIds.map((gId) => {
                const isLead = leadGuideId === gId;
                return (
                  <div
                    key={gId}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked
                        onChange={() => toggleGuideSelection(gId)}
                        className="h-4 w-4 accent-[#172C28]"
                      />
                      <span className="font-medium text-[#172C28]">
                        Pemandu Sebelumnya ({gId.slice(0, 8)}...)
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => selectLeadGuide(gId)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                        isLead
                          ? 'bg-[#172C28] text-[#D9A86C]'
                          : 'border border-[#172C28]/20 text-[#343C39] hover:text-[#172C28]'
                      }`}
                    >
                      {isLead ? 'Lead Guide' : 'Jadikan Lead'}
                    </button>
                  </div>
                );
              })}

              {guides.length === 0 && missingGuideIds.length === 0 ? (
                <p className="p-3 text-xs text-[#343C39]">
                  Belum ada daftar pemandu tersedia dari server.
                </p>
              ) : (
                guides.map((g) => {
                  const isChecked = selectedGuideIds.includes(g.userId);
                  const isLead = leadGuideId === g.userId;
                  return (
                    <div
                      key={g.userId}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <label className="flex items-center gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleGuideSelection(g.userId)}
                          className="h-4 w-4 accent-[#172C28]"
                        />
                        <span className="font-medium text-[#172C28]">
                          {formatGuideOptionLabel(g)}
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() => selectLeadGuide(g.userId)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                          isLead
                            ? 'bg-[#172C28] text-[#D9A86C]'
                            : 'border border-[#172C28]/20 text-[#343C39] hover:text-[#172C28]'
                        }`}
                      >
                        {isLead ? 'Lead Guide' : 'Jadikan Lead'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Meeting Point, Description, Inclusions, Exclusions, Requirements, Policy */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="trip-meeting-point"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Titik Kumpul (meeting_point)
              </label>
              <input
                id="trip-meeting-point"
                type="text"
                value={meetingPoint}
                onChange={(e) => setMeetingPoint(e.target.value)}
                placeholder="Misal: Basecamp Sembalun / Stasiun Malang"
                className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="trip-meeting-instructions"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Instruksi Pertemuan (meeting_instructions)
              </label>
              <input
                id="trip-meeting-instructions"
                type="text"
                value={meetingInstructions}
                onChange={(e) => setMeetingInstructions(e.target.value)}
                placeholder="Misal: Registrasi peserta pukul 06.30 di lobi basecamp"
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
                htmlFor="trip-inclusions"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Sudah Termasuk (inclusions, 1 per baris)
              </label>
              <textarea
                id="trip-inclusions"
                rows={3}
                value={inclusionsText}
                onChange={(e) => setInclusionsText(e.target.value)}
                className="w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] p-3 text-xs leading-relaxed text-[#172C28] focus:border-[#172C28] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="trip-exclusions"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Tidak Termasuk (exclusions, 1 per baris)
              </label>
              <textarea
                id="trip-exclusions"
                rows={3}
                value={exclusionsText}
                onChange={(e) => setExclusionsText(e.target.value)}
                className="w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] p-3 text-xs leading-relaxed text-[#172C28] focus:border-[#172C28] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="trip-requirements"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Persyaratan &amp; Perlengkapan Wajib (requirements, 1 per baris)
              </label>
              <textarea
                id="trip-requirements"
                rows={3}
                value={requirementsText}
                onChange={(e) => setRequirementsText(e.target.value)}
                className="w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] p-3 text-xs leading-relaxed text-[#172C28] focus:border-[#172C28] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="trip-cancellation"
                className="mb-1 block text-xs font-medium text-[#343C39]"
              >
                Kebijakan Pembatalan (cancellation_policy)
              </label>
              <textarea
                id="trip-cancellation"
                rows={3}
                value={cancellationPolicy}
                onChange={(e) => setCancellationPolicy(e.target.value)}
                placeholder="Misal: Refund 50% hingga H-14 sebelum keberangkatan..."
                className="w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] p-3 text-xs leading-relaxed text-[#172C28] focus:border-[#172C28] focus:outline-none"
              />
            </div>
          </div>

          {/* Itinerary Editor (trip_itineraries) */}
          <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-[#172C28]">
                  Rencana Perjalanan (trip_itineraries)
                </h3>
                <p className="text-xs text-[#343C39]">
                  Susun agenda per hari beserta waktu kegiatan opsional.
                </p>
              </div>
              <button
                type="button"
                onClick={addItineraryRow}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#172C28]/20 bg-[#F5F3ED] px-3 text-xs font-semibold text-[#172C28] hover:bg-[#172C28]/5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Agenda</span>
              </button>
            </div>

            {itineraries.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#172C28]/20 p-4 text-center text-xs text-[#343C39]">
                Belum ada agenda itinerary. Klik "Tambah Agenda" untuk menambahkan.
              </p>
            ) : (
              <div className="space-y-3">
                {itineraries.map((row, idx) => (
                  <div
                    key={row.localKey}
                    className="rounded-lg border border-[#172C28]/12 bg-[#F5F3ED] p-3 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#C28F51]">
                        Agenda #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveItineraryRow(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Naikkan urutan itinerary"
                          className="flex h-7 w-7 items-center justify-center rounded border border-[#172C28]/15 text-[#172C28] disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveItineraryRow(idx, 1)}
                          disabled={idx === itineraries.length - 1}
                          aria-label="Turunkan urutan itinerary"
                          className="flex h-7 w-7 items-center justify-center rounded border border-[#172C28]/15 text-[#172C28] disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItineraryRow(row.localKey)}
                          aria-label="Hapus agenda"
                          className="flex h-7 w-7 items-center justify-center rounded border border-red-800/20 text-red-900 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[11px] text-[#343C39]">
                          Hari Ke-
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={30}
                          value={row.dayNumber}
                          onChange={(e) =>
                            updateItineraryRow(row.localKey, {
                              dayNumber: e.target.value,
                            })
                          }
                          className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-2.5 text-xs tabular-nums text-[#172C28]"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="mb-1 block text-[11px] text-[#343C39]">
                          Waktu (Opsional)
                        </label>
                        <input
                          type="text"
                          value={row.activityTime}
                          onChange={(e) =>
                            updateItineraryRow(row.localKey, {
                              activityTime: e.target.value,
                            })
                          }
                          placeholder="05:00 WITA"
                          className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-2.5 text-xs text-[#172C28]"
                        />
                      </div>
                      <div className="sm:col-span-7">
                        <label className="mb-1 block text-[11px] text-[#343C39]">
                          Judul Kegiatan
                        </label>
                        <input
                          type="text"
                          value={row.title}
                          onChange={(e) =>
                            updateItineraryRow(row.localKey, { title: e.target.value })
                          }
                          placeholder="Pendakian menuju Pos 3 & Camp Plawangan"
                          className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-2.5 text-xs text-[#172C28]"
                        />
                      </div>
                      <div className="sm:col-span-12">
                        <textarea
                          rows={2}
                          value={row.description}
                          onChange={(e) =>
                            updateItineraryRow(row.localKey, {
                              description: e.target.value,
                            })
                          }
                          placeholder="Deskripsi aktivitas, elevasi, atau catatan jalur (opsional)"
                          className="w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] p-2.5 text-xs text-[#172C28]"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Media Gallery Editor (trip_media + bucket trip-images) */}
          <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-[#172C28]">
                  Galeri Foto Trip (trip_media · bucket trip-images)
                </h3>
                <p className="text-xs text-[#343C39]">
                  Unggah foto ke Supabase Storage atau tambahkan aset pratinjau, lalu
                  tandai satu foto sebagai Cover Utama.
                </p>
              </div>
              <label className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#172C28] px-3 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                <span>{isUploadingMedia ? 'Mengunggah...' : 'Unggah Foto'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={isUploadingMedia}
                  onChange={handleUploadTripMedia}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <select
                value={presetImageToAdd}
                onChange={(e) => setPresetImageToAdd(e.target.value)}
                aria-label="Pilih foto aset bawaan"
                className="h-9 flex-1 rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-3 text-xs text-[#172C28]"
              >
                {PRESET_MOUNTAIN_IMAGES.map((preset) => (
                  <option key={preset.url} value={preset.url}>
                    {preset.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddPresetMedia}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#172C28]/20 bg-[#F5F3ED] px-3 text-xs font-semibold text-[#172C28] hover:bg-[#172C28]/5 cursor-pointer"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Tambah Foto Pilihan</span>
              </button>
            </div>

            {mediaItems.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#172C28]/20 p-4 text-center text-xs text-[#343C39]">
                Belum ada foto media trip. Jika dikosongkan, kartu trip akan memakai
                foto utama destinasi (atau grafik kontur).
              </p>
            ) : (
              <div className="space-y-2.5">
                {mediaItems.map((media, idx) => (
                  <div
                    key={media.localKey}
                    className="flex flex-col gap-3 rounded-lg border border-[#172C28]/12 bg-[#F5F3ED] p-3 sm:flex-row sm:items-center"
                  >
                    <div className="h-16 w-24 shrink-0 overflow-hidden rounded-md bg-[#172C28]">
                      <SafeImage
                        src={media.publicUrl}
                        alt={media.caption || `Media ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="truncate text-[11px] text-[#343C39]">
                        {media.storagePath}
                      </p>
                      <input
                        type="text"
                        value={media.caption}
                        onChange={(e) =>
                          setMediaItems((prev) =>
                            prev.map((m) =>
                              m.localKey === media.localKey
                                ? { ...m, caption: e.target.value }
                                : m
                            )
                          )
                        }
                        placeholder="Caption foto (opsional)"
                        className="h-8 w-full rounded-md border border-[#172C28]/15 bg-[#FAF9F5] px-2.5 text-xs text-[#172C28]"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSetCoverMedia(media.localKey)}
                        className={`inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-[11px] font-semibold cursor-pointer ${
                          media.isCover
                            ? 'bg-[#172C28] text-[#D9A86C]'
                            : 'border border-[#172C28]/20 text-[#343C39] hover:text-[#172C28]'
                        }`}
                      >
                        <Star className="h-3 w-3" />
                        <span>{media.isCover ? 'Cover' : 'Set Cover'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => moveMediaItem(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Geser foto ke atas"
                        className="flex h-8 w-8 items-center justify-center rounded-md border border-[#172C28]/15 text-[#172C28] disabled:opacity-35 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveMediaItem(idx, 1)}
                        disabled={idx === mediaItems.length - 1}
                        aria-label="Geser foto ke bawah"
                        className="flex h-8 w-8 items-center justify-center rounded-md border border-[#172C28]/15 text-[#172C28] disabled:opacity-35 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveMediaItem(media.localKey)}
                        aria-label="Hapus foto"
                        className="flex h-8 w-8 items-center justify-center rounded-md border border-red-800/20 text-red-900 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-[#172C28]/10 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => void handleCancelModal()}
              disabled={isSubmitting || isUploadingMedia}
              className="h-10 rounded-lg border border-[#172C28]/20 px-4 text-xs font-semibold text-[#172C28] hover:bg-[#172C28]/5 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isUploadingMedia}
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
