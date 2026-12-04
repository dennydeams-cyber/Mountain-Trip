import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Edit2, Plus, Power, Route as RouteIcon, Trash2, X } from 'lucide-react';
import {
  formatRouteDifficulty,
  ROUTE_DIFFICULTY_OPTIONS,
  RouteInput,
  routeService,
} from '../../services/routeService';
import { Destination, Route, RouteDifficulty } from '../../types';
import { ConfirmDialog } from '../ui/ConfirmDialog';

interface RouteManagerModalProps {
  isOpen: boolean;
  destination: Destination | null;
  onClose: () => void;
  onChanged: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export function RouteManagerModal({
  isOpen,
  destination,
  onClose,
  onChanged,
}: RouteManagerModalProps) {
  const [routes, setRoutes] = useState<Route[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingRoute, setEditingRoute] = useState<Route | null>(null);
  const [name, setName] = useState('');
  const [trailhead, setTrailhead] = useState('');
  const [summit, setSummit] = useState('');
  const [distanceKm, setDistanceKm] = useState('');
  const [elevationGainM, setElevationGainM] = useState('');
  const [estimatedDurationHours, setEstimatedDurationHours] = useState('');
  const [difficulty, setDifficulty] = useState<'' | RouteDifficulty>('moderate');
  const [gpxStoragePath, setGpxStoragePath] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Route | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadRoutes = useCallback(async () => {
    if (!destination) return;
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await routeService.getRoutesByDestination(destination.id, {
        activeOnly: false,
      });
      setRoutes(data);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Gagal memuat daftar rute.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [destination]);

  useEffect(() => {
    if (isOpen && destination) {
      void loadRoutes();
      setFormOpen(false);
      setEditingRoute(null);
      setFormError('');
    }
  }, [isOpen, destination, loadRoutes]);

  if (!isOpen || !destination) return null;

  function openCreateForm() {
    setEditingRoute(null);
    setName('');
    setTrailhead('');
    setSummit('');
    setDistanceKm('');
    setElevationGainM('');
    setEstimatedDurationHours('');
    setDifficulty('moderate');
    setGpxStoragePath('');
    setDescription('');
    setIsActive(true);
    setFormError('');
    setFormOpen(true);
  }

  function openEditForm(route: Route) {
    setEditingRoute(route);
    setName(route.name);
    setTrailhead(route.trailhead ?? '');
    setSummit(route.summit ?? '');
    setDistanceKm(route.distanceKm !== null ? String(route.distanceKm) : '');
    setElevationGainM(
      route.elevationGainM !== null ? String(route.elevationGainM) : ''
    );
    setEstimatedDurationHours(
      route.estimatedDurationHours !== null
        ? String(route.estimatedDurationHours)
        : ''
    );
    setDifficulty(route.difficulty ?? '');
    setGpxStoragePath(route.gpxStoragePath ?? '');
    setDescription(route.description ?? '');
    setIsActive(route.isActive);
    setFormError('');
    setFormOpen(true);
  }

  async function handleSaveRoute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!destination) return;
    setFormError('');

    if (name.trim().length < 2) {
      setFormError('Nama rute minimal 2 karakter.');
      return;
    }

    const parsedDistance = distanceKm.trim() ? Number(distanceKm) : null;
    if (parsedDistance !== null && (!Number.isFinite(parsedDistance) || parsedDistance < 0)) {
      setFormError('Jarak rute (km) harus angka 0 atau lebih.');
      return;
    }

    const parsedGain = elevationGainM.trim() ? Number(elevationGainM) : null;
    if (
      parsedGain !== null &&
      (!Number.isFinite(parsedGain) || !Number.isInteger(parsedGain) || parsedGain < 0)
    ) {
      setFormError('Elevation gain (m) harus bilangan bulat 0 atau lebih.');
      return;
    }

    const parsedDuration = estimatedDurationHours.trim()
      ? Number(estimatedDurationHours)
      : null;
    if (parsedDuration !== null && (!Number.isFinite(parsedDuration) || parsedDuration < 0)) {
      setFormError('Estimasi durasi (jam) harus angka 0 atau lebih.');
      return;
    }

    const payload: Omit<RouteInput, 'destinationId'> = {
      name,
      trailhead: trailhead.trim() || null,
      summit: summit.trim() || null,
      distanceKm: parsedDistance,
      elevationGainM: parsedGain,
      estimatedDurationHours: parsedDuration,
      difficulty: difficulty || null,
      gpxStoragePath: gpxStoragePath.trim() || null,
      description: description.trim() || null,
      isActive,
    };

    setIsSaving(true);
    try {
      if (editingRoute) {
        await routeService.updateRoute(editingRoute.id, payload);
        onChanged('Data rute pendakian berhasil diperbarui.', 'success');
      } else {
        await routeService.createRoute({
          destinationId: destination.id,
          ...payload,
        });
        onChanged('Rute pendakian baru berhasil ditambahkan.', 'success');
      }
      setFormOpen(false);
      await loadRoutes();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan data rute.'
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleActive(route: Route) {
    try {
      await routeService.toggleRouteStatus(route.id, !route.isActive);
      await loadRoutes();
      onChanged(
        route.isActive
          ? `Rute "${route.name}" dinonaktifkan.`
          : `Rute "${route.name}" diaktifkan kembali.`,
        'info'
      );
    } catch (err) {
      onChanged(
        err instanceof Error ? err.message : 'Gagal mengubah status rute.',
        'error'
      );
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await routeService.deleteRoute(deleteTarget.id);
      setDeleteTarget(null);
      await loadRoutes();
      onChanged('Rute pendakian berhasil dihapus.', 'success');
    } catch (err) {
      setDeleteTarget(null);
      onChanged(
        err instanceof Error ? err.message : 'Gagal menghapus rute.',
        'error'
      );
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#172C28]/70 p-4 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-labelledby="route-manager-title"
      >
        <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#172C28]/15 bg-[#F5F3ED] text-[#172C28] shadow-xl">
          <div className="flex items-start justify-between gap-4 border-b border-[#172C28]/12 bg-[#FAF9F5] px-6 py-4">
            <div>
              <p className="text-xs font-medium text-[#C28F51]">
                Manajemen Jalur &amp; Rute Pendakian
              </p>
              <h2
                id="route-manager-title"
                className="mt-0.5 font-display text-lg font-bold tracking-tight text-[#172C28]"
              >
                {destination.name}
              </h2>
              <p className="mt-1 text-xs text-[#343C39]">
                {[destination.province, destination.region].filter(Boolean).join(' · ') ||
                  'Destinasi Gunung'}{' '}
                {destination.elevationM !== null
                  ? `· ${destination.elevationM.toLocaleString('id-ID')} mdpl`
                  : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pengelola rute"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#343C39] hover:bg-[#172C28]/8 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="overflow-y-auto px-6 py-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#172C28]">
                  Daftar Rute ({routes.length})
                </h3>
                <p className="text-xs text-[#343C39]">
                  Tingkat kesulitan pendakian kini dikelola per rute. Rute yang sudah
                  dipakai oleh trip tidak dapat dihapus permanen.
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateForm}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#172C28] px-3.5 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Rute</span>
              </button>
            </div>

            {formOpen && (
              <form
                onSubmit={handleSaveRoute}
                className="rounded-xl border border-[#172C28]/20 bg-[#FAF9F5] p-4 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[#172C28]/10 pb-2">
                  <p className="font-display text-sm font-bold text-[#172C28]">
                    {editingRoute ? 'Edit Rute Pendakian' : 'Rute Baru'}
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
                  <p
                    role="alert"
                    className="rounded-lg border border-red-800/20 bg-red-50 px-3 py-2 text-xs text-red-900"
                  >
                    {formError}
                  </p>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-[#343C39]">
                      Nama Rute
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Contoh: Jalur Sembalun – Plawangan – Torean"
                      className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-2.5 text-xs text-[#172C28]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#343C39]">
                      Pintu Jalur (Trailhead)
                    </label>
                    <input
                      type="text"
                      value={trailhead}
                      onChange={(e) => setTrailhead(e.target.value)}
                      placeholder="Contoh: Basecamp Sembalun"
                      className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-2.5 text-xs text-[#172C28]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#343C39]">
                      Titik Puncak / Tujuan (Summit)
                    </label>
                    <input
                      type="text"
                      value={summit}
                      onChange={(e) => setSummit(e.target.value)}
                      placeholder="Contoh: Puncak Rinjani 3.726 mdpl"
                      className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-2.5 text-xs text-[#172C28]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#343C39]">
                      Tingkat Kesulitan
                    </label>
                    <select
                      value={difficulty}
                      onChange={(e) =>
                        setDifficulty(e.target.value as '' | RouteDifficulty)
                      }
                      className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-2.5 text-xs text-[#172C28]"
                    >
                      <option value="">Belum ditentukan</option>
                      {ROUTE_DIFFICULTY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#343C39]">
                      Status Rute
                    </label>
                    <select
                      value={isActive ? 'active' : 'inactive'}
                      onChange={(e) => setIsActive(e.target.value === 'active')}
                      className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-2.5 text-xs text-[#172C28]"
                    >
                      <option value="active">Aktif</option>
                      <option value="inactive">Nonaktif</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#343C39]">
                      Jarak Tempuh (km)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.1"
                      value={distanceKm}
                      onChange={(e) => setDistanceKm(e.target.value)}
                      placeholder="Misal: 14.5"
                      className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-2.5 text-xs tabular-nums text-[#172C28]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#343C39]">
                      Elevation Gain (m)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={elevationGainM}
                      onChange={(e) => setElevationGainM(e.target.value)}
                      placeholder="Misal: 1450"
                      className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-2.5 text-xs tabular-nums text-[#172C28]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#343C39]">
                      Estimasi Durasi (jam)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={estimatedDurationHours}
                      onChange={(e) => setEstimatedDurationHours(e.target.value)}
                      placeholder="Misal: 12"
                      className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-2.5 text-xs tabular-nums text-[#172C28]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#343C39]">
                      Path Storage GPX (Opsional)
                    </label>
                    <input
                      type="text"
                      value={gpxStoragePath}
                      onChange={(e) => setGpxStoragePath(e.target.value)}
                      placeholder="Contoh: routes/rinjani-sembalun.gpx"
                      className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-2.5 text-xs text-[#172C28]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-[#343C39]">
                      Deskripsi Rute (Opsional)
                    </label>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Ringkasan kontur jalur, titik camp, dan karakteristik medan."
                      className="w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] p-2.5 text-xs text-[#172C28]"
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
                    {isSaving ? 'Menyimpan...' : 'Simpan Rute'}
                  </button>
                </div>
              </form>
            )}

            {isLoading ? (
              <p className="text-xs text-[#343C39]">Memuat daftar rute...</p>
            ) : loadError ? (
              <div className="rounded-xl border border-red-800/20 bg-red-50 p-4 text-xs text-red-900">
                {loadError}
              </div>
            ) : routes.length === 0 ? (
              <div className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-6 text-center">
                <RouteIcon className="mx-auto h-5 w-5 text-[#343C39]" />
                <p className="mt-2 text-sm font-semibold text-[#172C28]">
                  Belum ada rute terdaftar
                </p>
                <p className="mt-1 text-xs text-[#343C39]">
                  Tambahkan rute pendakian pertama untuk destinasi ini agar tingkat
                  kesulitan dan jalur tampil di katalog.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {routes.map((route) => (
                  <div
                    key={route.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-4 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-display font-bold text-[#172C28]">
                          {route.name}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#C28F51]">
                          {formatRouteDifficulty(route.difficulty)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#343C39]">
                          {route.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <p className="text-xs tabular-nums text-[#343C39]">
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
                      {route.description && (
                        <p className="text-xs text-[#343C39]/90">{route.description}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditForm(route)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#172C28]/20 px-2.5 text-xs font-medium text-[#172C28] hover:bg-[#172C28]/5 cursor-pointer"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(route)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#172C28]/20 px-2.5 text-xs font-medium text-[#172C28] hover:bg-[#172C28]/5 cursor-pointer"
                      >
                        <Power className="h-3.5 w-3.5" />
                        <span>{route.isActive ? 'Nonaktifkan' : 'Aktifkan'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(route)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-800/25 px-2.5 text-xs font-medium text-red-900 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Hapus Rute Pendakian?"
        description={
          deleteTarget
            ? `Rute "${deleteTarget.name}" akan dihapus permanen. Sistem menolak penghapusan jika rute masih digunakan oleh trip.`
            : ''
        }
        confirmLabel="Hapus Rute"
        isSubmitting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
