import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { PublicLayout } from '../components/layout/PublicLayout';

export function NotFoundPage() {
  return (
    <PublicLayout>
      <section className="mx-auto flex min-h-[60vh] max-w-6xl items-center justify-center px-4 py-16 sm:px-6 lg:px-8">
        <div className="w-full max-w-lg rounded-xl border border-[#172C28]/15 bg-[#FAF9F5] p-8 text-center">
          <p className="font-display text-sm font-bold tabular-nums text-[#C28F51]">
            404 · Rute Tidak Ditemukan
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#172C28]">
            Halaman Tidak Tersedia
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#343C39]">
            Jalur atau halaman yang Anda tuju tidak ditemukan atau telah dipindahkan.
            Gunakan tautan di bawah untuk kembali menjelajahi jadwal pendakian.
          </p>

          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              to="/"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#172C28] px-5 text-sm font-semibold text-[#F5F3ED] transition-colors hover:bg-[#223E39] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </Link>
            <Link
              to="/trips"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-[#172C28]/20 px-5 text-sm font-semibold text-[#172C28] transition-colors hover:bg-[#172C28]/5 whitespace-nowrap shrink-0"
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>Explore Trips</span>
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
