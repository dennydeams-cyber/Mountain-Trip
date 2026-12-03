import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { PublicLayout } from '../components/layout/PublicLayout';
import { useAuth } from '../hooks/useAuth';
import {
  AuthServiceError,
  getDashboardPathByRole,
} from '../services/authService';

export function LoginPage() {
  const navigate = useNavigate();
  const { signIn, disabledAccountMessage, clearDisabledAccountMessage } =
    useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const displayedError = formError || disabledAccountMessage || '';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearDisabledAccountMessage();
    setFormError('');

    if (!email.trim() || !email.includes('@')) {
      setFormError('Masukkan alamat email yang valid.');
      return;
    }
    if (password.length < 6) {
      setFormError('Kata sandi minimal 6 karakter.');
      return;
    }

    setIsSubmitting(true);
    try {
      const authenticatedProfile = await signIn(email, password);
      navigate(getDashboardPathByRole(authenticatedProfile.role), {
        replace: true,
      });
    } catch (err) {
      if (err instanceof AuthServiceError || err instanceof Error) {
        setFormError(err.message);
      } else {
        setFormError('Gagal masuk ke akun. Silakan coba lagi.');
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
            <p className="text-xs font-medium text-[#C28F51]">Portal Akun</p>
            <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#172C28]">
              Masuk ke MOUNTAIN TRIP
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#343C39]">
              Akses jadwal pendakian, checklist perlengkapan, dan informasi pemandu Anda.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {displayedError && (
              <div
                role="alert"
                className="rounded-lg border border-red-800/20 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-900"
              >
                {displayedError}
              </div>
            )}

            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-xs font-medium text-[#343C39]"
              >
                Email
              </label>
              <input
                id="login-email"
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
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-medium text-[#343C39]"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  disabled={isSubmitting}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="h-11 w-full rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] pl-3.5 pr-11 text-sm text-[#172C28] focus:border-[#172C28] focus:outline-none disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  className="absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-md text-[#343C39] hover:text-[#172C28] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#172C28] px-5 text-sm font-semibold text-[#F5F3ED] transition-colors hover:bg-[#223E39] disabled:opacity-60 cursor-pointer"
            >
              <span>{isSubmitting ? 'Memverifikasi...' : 'Masuk'}</span>
              {!isSubmitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-[#343C39]">
            Belum punya akun?{' '}
            <Link to="/register" className="font-semibold text-[#172C28] hover:underline">
              Daftar sekarang
            </Link>
          </p>
        </div>
      </section>
    </PublicLayout>
  );
}
