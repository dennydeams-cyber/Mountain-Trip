import { useState } from 'react';
import {
  Edit2,
  Eye,
  Plus,
  Power,
  RotateCcw,
  Route as RouteIcon,
  Trash2,
} from 'lucide-react';
import {
  DestinationInput,
  destinationService,
} from '../../services/destinationService';
import { summarizeRouteDifficulties } from '../../services/routeService';
import { Destination } from '../../types';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { EmptyState } from '../ui/EmptyState';
import { SafeImage } from '../ui/SafeImage';
import { DestinationDetailModal } from './DestinationDetailModal';
import { DestinationFormModal } from './DestinationFormModal';
import { RouteManagerModal } from './RouteManagerModal';

interface DestinationManagementSectionProps {
  destinations: Destination[];
  destinationsError?: string | null;
  onRefresh: () => Promise<void>;
  onNotify: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export function DestinationManagementSection({
  destinations,
  destinationsError,
  onRefresh,
  onNotify,
}: DestinationManagementSectionProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingDest, setEditingDest] = useState<Destination | null>(null);
  const [detailDest, setDetailDest] = useState<Destination | null>(null);
  const [routeManagerDest, setRouteManagerDest] = useState<Destination | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Destination | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleSaveDestination(
    input: DestinationInput,
    editingId?: string
  ) {
    if (editingId) {
      await destinationService.updateDestination(editingId, input);
      onNotify('Data destinasi berhasil diperbarui.', 'success');
    } else {
      await destinationService.createDestination(input);
      onNotify('Destinasi gunung baru berhasil ditambahkan.', 'success');
    }
    await onRefresh();
  }

  async function handleToggleActive(dest: Destination) {
    try {
      await destinationService.toggleDestinationStatus(dest.id, !dest.isActive);
      await onRefresh();
      onNotify(
        dest.isActive
          ? `Destinasi "${dest.name}" dinonaktifkan dari katalog publik.`
          : `Destinasi "${dest.name}" diaktifkan kembali.`,
        'info'
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal mengubah status destinasi.',
        'error'
      );
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await destinationService.deleteDestination(deleteTarget.id);
      setDeleteTarget(null);
      await onRefresh();
      onNotify('Destinasi berhasil dihapus.', 'success');
    } catch (err) {
      setDeleteTarget(null);
      onNotify(
        err instanceof Error ? err.message : 'Gagal menghapus destinasi.',
        'error'
      );
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#172C28]">
            Manajemen Destinasi &amp; Rute
          </h1>
          <p className="mt-1 text-sm text-[#343C39]">
            Kelola master data gunung, rute pendakian, sumber air, dan status aktif
            pada katalog publik Supabase.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingDest(null);
            setFormOpen(true);
          }}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#172C28] px-4 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Destinasi</span>
        </button>
      </div>

