import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { getRoleDisplayLabel } from '../../services/authService';
import {
  userManagementService,
  UserManagementServiceError,
} from '../../services/userManagementService';
import type { OwnerUserRecord, UserRole } from '../../types';
import { formatJoinedDateID } from '../../utils/formatters';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { EmptyState } from '../ui/EmptyState';
import { Toast, ToastMessage } from '../ui/Toast';

interface UserManagementSectionProps {
  onNotify?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

type PendingUserAction =
  | {
      type: 'role';
      user: OwnerUserRecord;
      newRole: UserRole;
    }
  | {
      type: 'status';
      user: OwnerUserRecord;
      nextIsActive: boolean;
    };

const ASSIGNABLE_ROLES: UserRole[] = ['customer', 'guide', 'admin', 'owner'];

export function UserManagementSection({ onNotify }: UserManagementSectionProps) {
  const { profile, user } = useAuth();
  const [users, setUsers] = useState<OwnerUserRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');

  const [pendingAction, setPendingAction] = useState<PendingUserAction | null>(
    null
  );
  const [isMutating, setIsMutating] = useState<boolean>(false);
  const [localToast, setLocalToast] = useState<ToastMessage | null>(null);

  const isOwner = profile?.role === 'owner' && profile.is_active;
  const currentUserId = profile?.id ?? user?.id ?? null;

  const notify = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'success') => {
      if (onNotify) {
        onNotify(message, type);
        return;
      }
      setLocalToast({
        id: String(Date.now()),
        type,
        message,
      });
    },
    [onNotify]
  );

  const loadUsers = useCallback(
    async (options: { silent?: boolean } = {}) => {
      if (!isOwner) {
        setUsers([]);
        setIsLoading(false);
        setIsRefreshing(false);
        setErrorMessage(
          'Halaman ini hanya dapat diakses oleh akun dengan peran Owner.'
        );
        return;
      }

      if (options.silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setErrorMessage(null);

      try {
        const data = await userManagementService.listUsers();
        setUsers(data);
      } catch (err) {
        const msg =
          err instanceof UserManagementServiceError || err instanceof Error
            ? err.message
            : 'Terjadi kesalahan saat memuat daftar pengguna.';
        if (options.silent) {
          notify(msg, 'error');
        } else {
          setErrorMessage(msg);
        }
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [isOwner, notify]
  );

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  function isSelfAccount(entry: OwnerUserRecord): boolean {
    return Boolean(currentUserId && entry.id === currentUserId);
  }

  function handleRequestRoleChange(entry: OwnerUserRecord, newRole: UserRole) {
    if (!isOwner) {
      notify(
        'Akses ditolak. Hanya akun dengan peran Owner yang dapat mengubah role pengguna.',
        'error'
      );
      return;
    }

    if (isSelfAccount(entry)) {
      notify(
        'Anda tidak dapat mengubah role akun milik Anda sendiri.',
        'error'
      );
      return;
    }

    if (newRole === entry.role) {
      return;
    }

    setPendingAction({
      type: 'role',
      user: entry,
      newRole,
    });
  }

  function handleRequestStatusChange(entry: OwnerUserRecord) {
    if (!isOwner) {
      notify(
        'Akses ditolak. Hanya akun dengan peran Owner yang dapat mengubah status pengguna.',
        'error'
      );
      return;
    }

    if (isSelfAccount(entry)) {
      notify(
        'Anda tidak dapat menonaktifkan akun milik Anda sendiri.',
        'error'
      );
      return;
    }

    setPendingAction({
      type: 'status',
      user: entry,
      nextIsActive: !entry.isActive,
    });
  }

  async function handleConfirmAction() {
    if (!pendingAction) return;

    if (!isOwner) {
      setPendingAction(null);
      notify(
        'Akses ditolak. Hanya akun dengan peran Owner yang dapat mengelola pengguna.',
        'error'
      );
      return;
    }

    if (isSelfAccount(pendingAction.user)) {
      setPendingAction(null);
      notify(
        'Anda tidak dapat mengubah role atau menonaktifkan akun milik Anda sendiri.',
        'error'
      );
      return;
    }

    setIsMutating(true);
    try {
      if (pendingAction.type === 'role') {
        await userManagementService.updateUserRole(
          pendingAction.user.id,
          pendingAction.newRole
        );
        await loadUsers({ silent: true });
        notify(
          `Role "${pendingAction.user.fullName}" berhasil diubah menjadi ${getRoleDisplayLabel(pendingAction.newRole)}.`,
          'success'
        );
      } else {
        await userManagementService.updateUserStatus(
          pendingAction.user.id,
          pendingAction.nextIsActive
        );
        await loadUsers({ silent: true });
        notify(
          `Akun "${pendingAction.user.fullName}" berhasil ${
            pendingAction.nextIsActive ? 'diaktifkan' : 'dinonaktifkan'
          }.`,
          'success'
        );
      }
      setPendingAction(null);
    } catch (err) {
      setPendingAction(null);
      notify(
        err instanceof UserManagementServiceError || err instanceof Error
          ? err.message
          : 'Gagal memperbarui data pengguna.',
        'error'
      );
    } finally {
      setIsMutating(false);
    }
  }

  const filteredUsers = users.filter((u) => {
    if (roleFilter !== 'all' && u.role !== roleFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone ?? '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const confirmDialogConfig = pendingAction
    ? pendingAction.type === 'role'
      ? {
          title: 'Konfirmasi Ubah Role',
          description: `Role akun "${pendingAction.user.fullName}" (${pendingAction.user.email}) akan diubah dari ${getRoleDisplayLabel(pendingAction.user.role)} menjadi ${getRoleDisplayLabel(pendingAction.newRole)}. Lanjutkan perubahan ini?`,
          confirmLabel: 'Ya, Ubah Role',
          destructive: false,
        }
      : pendingAction.nextIsActive
        ? {
            title: 'Aktifkan Akun Pengguna?',
            description: `Akun "${pendingAction.user.fullName}" (${pendingAction.user.email}) akan diaktifkan kembali sehingga dapat masuk dan menggunakan MOUNTAIN TRIP.`,
            confirmLabel: 'Aktifkan Akun',
            destructive: false,
          }
        : {
            title: 'Nonaktifkan Akun Pengguna?',
            description: `Akun "${pendingAction.user.fullName}" (${pendingAction.user.email}) akan dinonaktifkan dan tidak dapat mengakses dashboard hingga diaktifkan kembali.`,
            confirmLabel: 'Nonaktifkan Akun',
            destructive: true,
          }
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#172C28]">
            Manajemen Pengguna
          </h1>
          <p className="mt-1 text-sm text-[#343C39]">
            Kelola role dan status aktif akun terdaftar pada platform MOUNTAIN
            TRIP khusus untuk peran Owner.
          </p>
        </div>

        <button
          type="button"
          disabled={isLoading || isRefreshing || isMutating}
          onClick={() => void loadUsers()}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#172C28]/20 bg-[#FAF9F5] px-4 text-xs font-semibold text-[#172C28] transition-colors hover:bg-[#172C28]/5 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isLoading || isRefreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>
            {isLoading || isRefreshing ? 'Memuat...' : 'Muat Ulang'}
          </span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#172C28]/12 bg-[#FAF9F5] p-1">
          {(['all', 'customer', 'guide', 'admin', 'owner'] as const).map(
            (roleOption) => (
              <button
                key={roleOption}
                type="button"
                onClick={() => setRoleFilter(roleOption)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  roleFilter === roleOption
                    ? 'bg-[#172C28] text-[#F5F3ED]'
                    : 'text-[#343C39] hover:text-[#172C28]'
                }`}
              >
                {roleOption === 'all'
                  ? 'Semua'
                  : getRoleDisplayLabel(roleOption)}
              </button>
            )
          )}
        </div>

        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Cari nama, email, atau nomor HP..."
          aria-label="Cari pengguna"
          className="h-9 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-xs text-[#172C28] focus:border-[#172C28] focus:outline-none sm:w-64"
        />
      </div>

      {/* Loading State */}
      {isLoading ? (
        <div
          className="overflow-hidden rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-5 space-y-3"
          aria-busy="true"
          aria-label="Memuat daftar pengguna"
        >
          {[0, 1, 2, 3, 4].map((rowIdx) => (
            <div
              key={rowIdx}
              className="grid grid-cols-2 gap-4 border-b border-[#172C28]/8 pb-3 last:border-b-0 last:pb-0 sm:grid-cols-7"
            >
              <div className="h-4 rounded bg-[#172C28]/10" />
              <div className="h-4 rounded bg-[#172C28]/10" />
              <div className="hidden h-4 rounded bg-[#172C28]/8 sm:block" />
              <div className="hidden h-4 rounded bg-[#172C28]/8 sm:block" />
              <div className="hidden h-4 rounded bg-[#172C28]/8 sm:block" />
              <div className="hidden h-4 rounded bg-[#172C28]/8 sm:block" />
              <div className="hidden h-4 rounded bg-[#172C28]/8 sm:block" />
            </div>
          ))}
        </div>
      ) : errorMessage ? (
        /* Error State */
        <EmptyState
          variant="error"
          title="Gagal memuat daftar pengguna"
          description={errorMessage}
          action={
            <button
              type="button"
              onClick={() => void loadUsers()}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#172C28] px-4 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] cursor-pointer"
            >
              Coba Lagi
            </button>
          }
        />
      ) : users.length === 0 ? (
        /* Empty State (Server returned 0 rows) */
        <EmptyState
          title="Belum ada pengguna terdaftar"
          description="Data pengguna dari Supabase akan tampil di sini setelah ada akun yang terdaftar."
        />
      ) : filteredUsers.length === 0 ? (
        /* Empty State (Search/filter mismatch) */
        <EmptyState
          title="Tidak ada pengguna yang cocok"
          description="Sesuaikan filter role atau kata kunci pencarian untuk melihat daftar pengguna."
          action={
            <button
              type="button"
              onClick={() => {
                setRoleFilter('all');
                setSearchQuery('');
              }}
              className="inline-flex h-9 items-center rounded-lg border border-[#172C28]/20 px-4 text-xs font-semibold text-[#172C28] hover:bg-[#172C28]/5 cursor-pointer"
            >
              Reset Filter
            </button>
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] lg:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#172C28]/10 text-xs text-[#343C39]">
                  <th className="px-4 py-3.5 font-medium">Nama</th>
                  <th className="px-4 py-3.5 font-medium">Email</th>
                  <th className="px-4 py-3.5 font-medium">Nomor HP</th>
                  <th className="px-4 py-3.5 font-medium">Role</th>
                  <th className="px-4 py-3.5 font-medium">Status Aktif</th>
                  <th className="px-4 py-3.5 font-medium">Tanggal Bergabung</th>
                  <th className="px-4 py-3.5 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#172C28]/10">
                {filteredUsers.map((entry) => {
                  const isSelf = isSelfAccount(entry);
                  const controlsDisabled = isSelf || isMutating || isRefreshing;

                  return (
                    <tr key={entry.id} className="hover:bg-[#F5F3ED]/60">
                      <td className="px-4 py-3.5 font-medium text-[#172C28]">
                        <span>{entry.fullName}</span>
                        {isSelf && (
                          <span className="ml-1.5 text-xs font-normal text-[#343C39]">
                            · Akun Anda
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#343C39]">
                        {entry.email}
                      </td>
                      <td className="px-4 py-3.5 text-xs tabular-nums text-[#343C39]">
                        {entry.phone ?? '-'}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-[#172C28]">
                        {getRoleDisplayLabel(entry.role)}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium">
                        <span
                          className={
                            entry.isActive ? 'text-[#172C28]' : 'text-red-900'
                          }
                        >
                          {entry.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs tabular-nums text-[#343C39]">
                        {formatJoinedDateID(entry.createdAt)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <select
                            aria-label={`Ubah role ${entry.fullName}`}
                            title={
                              isSelf
                                ? 'Tidak dapat mengubah role akun milik Anda sendiri'
                                : 'Ubah Role'
                            }
                            value={entry.role}
                            disabled={controlsDisabled}
                            onChange={(e) =>
                              handleRequestRoleChange(
                                entry,
                                e.target.value as UserRole
                              )
                            }
                            className="h-8 rounded-md border border-[#172C28]/20 bg-[#F5F3ED] px-2 text-xs font-medium text-[#172C28] focus:border-[#172C28] focus:outline-none disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                          >
                            {ASSIGNABLE_ROLES.map((roleOption) => (
                              <option key={roleOption} value={roleOption}>
                                {getRoleDisplayLabel(roleOption)}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            disabled={controlsDisabled}
                            title={
                              isSelf
                                ? 'Tidak dapat menonaktifkan akun milik Anda sendiri'
                                : entry.isActive
                                  ? 'Nonaktifkan akun'
                                  : 'Aktifkan akun'
                            }
                            onClick={() => handleRequestStatusChange(entry)}
                            className={`inline-flex h-8 items-center justify-center rounded-md border px-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer ${
                              entry.isActive
                                ? 'border-red-800/25 text-red-900 hover:bg-red-50'
                                : 'border-[#172C28]/25 text-[#172C28] hover:bg-[#172C28]/5'
                            }`}
                          >
                            {entry.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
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
            {filteredUsers.map((entry) => {
              const isSelf = isSelfAccount(entry);
              const controlsDisabled = isSelf || isMutating || isRefreshing;

              return (
                <div
                  key={entry.id}
                  className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-display text-base font-bold text-[#172C28]">
                        {entry.fullName}
                        {isSelf && (
                          <span className="ml-1.5 font-sans text-xs font-normal text-[#343C39]">
                            · Akun Anda
                          </span>
                        )}
                      </p>
                      <p className="truncate text-xs text-[#343C39]">
                        {entry.email}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        entry.isActive ? 'text-[#172C28]' : 'text-red-900'
                      }`}
                    >
                      {entry.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>

                  <dl className="grid grid-cols-2 gap-2 border-t border-[#172C28]/10 pt-2.5 text-xs">
                    <div>
                      <dt className="text-[#343C39]">Nomor HP</dt>
                      <dd className="font-medium tabular-nums text-[#172C28]">
                        {entry.phone ?? '-'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#343C39]">Role</dt>
                      <dd className="font-semibold text-[#172C28]">
                        {getRoleDisplayLabel(entry.role)}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-[#343C39]">Tanggal Bergabung</dt>
                      <dd className="font-medium tabular-nums text-[#172C28]">
                        {formatJoinedDateID(entry.createdAt)}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex flex-col gap-2.5 border-t border-[#172C28]/10 pt-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor={`mobile-role-${entry.id}`}
                        className="text-xs text-[#343C39] whitespace-nowrap shrink-0"
                      >
                        Ubah Role
                      </label>
                      <select
                        id={`mobile-role-${entry.id}`}
                        value={entry.role}
                        disabled={controlsDisabled}
                        onChange={(e) =>
                          handleRequestRoleChange(
                            entry,
                            e.target.value as UserRole
                          )
                        }
                        className="h-10 flex-1 rounded-lg border border-[#172C28]/20 bg-[#F5F3ED] px-3 text-xs font-medium text-[#172C28] focus:border-[#172C28] focus:outline-none disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                      >
                        {ASSIGNABLE_ROLES.map((roleOption) => (
                          <option key={roleOption} value={roleOption}>
                            {getRoleDisplayLabel(roleOption)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      disabled={controlsDisabled}
                      onClick={() => handleRequestStatusChange(entry)}
                      className={`inline-flex h-10 items-center justify-center rounded-lg border px-4 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer ${
                        entry.isActive
                          ? 'border-red-800/25 text-red-900 hover:bg-red-50'
                          : 'border-[#172C28]/25 text-[#172C28] hover:bg-[#172C28]/5'
                      }`}
                    >
                      {entry.isActive ? 'Nonaktifkan Akun' : 'Aktifkan Akun'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <ConfirmDialog
        isOpen={Boolean(pendingAction && confirmDialogConfig)}
        title={confirmDialogConfig?.title ?? ''}
        description={confirmDialogConfig?.description ?? ''}
        confirmLabel={confirmDialogConfig?.confirmLabel ?? 'Ya, Lanjutkan'}
        destructive={confirmDialogConfig?.destructive ?? false}
        isSubmitting={isMutating}
        onConfirm={() => void handleConfirmAction()}
        onCancel={() => {
          if (!isMutating) {
            setPendingAction(null);
          }
        }}
      />

      {!onNotify && (
        <Toast toast={localToast} onClose={() => setLocalToast(null)} />
      )}
    </div>
  );
}
