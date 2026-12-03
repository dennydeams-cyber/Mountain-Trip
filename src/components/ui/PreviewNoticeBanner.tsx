import { Info } from 'lucide-react';

const DEFAULT_PREVIEW_NOTICE =
  'Data sementara untuk pratinjau visual — integrasi database Supabase & sistem booking akan dihubungkan pada tahap berikutnya.';

interface PreviewNoticeBannerProps {
  message?: string;
  compact?: boolean;
}

export function PreviewNoticeBanner({
  message = DEFAULT_PREVIEW_NOTICE,
  compact = false,
}: PreviewNoticeBannerProps) {
  return (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] text-[#343C39] ${
        compact ? 'px-3.5 py-2.5 text-xs' : 'px-4 py-3 text-sm'
      }`}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#172C28]" aria-hidden="true" />
      <p className="leading-relaxed">
        <span className="font-semibold text-[#172C28]">Mode Pratinjau Frontend: </span>
        {message}
      </p>
    </div>
  );
}
