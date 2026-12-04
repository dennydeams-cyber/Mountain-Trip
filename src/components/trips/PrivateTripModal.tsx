import { FormEvent, useEffect, useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { Destination } from '../../types';
import { buildWhatsAppUrl } from '../../utils/whatsapp';

interface PrivateTripModalProps {
  isOpen: boolean;
  onClose: () => void;
  destinations: Destination[];
  defaultDestination?: string;
}

export function PrivateTripModal({
  isOpen,
  onClose,
  destinations,
  defaultDestination,
}: PrivateTripModalProps) {
  const [name, setName] = useState('');
  const [destination, setDestination] = useState(
    defaultDestination ?? destinations[0]?.name ?? ''
  );
  const [participants, setParticipants] = useState('4');
  const [preferredDate, setPreferredDate] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (defaultDestination) {
      setDestination(defaultDestination);
      return;
    }
    if (destinations.length === 0) {
      setDestination('');
      return;
    }
    setDestination((current) =>
      destinations.some((d) => d.name === current)
        ? current
        : destinations[0].name
    );
  }, [isOpen, defaultDestination, destinations]);

  if (!isOpen) return null;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setErrorMessage('Mohon isi nama koordinator rombongan terlebih dahulu.');
      return;
    }

    setErrorMessage('');
    const summaryMessage = [
      'Halo Tim MOUNTAIN TRIP, saya ingin konsultasi Private Trip (Pratinjau):',
      `- Nama: ${name.trim()}`,
      `- Tujuan: ${destination || 'Belum ditentukan'}`,
      `- Perkiraan Peserta: ${participants} orang`,
      `- Rencana Tanggal: ${preferredDate || 'Fleksibel'}`,
      notes.trim() ? `- Catatan: ${notes.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    window.location.assign(buildWhatsAppUrl(summaryMessage));
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#172C28]/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="private-trip-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-[#172C28]/15 bg-[#F5F3ED] p-6 text-[#172C28] shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#172C28]/10 pb-4">
          <div>
            <h3
              id="private-trip-modal-title"
              className="font-display text-xl font-bold tracking-tight text-[#172C28]"
            >
              Konsultasi Private Trip
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#343C39]">
              Rancang itinerary khusus bersama tim pemandu kami. Pesan akan diteruskan ke
              konsultasi WhatsApp resmi (tanpa transaksi di tahap ini).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog konsultasi"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#343C39] transition-colors hover:bg-[#172C28]/8 hover:text-[#172C28] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {errorMessage && (
            <p className="rounded-lg border border-red-800/20 bg-red-50 px-3 py-2 text-xs text-red-900">
              {errorMessage}
            </p>
          )}

          <div>
            <label
              htmlFor="private-name"
              className="mb-1.5 block text-xs font-medium text-[#343C39]"
            >
              Nama Lengkap / Koordinator
            </label>
            <input
              id="private-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Raka Pratama"
              className="h-11 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="private-destination"
                className="mb-1.5 block text-xs font-medium text-[#343C39]"
              >
                Gunung Tujuan
              </label>
              <select
                id="private-destination"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="h-11 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none"
              >
                {destinations.length === 0 ? (
                  <option value="">Belum ada destinasi aktif (tulis di catatan)</option>
                ) : (
                  destinations.map((dest) => (
                    <option key={dest.id} value={dest.name}>
                      {dest.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="private-participants"
                className="mb-1.5 block text-xs font-medium text-[#343C39]"
              >
                Jumlah Pendaki
              </label>
              <input
                id="private-participants"
                type="number"
                min={2}
                max={24}
                value={participants}
                onChange={(e) => setParticipants(e.target.value)}
                className="h-11 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm tabular-nums text-[#172C28] focus:border-[#172C28] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="private-date"
              className="mb-1.5 block text-xs font-medium text-[#343C39]"
            >
              Perkiraan Tanggal Keberangkatan
            </label>
            <input
              id="private-date"
              type="date"
              value={preferredDate}
              onChange={(e) => setPreferredDate(e.target.value)}
              className="h-11 w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] px-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="private-notes"
              className="mb-1.5 block text-xs font-medium text-[#343C39]"
            >
              Catatan Khusus (Opsional)
            </label>
            <textarea
              id="private-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Misal: butuh porter tambahan, penjemputan stasiun, atau pengalaman pemula."
              className="w-full rounded-lg border border-[#172C28]/15 bg-[#FAF9F5] p-3 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none"
            />
          </div>

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="h-11 rounded-lg border border-[#172C28]/20 px-5 text-sm font-medium text-[#172C28] transition-colors hover:bg-[#172C28]/5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#172C28] px-5 text-sm font-semibold text-[#F5F3ED] transition-colors hover:bg-[#223E39] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MessageCircle className="h-4 w-4 text-[#D9A86C]" aria-hidden="true" />
              <span>Kirim via WhatsApp</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
