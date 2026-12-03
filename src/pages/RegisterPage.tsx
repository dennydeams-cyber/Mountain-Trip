import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { PublicLayout } from '../components/layout/PublicLayout';
import { useAuth } from '../hooks/useAuth';
import { AuthServiceError } from '../services/authService';

export function RegisterPage() {
  const navigate = useNavigate();
  const { signUp } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    setConfirmationEmail(null);

    if (fullName.trim().length < 2) {
      setFormError('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setFormError('Masukkan alamat email yang valid.');
      return;
    }
    if (phone.trim().length < 9) {
      setFormError('Masukkan nomor telepon / WhatsApp aktif.');
      return;
    }
    if (password.length < 8) {
      setFormError('Kata sandi minimal 8 karakter.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await signUp(email, password, fullName, phone);

      if (result.requiresEmailConfirmation) {
        setConfirmationEmail(email.trim().toLowerCase());
        setPassword('');
        return;
      }

      navigate('/dashboard/customer', { replace: true });
    } catch (err) {
      if (err instanceof AuthServiceError || err instanceof Error) {
        setFormError(err.message);
      } else {
        setFormError('Gagal membuat akun. Silakan coba lagi.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <PublicLayout>
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-md rounded-xl border border-[#172C28]/15 bg-[#FAF9F5] p-6 sm:p-8">
          <div>
            <p className="text-xs font-medium text-[#C28F51]">Registrasi Pendaki</p>
            <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#172C28]">
              Buat Akun MOUNTAIN TRIP
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#343C39]">
              Daftarkan akun pendaki untuk mempersiapkan jadwal ekspedisi, perlengkapan,
              dan pemesanan perjalanan Anda.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {formError && (
              <div
                role="alert"
                className="rounded-lg border border-red-800/20 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-900"
              >
                {formError}
              </div>
            )}

            {confirmationEmail && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-lg border border-[#172C28]/20 bg-[#F5F3ED] px-3.5 py-3 text-xs leading-relaxed text-[#172C28]"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#172C28]"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold">
                    Registrasi berhasil — Konfirmasi email diperlukan
                  </p>
                  <p className="mt-1 text-[#343C39]">
                    Kami telah mengirimkan tautan verifikasi ke{' '}
                    <span className="font-medium text-[#172C28]">
                      {confirmationEmail}
                    </span>
                    . Silakan buka kotak masuk email Anda dan klik tautan konfirmasi sebelum
                    masuk ke akun.
                  </p>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="reg-name"
                className="mb-1.5 block text-xs font-medium text-[#343C39]"
              >
                Nama Lengkap
              </label>
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                disabled={isSubmitting}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Sesuai kartu identitas"
                className="h-11 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-3.5 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="mb-1.5 block text-xs font-medium text-[#343C39]"
              >
                Email
              </label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                disabled={isSubmitting}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="h-11 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-3.5 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="reg-phone"
                className="mb-1.5 block text-xs font-medium text-[#343C39]"
              >
                Nomor Telepon / WhatsApp
              </label>
              <input
                id="reg-phone"
                type="tel"
                autoComplete="tel"
                disabled={isSubmitting}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="h-11 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-3.5 text-sm tabular-nums text-[#172C28] focus:border-[#172C28] focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="mb-1.5 block text-xs font-medium text-[#343C39]"
              >
                Kata Sandi
              </label>
              <input
                id="reg-password"
                type="password"
                autoComplete="new-password"
                disabled={isSubmitting}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="h-11 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] px-3.5 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none disabled:opacity-60"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#172C28] px-5 text-sm font-semibold text-[#F5F3ED] transition-colors hover:bg-[#223E39] disabled:opacity-60 cursor-pointer"
            >
              <span>{isSubmitting ? 'Mendaftarkan...' : 'Daftar Akun Pendaki'}</span>
              {!isSubmitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-[#343C39]">
            Sudah punya akun?{' '}
            <Link to="/login" className="font-semibold text-[#172C28] hover:underline">
              Masuk di sini
            </Link>
          </p>
        </div>
      </section>
    </PublicLayout>
  );
}
