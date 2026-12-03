import { Link } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import {
  buildWhatsAppUrl,
  WHATSAPP_DISPLAY_NUMBER,
} from '../../utils/whatsapp';

export function Footer() {
  const whatsappHref = buildWhatsAppUrl(
    'Halo tim MOUNTAIN TRIP, saya ingin menanyakan informasi jadwal pendakian.'
  );

  return (
    <footer className="border-t border-[#172C28]/15 bg-[#172C28] text-[#F5F3ED]">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-4">
            <Link
              to="/"
              className="font-display text-xl font-extrabold tracking-tight text-[#F5F3ED]"
            >
              MOUNTAIN TRIP
            </Link>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#F5F3ED]/75">
              Platform kurasi pendakian gunung dan ekspedisi dataran tinggi Nusantara bersama
              pemandu bersertifikat.
            </p>
            <a
              href={whatsappHref}
              className="mt-5 inline-flex min-h-[44px] items-center gap-2.5 rounded-lg border border-[#D9A86C]/40 bg-[#223E39] px-4 py-2.5 text-sm font-medium text-[#F5F3ED] transition-colors hover:border-[#D9A86C] hover:bg-[#223E39]/80"
            >
              <MessageCircle className="h-4 w-4 text-[#D9A86C]" aria-hidden="true" />
              <span>WhatsApp: {WHATSAPP_DISPLAY_NUMBER}</span>
            </a>
          </div>

          <div className="md:col-span-3">
            <h3 className="font-display text-sm font-semibold text-[#D9A86C]">
              Eksplorasi
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#F5F3ED]/80">
              <li>
                <Link to="/trips" className="transition-colors hover:text-[#F5F3ED]">
                  Explore Trips
                </Link>
              </li>
              <li>
                <Link
                  to="/destinations"
                  className="transition-colors hover:text-[#F5F3ED]"
                >
                  Destinasi Gunung
                </Link>
              </li>
              <li>
                <Link
                  to="/guides/bagas-prakoso"
                  className="transition-colors hover:text-[#F5F3ED]"
                >
                  Profil Pemandu
                </Link>
              </li>
              <li>
                <Link
                  to="/trips?type=Private+Trip"
                  className="transition-colors hover:text-[#F5F3ED]"
                >
                  Private Trip
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="font-display text-sm font-semibold text-[#D9A86C]">Akun</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#F5F3ED]/80">
              <li>
                <Link to="/login" className="transition-colors hover:text-[#F5F3ED]">
                  Masuk
                </Link>
              </li>
              <li>
                <Link to="/register" className="transition-colors hover:text-[#F5F3ED]">
                  Daftar Akun
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="font-display text-sm font-semibold text-[#D9A86C]">
              Kategori Perjalanan
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#F5F3ED]/80">
              <li>
                <Link
                  to="/trips?type=Open+Trip"
                  className="transition-colors hover:text-[#F5F3ED]"
                >
                  Open Trip Reguler
                </Link>
              </li>
              <li>
                <Link
                  to="/trips?type=Private+Trip"
                  className="transition-colors hover:text-[#F5F3ED]"
                >
                  Private Trip Rombongan
                </Link>
              </li>
              <li>
                <Link
                  to="/trips?type=Expedition"
                  className="transition-colors hover:text-[#F5F3ED]"
                >
                  Ekspedisi Lintas Jalur
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-[#F5F3ED]/12 pt-6 text-xs text-[#F5F3ED]/65 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} MOUNTAIN TRIP. Fondasi Frontend Tahap 1.</p>
          <p>
            Menggunakan data pratinjau visual sementara — belum terhubung ke database &amp;
            pembayaran produksi.
          </p>
        </div>
      </div>
    </footer>
  );
}