      {destinationsError ? (
        <EmptyState
          variant="error"
          title="Gagal memuat daftar destinasi"
          description={destinationsError}
          action={
            <button
              type="button"
              onClick={() => void onRefresh()}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#172C28] px-4 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Coba Lagi</span>
            </button>
          }
        />
      ) : destinations.length === 0 ? (
        <EmptyState
          title="Belum ada destinasi terdaftar"
          description="Tambahkan destinasi gunung pertama untuk mulai mengelola rute dan paket pendakian."
        />
      ) : (
        <>
          {destinations.some((d) => d.activeTripsCountStatus !== 'ok') && (
            <div
              role="status"
              className="rounded-xl border border-amber-800/25 bg-amber-50 px-4 py-3 text-xs text-amber-950"
            >
              {destinations.find((d) => d.activeTripsCountStatus !== 'ok')
                ?.activeTripsCountError ??
                'Sebagian jumlah trip aktif tidak dapat dimuat dari server.'}
            </div>
          )}

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] lg:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#172C28]/10 text-xs text-[#343C39]">
                  <th className="px-4 py-3.5 font-medium">Foto &amp; Gunung</th>
                  <th className="px-4 py-3.5 font-medium">Lokasi</th>
                  <th className="px-4 py-3.5 font-medium">Ketinggian</th>
                  <th className="px-4 py-3.5 font-medium">Rute &amp; Kesulitan</th>
                  <th className="px-4 py-3.5 font-medium">Trip Aktif</th>
                  <th className="px-4 py-3.5 font-medium">Status</th>
                  <th className="px-4 py-3.5 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#172C28]/10">
                {destinations.map((dest) => {
                  const routesCount = (dest.routes ?? []).length;
                  const locationText =
                    [dest.province, dest.region].filter(Boolean).join(' · ') || '-';
                  return (
                    <tr key={dest.id} className="hover:bg-[#F5F3ED]/60">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="h-11 w-16 shrink-0 overflow-hidden rounded-md bg-[#172C28]">
                            <SafeImage
                              key={dest.imageUrl ?? dest.id}
                              src={dest.imageUrl ?? undefined}
                              alt={dest.name}
                              fallbackTitle={dest.name}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div>
                            <p className="font-medium text-[#172C28]">{dest.name}</p>
                            <p className="text-[11px] text-[#343C39]">/{dest.slug}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#343C39]">
                        {locationText}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold tabular-nums text-[#172C28]">
                        {dest.elevationM !== null
                          ? `${dest.elevationM.toLocaleString('id-ID')} mdpl`
                          : '-'}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#343C39]">
                        <p className="font-medium text-[#172C28]">
                          {routesCount} rute
                        </p>
                        <p className="text-[11px] text-[#343C39]">
                          {summarizeRouteDifficulties(dest.routes, {
                            activeOnly: false,
                          })}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs tabular-nums text-[#172C28]">
                        {dest.activeTripsCountStatus === 'ok' &&
                        dest.activeTripsCount !== null ? (
                          dest.activeTripsCount
                        ) : (
                          <span
                            title={dest.activeTripsCountError ?? undefined}
                            className="font-medium text-amber-900"
                          >
                            {dest.activeTripsCountStatus === 'rls_denied'
                              ? 'Akses RLS ditolak'
                              : dest.activeTripsCountStatus === 'network_error'
                                ? 'Koneksi gagal'
                                : 'Gagal muat'}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-[#172C28]">
                        {dest.isActive ? 'Aktif' : 'Nonaktif'}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setRouteManagerDest(dest)}
                            title="Kelola Rute Destinasi"
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-[#172C28]/25 bg-[#F5F3ED] px-2.5 text-xs font-semibold text-[#172C28] hover:bg-[#172C28]/10 cursor-pointer"
                          >
                            <RouteIcon className="h-3.5 w-3.5" />
                            <span>Rute</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDetailDest(dest)}
                            title="Lihat Detail"
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-[#172C28]/20 px-2.5 text-xs font-medium text-[#172C28] hover:bg-[#172C28]/5 cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Detail</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingDest(dest);
                              setFormOpen(true);
                            }}
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-[#172C28]/20 px-2.5 text-xs font-medium text-[#172C28] hover:bg-[#172C28]/5 cursor-pointer"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(dest)}
                            title={
                              dest.isActive
                                ? 'Nonaktifkan Destinasi'
                                : 'Aktifkan Destinasi'
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-[#172C28]/20 px-2.5 text-xs font-medium text-[#172C28] hover:bg-[#172C28]/5 cursor-pointer"
                          >
                            <Power className="h-3.5 w-3.5" />
                            <span>{dest.isActive ? 'Nonaktifkan' : 'Aktifkan'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(dest)}
                            title="Hapus Destinasi"
                            className="inline-flex h-8 items-center rounded-md border border-red-800/25 px-2.5 text-xs font-medium text-red-900 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-4 lg:hidden">
            {destinations.map((dest) => {
              const routesCount = (dest.routes ?? []).length;
              const locationText =
                [dest.province, dest.region].filter(Boolean).join(' · ') || '-';
              return (
                <div
                  key={dest.id}
                  className="overflow-hidden rounded-xl border border-[#172C28]/12 bg-[#FAF9F5]"
                >
                  <div className="flex items-center gap-3 p-4">
                    <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-[#172C28]">
                      <SafeImage
                        key={dest.imageUrl ?? dest.id}
                        src={dest.imageUrl ?? undefined}
                        alt={dest.name}
                        fallbackTitle={dest.name}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="truncate font-display text-base font-bold text-[#172C28]">
                          {dest.name}
                        </h3>
                        <span className="text-xs font-semibold text-[#172C28]">
                          {dest.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#343C39]">
                        {locationText} ·{' '}
                        <span className="tabular-nums">
                          {dest.elevationM !== null
                            ? `${dest.elevationM.toLocaleString('id-ID')} mdpl`
                            : '-'}
                        </span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#343C39]">
                        {routesCount} rute ·{' '}
                        {summarizeRouteDifficulties(dest.routes, {
                          activeOnly: false,
                        })}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-[#172C28]/10 px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setRouteManagerDest(dest)}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#172C28]/25 bg-[#F5F3ED] px-3 text-xs font-semibold text-[#172C28] cursor-pointer"
                    >
                      <RouteIcon className="h-3.5 w-3.5" />
                      <span>Rute ({routesCount})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDetailDest(dest)}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#172C28]/20 px-3 text-xs font-semibold text-[#172C28] cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Detail</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingDest(dest);
                        setFormOpen(true);
                      }}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#172C28]/20 px-3 text-xs font-semibold text-[#172C28] cursor-pointer"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(dest)}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#172C28]/20 px-3 text-xs font-semibold text-[#172C28] cursor-pointer"
                    >
                      <Power className="h-3.5 w-3.5" />
                      <span>{dest.isActive ? 'Nonaktifkan' : 'Aktifkan'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(dest)}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-red-800/25 px-3 text-xs font-semibold text-red-900 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <DestinationFormModal
        isOpen={formOpen}
        editingDestination={editingDest}
        onClose={() => setFormOpen(false)}
        onSave={handleSaveDestination}
      />

      <DestinationDetailModal
        destination={detailDest}
        onClose={() => setDetailDest(null)}
      />

      <RouteManagerModal
        isOpen={Boolean(routeManagerDest)}
        destination={routeManagerDest}
        onClose={() => setRouteManagerDest(null)}
        onChanged={(msg, type) => {
          onNotify(msg, type);
          void onRefresh();
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Hapus Destinasi?"
        description={
          deleteTarget
            ? `Destinasi "${deleteTarget.name}" akan dihapus permanen. Sistem akan menolak penghapusan jika destinasi masih memiliki rute pendakian terkait.`
            : ''
        }
        confirmLabel="Hapus Destinasi"
        isSubmitting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
