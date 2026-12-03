import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import {
  getDashboardPathByRole,
  getRoleDisplayLabel,
} from '../../services/authService';

const PUBLIC_NAV_LINKS = [
  { to: '/trips', label: 'Explore Trips' },
  { to: '/destinations', label: 'Destinasi' },
  { to: '/guides/bagas-prakoso', label: 'Pemandu' },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const navigate = useNavigate();
  const { isAuthenticated, profile, loading, signOut } = useAuth();

  const dashboardHref = profile ? getDashboardPathByRole(profile.role) : null;
  const navLinks = dashboardHref
    ? [...PUBLIC_NAV_LINKS, { to: dashboardHref, label: 'Dashboard' }]
    : PUBLIC_NAV_LINKS;

  async function handleLogout() {
    setIsSigningOut(true);
    try {
      await signOut();
      setMobileOpen(false);
      navigate('/', { replace: true });
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#172C28]/12 bg-[#F5F3ED]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="font-display text-lg font-extrabold tracking-tight text-[#172C28] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#172C28]"
        >
          MOUNTAIN TRIP
        </Link>

        <nav
          aria-label="Navigasi utama"
          className="hidden items-center gap-7 md:flex"
        >
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 pb-0.5 border-b-2 ${
                  isActive
                    ? 'border-[#172C28] text-[#172C28]'
                    : 'border-transparent text-[#343C39] hover:border-[#D9A86C] hover:text-[#172C28]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {!loading && isAuthenticated && profile ? (
            <div className="hidden items-center gap-3 md:flex">
              <div className="text-right leading-tight">
                <p className="text-xs font-semibold text-[#172C28]">
                  {profile.full_name}
                </p>
                <p className="text-[11px] text-[#343C39]">
                  {getRoleDisplayLabel(profile.role)}
                </p>
              </div>
              <button
                type="button"
                disabled={isSigningOut}
                onClick={handleLogout}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#172C28]/20 px-4 text-xs font-semibold text-[#172C28] transition-colors hover:bg-[#172C28]/5 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isSigningOut ? 'Keluar...' : 'Keluar'}</span>
              </button>
            </div>
          ) : !loading ? (
            <div className="hidden items-center gap-2.5 md:flex">
              <Link
                to="/register"
                className="inline-flex h-10 items-center justify-center rounded-lg border border-[#172C28]/20 px-4 text-sm font-semibold text-[#172C28] transition-colors duration-150 hover:bg-[#172C28]/5 whitespace-nowrap shrink-0"
              >
                Daftar
              </Link>
              <Link
                to="/login"
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[#172C28] px-5 text-sm font-semibold text-[#F5F3ED] transition-colors duration-150 hover:bg-[#223E39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9A86C] whitespace-nowrap shrink-0"
              >
                Masuk
              </Link>
            </div>
          ) : (
            <div className="hidden h-10 w-24 md:block" aria-hidden="true" />
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#172C28]/15 text-[#172C28] transition-colors hover:bg-[#172C28]/5 md:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#172C28]/10 bg-[#F5F3ED] px-4 py-4 md:hidden">
          <nav aria-label="Navigasi seluler" className="flex flex-col gap-1">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#172C28] text-[#F5F3ED]'
                      : 'text-[#343C39] hover:bg-[#172C28]/6 hover:text-[#172C28]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}

            {!loading && isAuthenticated && profile ? (
              <div className="mt-3 space-y-3 border-t border-[#172C28]/10 pt-3">
                <div className="px-1">
                  <p className="text-xs font-semibold text-[#172C28]">
                    {profile.full_name}
                  </p>
                  <p className="text-xs text-[#343C39]">
                    Peran: {getRoleDisplayLabel(profile.role)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isSigningOut}
                  onClick={handleLogout}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#172C28]/25 px-4 text-sm font-semibold text-[#172C28] disabled:opacity-60 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>{isSigningOut ? 'Keluar...' : 'Keluar'}</span>
                </button>
              </div>
            ) : !loading ? (
              <div className="mt-3 grid grid-cols-2 gap-3 border-t border-[#172C28]/10 pt-3">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center justify-center rounded-lg bg-[#172C28] px-4 text-sm font-semibold text-[#F5F3ED]"
                >
                  Masuk
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center justify-center rounded-lg border border-[#172C28]/25 px-4 text-sm font-semibold text-[#172C28]"
                >
                  Daftar
                </Link>
              </div>
            ) : null}
          </nav>
        </div>
      )}
    </header>
  );
}
