import { ReactNode, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { getRoleDisplayLabel } from '../../services/authService';
import { PreviewNoticeBanner } from '../ui/PreviewNoticeBanner';

export interface DashboardNavItem {
  label: string;
  id: string;
  icon: ReactNode;
}

interface DashboardLayoutProps {
  roleLabel: string;
  userName?: string;
  activeSection: string;
  onSelectSection: (sectionId: string) => void;
  navItems: DashboardNavItem[];
  children: ReactNode;
}

export function DashboardLayout({
  roleLabel,
  userName,
  activeSection,
  onSelectSection,
  navItems,
  children,
}: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const navigate = useNavigate();
  const { profile, user, signOut } = useAuth();

  const resolvedName =
    profile?.full_name || userName || user?.email || 'Pengguna';
  const resolvedRoleLabel = profile
    ? getRoleDisplayLabel(profile.role)
    : roleLabel;

  async function handleLogout() {
    setIsSigningOut(true);
    try {
      await signOut();
      navigate('/', { replace: true });
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-[#F5F3ED] text-[#172C28]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-[#172C28]/12 bg-[#FAF9F5] p-5 lg:flex">
        <div>
          <div className="border-b border-[#172C28]/10 pb-4">
            <Link
              to="/"
              className="font-display text-base font-extrabold tracking-tight text-[#172C28]"
            >
              MOUNTAIN TRIP
            </Link>
            <p className="mt-1 text-xs text-[#343C39]">
              Panel {resolvedRoleLabel}
            </p>
          </div>

          <nav aria-label={`Menu ${resolvedRoleLabel}`} className="mt-5 space-y-1">
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  className={`flex min-h-[42px] w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#172C28] text-[#F5F3ED]'
                      : 'text-[#343C39] hover:bg-[#172C28]/6 hover:text-[#172C28]'
                  }`}
                >
                  <span className="shrink-0" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2.5 border-t border-[#172C28]/10 pt-4">
          <div className="text-xs">
            <p className="truncate font-semibold text-[#172C28]">{resolvedName}</p>
            <p className="text-[#343C39]">Peran: {resolvedRoleLabel}</p>
          </div>
          <Link
            to="/"
            className="inline-flex min-h-[40px] w-full items-center gap-2 rounded-lg border border-[#172C28]/15 px-3 text-xs font-semibold text-[#172C28] transition-colors hover:bg-[#172C28]/5"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </Link>
          <button
            type="button"
            disabled={isSigningOut}
            onClick={handleLogout}
            className="inline-flex min-h-[40px] w-full items-center gap-2 rounded-lg border border-red-800/20 px-3 text-xs font-semibold text-red-900 transition-colors hover:bg-red-50 disabled:opacity-60 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isSigningOut ? 'Keluar...' : 'Keluar Akun'}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#172C28]/50"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col justify-between bg-[#FAF9F5] p-5">
            <div>
              <div className="flex items-center justify-between border-b border-[#172C28]/10 pb-4">
                <Link
                  to="/"
                  className="font-display text-base font-extrabold tracking-tight text-[#172C28]"
                >
                  MOUNTAIN TRIP
                </Link>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Tutup panel navigasi"
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-[#172C28] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="mt-5 space-y-1">
                {navItems.map((item) => {
                  const isActive = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectSection(item.id);
                        setSidebarOpen(false);
                      }}
                      className={`flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#172C28] text-[#F5F3ED]'
                          : 'text-[#343C39] hover:bg-[#172C28]/6'
                      }`}
                    >
                      <span className="shrink-0" aria-hidden="true">
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="space-y-2.5 border-t border-[#172C28]/10 pt-4">
              <div className="text-xs">
                <p className="truncate font-semibold text-[#172C28]">
                  {resolvedName}
                </p>
                <p className="text-[#343C39]">Peran: {resolvedRoleLabel}</p>
              </div>
              <Link
                to="/"
                className="inline-flex min-h-[44px] w-full items-center gap-2 rounded-lg border border-[#172C28]/15 px-3 text-xs font-semibold text-[#172C28]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kembali ke Beranda</span>
              </Link>
              <button
                type="button"
                disabled={isSigningOut}
                onClick={handleLogout}
                className="inline-flex min-h-[44px] w-full items-center gap-2 rounded-lg border border-red-800/20 px-3 text-xs font-semibold text-red-900 disabled:opacity-60 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isSigningOut ? 'Keluar...' : 'Keluar Akun'}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#172C28]/12 bg-[#FAF9F5] px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu dashboard"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#172C28]/15 text-[#172C28] lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm">
              <span className="text-[#343C39]">Dashboard</span>
              <span aria-hidden="true" className="text-[#343C39]/50">
                /
              </span>
              <span className="font-semibold text-[#172C28]">
                {resolvedRoleLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs font-medium text-[#343C39] sm:inline">
              {resolvedName} · {resolvedRoleLabel}
            </span>
            <button
              type="button"
              disabled={isSigningOut}
              onClick={handleLogout}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#172C28]/15 px-3 text-xs font-semibold text-[#172C28] hover:bg-[#172C28]/5 disabled:opacity-60 cursor-pointer lg:hidden"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isSigningOut ? 'Keluar...' : 'Keluar'}</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          <PreviewNoticeBanner
            compact
            message={`Anda masuk sebagai ${resolvedName} (${resolvedRoleLabel}). Autentikasi dan otorisasi peran sudah terhubung ke Supabase Auth; data modul operasional pada dashboard masih menggunakan data pratinjau sementara.`}
          />
          {children}
        </main>
      </div>
    </div>
  );
}
