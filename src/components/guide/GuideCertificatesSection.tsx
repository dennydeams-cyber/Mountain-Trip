import { ChangeEvent, FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { FileText, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { guideService, GuideServiceError } from '../../services/guideService';
import type { GuideCertificateRecord, GuideVerificationStatus } from '../../types';
import { formatDateID } from '../../utils/formatters';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { EmptyState } from '../ui/EmptyState';
import { DashboardTableSkeleton } from '../ui/LoadingSkeleton';

interface GuideCertificatesSectionProps {
  onNotify: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const MAX_CERTIFICATE_BYTES = 5 * 1024 * 1024;
const ALLOWED_DOC_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/pdf',
]);
const ALLOWED_DOC_EXTS = new Set(['jpg', 'jpeg', 'png', 'pdf']);

function getVerificationLabel(status: GuideVerificationStatus): string {
  switch (status) {
    case 'verified':
      return 'Terverifikasi';
    case 'rejected':
      return 'Ditolak';
    default:
      return 'Menunggu Verifikasi';
  }
}

function getVerificationToneClass(status: GuideVerificationStatus): string {
  switch (status) {
    case 'verified':
      return 'text-[#172C28]';
    case 'rejected':
      return 'text-red-900';
    default:
      return 'text-amber-800';
  }
}

export function GuideCertificatesSection({
  onNotify,
}: GuideCertificatesSectionProps) {
  const [certificates, setCertificates] = useState<GuideCertificateRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [certificateName, setCertificateName] = useState<string>('');
  const [certificateNumber, setCertificateNumber] = useState<string>('');
  const [issuingOrganization, setIssuingOrganization] = useState<string>('');
  const [issuedAt, setIssuedAt] = useState<string>('');
  const [expiresAt, setExpiresAt] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploadStage, setUploadStage] = useState<'idle' | 'submitting'>('idle');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<GuideCertificateRecord | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const loadCertificates = useCallback(
    async (options: { silent?: boolean } = {}) => {
      if (options.silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setLoadError(null);

      try {
        const list = await guideService.getMyCertificates();
        setCertificates(list);
      } catch (err) {
        const msg =
          err instanceof GuideServiceError || err instanceof Error
            ? err.message
            : 'Gagal memuat daftar sertifikat.';
        if (options.silent) {
          onNotify(msg, 'error');
        } else {
          setLoadError(msg);
        }
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [onNotify]
  );

  useEffect(() => {
    void loadCertificates();
  }, [loadCertificates]);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setFormError(null);
    const file = event.target.files?.[0] ?? null;

    if (!file) {
      setSelectedFile(null);
      return;
    }

    const ext = file.name.toLowerCase().split('.').pop() ?? '';
    const mime = file.type.toLowerCase();
    if (!ALLOWED_DOC_EXTS.has(ext) || (mime && !ALLOWED_DOC_MIME.has(mime))) {
      setSelectedFile(null);
      event.target.value = '';
      setFormError('Format dokumen sertifikat harus JPG, JPEG, PNG, atau PDF.');
      return;
    }

    if (file.size <= 0 || file.size > MAX_CERTIFICATE_BYTES) {
      setSelectedFile(null);
      event.target.value = '';
      setFormError('Ukuran dokumen sertifikat maksimal 5 MB.');
      return;
    }

    setSelectedFile(file);
  }

  async function handleSubmitCertificate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (!certificateName.trim()) {
      setFormError('Nama sertifikat wajib diisi.');
      return;
    }

    if (issuedAt && expiresAt && expiresAt < issuedAt) {
      setFormError('Tanggal kedaluwarsa tidak boleh lebih awal dari tanggal terbit.');
      return;
    }

    if (!selectedFile) {
      setFormError('Pilih file dokumen sertifikat terlebih dahulu.');
      return;
    }

    setUploadStage('submitting');
    try {
      await guideService.createCertificate({
        certificateName,
        certificateNumber,
        issuingOrganization,
        issuedAt,
        expiresAt,
        file: selectedFile,
      });

      setCertificateName('');
      setCertificateNumber('');
      setIssuingOrganization('');
      setIssuedAt('');
      setExpiresAt('');
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      await loadCertificates({ silent: true });
      onNotify('Sertifikat berhasil diunggah dan disimpan.', 'success');
    } catch (err) {
      const msg =
        err instanceof GuideServiceError || err instanceof Error
          ? err.message
          : 'Gagal menambahkan sertifikat.';
      setFormError(msg);
      onNotify(msg, 'error');
    } finally {
      setUploadStage('idle');
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);

    try {
      await guideService.deleteCertificate(
        deleteTarget.id,
        deleteTarget.storagePath
      );
      setDeleteTarget(null);
      await loadCertificates({ silent: true });
      onNotify('Sertifikat berhasil dihapus.', 'success');
    } catch (err) {
      setDeleteTarget(null);
      onNotify(
        err instanceof GuideServiceError || err instanceof Error
          ? err.message
          : 'Gagal menghapus sertifikat.',
        'error'
      );
    } finally {
      setIsDeleting(false);
    }
  }

  const isBusy = uploadStage !== 'idle' || isDeleting || isRefreshing;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#172C28]">
            Sertifikat &amp; Dokumen Pemandu
          </h1>
          <p className="mt-1 text-sm text-[#343C39]">
            Unggah sertifikat resmi (seperti APGI, WFR, atau lisensi keselamatan)
            untuk ditinjau Admin dan Owner.
          </p>
        </div>

        <button
          type="button"
          disabled={isLoading || isBusy}
          onClick={() => void loadCertificates({ silent: true })}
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

      {/* Form Tambah Sertifikat */}
      <form
        onSubmit={(e) => void handleSubmitCertificate(e)}
        noValidate
        className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-6 space-y-4"
      >
        <div>
          <h2 className="font-display text-base font-bold text-[#172C28]">
            Tambah Sertifikat Baru
          </h2>
          <p className="mt-0.5 text-xs text-[#343C39]">
            Dokumen disimpan aman pada bucket privat (JPG, JPEG, PNG, atau PDF;
            maksimal 5 MB).
          </p>
        </div>

        {formError && (
          <div
            role="alert"
            className="rounded-lg border border-red-800/20 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-900"
          >
            {formError}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label
              htmlFor="cert-name"
              className="mb-1 block text-xs font-medium text-[#343C39]"
            >
              Nama Sertifikat <span className="text-red-800">*</span>
            </label>
            <input
              id="cert-name"
              type="text"
              required
              disabled={isBusy}
              value={certificateName}
              onChange={(e) => setCertificateName(e.target.value)}
              placeholder="Misal: APGI Level II Mountain Guide"
              className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="cert-number"
              className="mb-1 block text-xs font-medium text-[#343C39]"
            >
              Nomor Sertifikat
            </label>
            <input
              id="cert-number"
              type="text"
              disabled={isBusy}
              value={certificateNumber}
              onChange={(e) => setCertificateNumber(e.target.value)}
              placeholder="Misal: APGI-2026-0412"
              className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="cert-org"
              className="mb-1 block text-xs font-medium text-[#343C39]"
            >
              Lembaga Penerbit
            </label>
            <input
              id="cert-org"
              type="text"
              disabled={isBusy}
              value={issuingOrganization}
              onChange={(e) => setIssuingOrganization(e.target.value)}
              placeholder="Misal: Asosiasi Pemandu Gunung Indonesia"
              className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="cert-issued"
              className="mb-1 block text-xs font-medium text-[#343C39]"
            >
              Tanggal Terbit
            </label>
            <input
              id="cert-issued"
              type="date"
              disabled={isBusy}
              value={issuedAt}
              onChange={(e) => setIssuedAt(e.target.value)}
              className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-3 text-sm tabular-nums text-[#172C28] focus:border-[#172C28] focus:outline-none disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="cert-expires"
              className="mb-1 block text-xs font-medium text-[#343C39]"
            >
              Tanggal Kedaluwarsa
            </label>
            <input
              id="cert-expires"
              type="date"
              disabled={isBusy}
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-3 text-sm tabular-nums text-[#172C28] focus:border-[#172C28] focus:outline-none disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="cert-file"
              className="mb-1 block text-xs font-medium text-[#343C39]"
            >
              File Dokumen <span className="text-red-800">*</span>
            </label>
            <input
              ref={fileInputRef}
              id="cert-file"
              type="file"
              accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
              disabled={isBusy}
              onChange={handleFileChange}
              className="block h-10 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-2 py-1.5 text-xs text-[#343C39] file:mr-2.5 file:rounded-md file:border file:border-[#172C28]/20 file:bg-[#FAF9F5] file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-[#172C28] disabled:opacity-60 cursor-pointer"
            />
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-[#172C28]/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs tabular-nums text-[#343C39]">
            {selectedFile
              ? `Dokumen siap diunggah: ${selectedFile.name} (${(selectedFile.size / 1024 / 1024).toFixed(2)} MB)`
              : 'Belum ada file dipilih.'}
          </p>

          <button
            type="submit"
            disabled={isBusy}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#172C28] px-5 text-xs font-semibold text-[#F5F3ED] transition-colors hover:bg-[#223E39] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {uploadStage === 'submitting'
                ? 'Mengunggah & Menyimpan...'
                : 'Unggah Sertifikat'}
            </span>
          </button>
        </div>
      </form>

      {/* Daftar Sertifikat */}
      {isLoading ? (
        <DashboardTableSkeleton />
      ) : loadError ? (
        <EmptyState
          variant="error"
          title="Gagal memuat daftar sertifikat"
          description={loadError}
          action={
            <button
              type="button"
              onClick={() => void loadCertificates()}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#172C28] px-4 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] cursor-pointer"
            >
              Coba Lagi
            </button>
          }
        />
      ) : certificates.length === 0 ? (
        <EmptyState
          title="Belum ada sertifikat diunggah"
          description="Tambahkan sertifikat atau lisensi pemandu resmi Anda melalui formulir di atas."
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] lg:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#172C28]/10 text-xs text-[#343C39]">
                  <th className="px-4 py-3.5 font-medium">Nama Sertifikat</th>
                  <th className="px-4 py-3.5 font-medium">Lembaga</th>
                  <th className="px-4 py-3.5 font-medium">Nomor</th>
                  <th className="px-4 py-3.5 font-medium">Tanggal</th>
                  <th className="px-4 py-3.5 font-medium">Dokumen</th>
                  <th className="px-4 py-3.5 font-medium">Status Verifikasi</th>
                  <th className="px-4 py-3.5 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#172C28]/10">
                {certificates.map((cert) => (
                  <tr key={cert.id} className="hover:bg-[#F5F3ED]/60">
                    <td className="px-4 py-3.5 font-medium text-[#172C28]">
                      {cert.certificateName}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#343C39]">
                      {cert.issuingOrganization ?? '-'}
                    </td>
                    <td className="px-4 py-3.5 text-xs tabular-nums text-[#343C39]">
                      {cert.certificateNumber ?? '-'}
                    </td>
                    <td className="px-4 py-3.5 text-xs tabular-nums text-[#343C39]">
                      <div>
                        <span>
                          Terbit: {cert.issuedAt ? formatDateID(cert.issuedAt) : '-'}
                        </span>
                        <span className="block text-[11px]">
                          Berlaku s/d:{' '}
                          {cert.expiresAt ? formatDateID(cert.expiresAt) : 'Tidak dibatasi'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#343C39]">
                      <span className="inline-flex items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-[#172C28]" aria-hidden="true" />
                        <span className="max-w-[180px] truncate" title={cert.fileName}>
                          {cert.fileName}
                        </span>
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold whitespace-nowrap">
                      <span className={getVerificationToneClass(cert.verificationStatus)}>
                        {getVerificationLabel(cert.verificationStatus)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setDeleteTarget(cert)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-red-800/25 px-2.5 text-xs font-medium text-red-900 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Hapus</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card Layout */}
          <div className="grid grid-cols-1 gap-4 lg:hidden">
            {certificates.map((cert) => (
              <div
                key={cert.id}
                className="rounded-xl border border-[#172C28]/12 bg-[#FAF9F5] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-display text-base font-bold text-[#172C28]">
                      {cert.certificateName}
                    </p>
                    <p className="mt-0.5 text-xs text-[#343C39]">
                      {cert.issuingOrganization ?? 'Lembaga tidak dicantumkan'}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold shrink-0 ${getVerificationToneClass(
                      cert.verificationStatus
                    )}`}
                  >
                    {getVerificationLabel(cert.verificationStatus)}
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-2 border-t border-[#172C28]/10 pt-2.5 text-xs">
                  <div>
                    <dt className="text-[#343C39]">Nomor</dt>
                    <dd className="font-medium tabular-nums text-[#172C28]">
                      {cert.certificateNumber ?? '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#343C39]">Tanggal Terbit</dt>
                    <dd className="font-medium tabular-nums text-[#172C28]">
                      {cert.issuedAt ? formatDateID(cert.issuedAt) : '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#343C39]">Kedaluwarsa</dt>
                    <dd className="font-medium tabular-nums text-[#172C28]">
                      {cert.expiresAt ? formatDateID(cert.expiresAt) : '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#343C39]">Dokumen</dt>
                    <dd className="truncate font-medium text-[#172C28]" title={cert.fileName}>
                      {cert.fileName}
                    </dd>
                  </div>
                </dl>

                <div className="border-t border-[#172C28]/10 pt-3">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setDeleteTarget(cert)}
                    className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-red-800/25 px-4 text-xs font-semibold text-red-900 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hapus Sertifikat</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Hapus Sertifikat?"
        description={
          deleteTarget
            ? `Sertifikat "${deleteTarget.certificateName}" beserta metadata dokumennya akan dihapus permanen.`
            : ''
        }
        confirmLabel="Ya, Hapus"
        destructive
        isSubmitting={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => {
          if (!isDeleting) {
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
