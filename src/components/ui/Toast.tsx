import { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onClose: () => void;
}

export function Toast({ toast, onClose }: ToastProps) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onClose, 4200);
    return () => window.clearTimeout(timer);
  }, [toast, onClose]);

  if (!toast) return null;

  const icon =
    toast.type === 'success' ? (
      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#D9A86C]" aria-hidden="true" />
    ) : toast.type === 'error' ? (
      <AlertCircle className="h-4 w-4 shrink-0 text-red-200" aria-hidden="true" />
    ) : (
      <Info className="h-4 w-4 shrink-0 text-[#D9A86C]" aria-hidden="true" />
    );

  const toneClass =
    toast.type === 'error'
      ? 'bg-red-950 text-red-50 border-red-800'
      : 'bg-[#172C28] text-[#F5F3ED] border-[#D9A86C]/40';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-50 flex max-w-sm items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg ${toneClass}`}
    >
      <div className="mt-0.5">{icon}</div>
      <p className="flex-1 text-xs leading-relaxed sm:text-sm">{toast.message}</p>
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup notifikasi"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded opacity-75 hover:opacity-100 cursor-pointer"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
