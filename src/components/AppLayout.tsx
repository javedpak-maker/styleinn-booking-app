import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  PlusCircle,
  Users,
  BarChart3,
  Settings,
  Shield,
  Wifi,
  WifiOff,
  Lock,
  Unlock,
  Download,
  ExternalLink,
  LogOut,
  Sparkles,
  RefreshCw
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { STYLEINN_WHATSAPP } from '../lib/firebase';
import { buildWhatsAppUrl, getTerminology } from '../lib/formatters';
import { PinLockModal } from './PinLockModal';

interface AppLayoutProps {
  children: React.ReactNode;
  onOpenNewBooking: () => void;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ children, onOpenNewBooking }) => {
  const {
    business,
    isDemoMode,
    isSuperAdmin,
    roleMode,
    setRoleMode,
    syncStatus,
    pendingSyncCount,
    canInstallPwa,
    triggerInstallPwa,
    signOut
  } = useApp();

  const location = useLocation();
  const navigate = useNavigate();
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pendingRoute, setPendingRoute] = useState<string | null>(null);

  const handleToggleRole = () => {
    if (roleMode === 'owner') {
      setRoleMode('receptionist');
      if (location.pathname === '/reports' || location.pathname === '/settings') {
        navigate('/');
      }
    } else {
      setPendingRoute(null);
      setPinModalOpen(true);
    }
  };

  const handleProtectedNav = (path: string) => {
    if (roleMode === 'receptionist' && (path === '/reports' || path === '/settings')) {
      setPendingRoute(path);
      setPinModalOpen(true);
      return;
    }
    navigate(path);
  };

  const salesWhatsAppUrl = buildWhatsAppUrl(
    STYLEINN_WHATSAPP,
    'Assalam-o-Alaikum Style Inn! I tried the Live Demo of the Clinic & Salon Booking System (Rs. 9,999) and want to get it for my business.'
  );

  const terms = getTerminology(business?.business_type);

  const navItems = [
    { label: 'Today', path: '/', icon: CalendarCheck, protected: false },
    { label: terms.people, path: '/clients', icon: Users, protected: false },
    { label: 'Reports', path: '/reports', icon: BarChart3, protected: true },
    { label: 'Settings', path: '/settings', icon: Settings, protected: true }
  ];

  const syncBadge = () => {
    if (syncStatus === 'offline') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D97706]/10 px-2.5 py-1 text-[11px] font-semibold text-[#D97706]">
          <WifiOff className="h-3.5 w-3.5" />
          Offline Mode {pendingSyncCount > 0 ? `(${pendingSyncCount})` : ''}
        </span>
      );
    }
    if (syncStatus === 'syncing') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F766E]/10 px-2.5 py-1 text-[11px] font-semibold text-[#0F766E]">
          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          Syncing...
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F766E]/10 px-2.5 py-1 text-[11px] font-semibold text-[#0F766E]">
        <Wifi className="h-3.5 w-3.5" />
        Online • Synced
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#141619]">
      {/* Slim Live Demo Banner */}
      {isDemoMode && (
        <div className="no-print border-b border-[#0F766E]/20 bg-[#141619] px-3 py-2 text-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-[#14B8A6]" />
              <span className="font-medium">
                Live Demo Mode — Al-Shifa Clinic (Owner PIN:{' '}
                <strong className="font-mono-num text-[#5EEAD4]">1234</strong>)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to="/book/demo"
                className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 font-semibold text-white transition hover:bg-white/20"
              >
                Public Booking Link <ExternalLink className="h-3 w-3" />
              </Link>
              <a
                href={salesWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full bg-[#0F766E] px-3 py-1 font-semibold text-white transition hover:bg-[#0D635C]"
              >
                Get This For Your Business
              </a>
              <button
                type="button"
                onClick={() => {
                  void signOut();
                  navigate('/login');
                }}
                className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/10 px-2.5 py-1 font-semibold text-white transition hover:bg-white/20"
              >
                <LogOut className="h-3 w-3" />
                Exit Demo
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex min-h-[calc(100vh-40px)]">
        {/* Desktop Left Sidebar */}
        <aside className="no-print hidden w-64 shrink-0 flex-col border-r border-[#E7E4DD] bg-white lg:flex">
          <div className="border-b border-[#E7E4DD] px-5 py-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F766E] font-heading text-base font-extrabold text-white">
                SI
              </div>
              <div className="min-w-0">
                <p className="truncate font-heading text-sm font-bold text-[#141619]">
                  {business?.name || 'StyleInn Booking'}
                </p>
                <p className="truncate text-[11px] text-[#6B7280]">
                  {business?.city || 'Pakistan'} •{' '}
                  {business?.business_type === 'salon' ? 'Salon Suite' : 'Clinic Suite'}
                </p>
              </div>
            </div>
          </div>

          <div className="p-4">
            <button
              type="button"
              onClick={onOpenNewBooking}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0D635C]"
            >
              <PlusCircle className="h-4 w-4" />
              New Walk-In / Booking
            </button>
          </div>

          <nav className="flex-1 space-y-1 px-3">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.path;
              const locked = roleMode === 'receptionist' && item.protected;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleProtectedNav(item.path)}
                  className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3.5 text-sm font-medium transition ${
                    active
                      ? 'bg-[#0F766E]/10 font-semibold text-[#0F766E]'
                      : 'text-[#4B5563] hover:bg-[#FAF8F5] hover:text-[#141619]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {locked && <Lock className="h-3.5 w-3.5 text-[#D97706]" />}
                </button>
              );
            })}

            {business?.slug && (
              <Link
                to={`/book/${business.slug}`}
                className="flex min-h-[44px] w-full items-center justify-between rounded-xl px-3.5 text-sm font-medium text-[#4B5563] transition hover:bg-[#FAF8F5] hover:text-[#141619]"
              >
                <span className="flex items-center gap-3">
                  <ExternalLink className="h-4 w-4" />
                  Public Booking Page
                </span>
              </Link>
            )}

            {isSuperAdmin && (
              <Link
                to="/super-admin"
                className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition ${
                  location.pathname === '/super-admin'
                    ? 'bg-[#141619] text-white'
                    : 'text-[#4B5563] hover:bg-[#FAF8F5]'
                }`}
              >
                <Shield className="h-4 w-4" />
                Super Admin
              </Link>
            )}
          </nav>

          <div className="border-t border-[#E7E4DD] p-4 space-y-2">
            {canInstallPwa && (
              <button
                type="button"
                onClick={() => void triggerInstallPwa()}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#0F766E]/30 bg-[#0F766E]/5 px-3 text-xs font-semibold text-[#0F766E] hover:bg-[#0F766E]/10"
              >
                <Download className="h-4 w-4" />
                Install App
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                void signOut();
                navigate('/login');
              }}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#E7E4DD] bg-white px-3 text-xs font-semibold text-[#6B7280] hover:bg-[#FAF8F5] hover:text-[#141619]"
            >
              <LogOut className="h-4 w-4" />
              {isDemoMode ? 'Exit Demo' : 'Sign Out'}
            </button>
            <p className="pt-1 text-center text-[11px] text-[#9CA3AF]">
              StyleInn Booking • styleinn.co.uk
            </p>
          </div>
        </aside>

        {/* Main Content Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Bar */}
          <header className="no-print sticky top-0 z-30 border-b border-[#E7E4DD] bg-[#FAF8F5]/95 backdrop-blur-xs">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
              <div className="min-w-0 lg:hidden">
                <p className="truncate font-heading text-base font-bold text-[#141619]">
                  {business?.name || 'StyleInn Booking'}
                </p>
                <p className="text-[11px] text-[#6B7280]">
                  {roleMode === 'owner' ? 'Owner Mode' : 'Receptionist Mode'}
                </p>
              </div>

              <div className="hidden items-center gap-3 lg:flex">
                {syncBadge()}
                {business?.slug && (
                  <span className="text-xs text-[#6B7280]">
                    Booking Link:{' '}
                    <Link
                      to={`/book/${business.slug}`}
                      className="font-mono-num font-semibold text-[#0F766E] underline-offset-2 hover:underline"
                    >
                      /book/{business.slug}
                    </Link>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <div className="lg:hidden">{syncBadge()}</div>

                {canInstallPwa && (
                  <button
                    type="button"
                    onClick={() => void triggerInstallPwa()}
                    className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#0F766E]/30 bg-white px-3 text-xs font-semibold text-[#0F766E] lg:hidden"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Install
                  </button>
                )}

                {/* Owner <-> Receptionist PIN Lock Toggle */}
                <button
                  type="button"
                  onClick={handleToggleRole}
                  className={`flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                    roleMode === 'owner'
                      ? 'border-[#0F766E]/30 bg-white text-[#0F766E] hover:bg-[#0F766E]/5'
                      : 'border-[#D97706]/40 bg-[#D97706]/10 text-[#B45309] hover:bg-[#D97706]/15'
                  }`}
                  title={
                    roleMode === 'owner'
                      ? 'Switch to Receptionist Mode (locks reports & settings)'
                      : 'Unlock Owner Mode with PIN'
                  }
                >
                  {roleMode === 'owner' ? (
                    <>
                      <Unlock className="h-3.5 w-3.5" />
                      <span>Owner Mode</span>
                    </>
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5" />
                      <span>Receptionist</span>
                    </>
                  )}
                </button>

                {/* Mobile Exit Demo / Sign Out button */}
                <button
                  type="button"
                  onClick={() => {
                    void signOut();
                    navigate('/login');
                  }}
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#E7E4DD] bg-white px-2.5 text-xs font-semibold text-[#6B7280] hover:bg-[#FAF8F5] hover:text-[#DC2626] lg:hidden"
                  title={isDemoMode ? 'Exit Demo' : 'Sign Out'}
                  aria-label={isDemoMode ? 'Exit Demo' : 'Sign Out'}
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
          </header>

          {/* Page Body */}
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-5 sm:px-6 lg:pb-10">
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation (44px+ touch targets) */}
      <nav className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-[#E7E4DD] bg-white/95 pb-safe backdrop-blur-xs lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5 items-center px-1 py-1.5">
          <button
            type="button"
            onClick={() => handleProtectedNav('/')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium ${
              location.pathname === '/' ? 'font-semibold text-[#0F766E]' : 'text-[#6B7280]'
            }`}
          >
            <CalendarCheck className="h-5 w-5" />
            <span>Today</span>
          </button>

          <button
            type="button"
            onClick={onOpenNewBooking}
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold text-[#0F766E]"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0F766E] text-white shadow-xs">
              <PlusCircle className="h-4 w-4" />
            </span>
            <span>+ Book</span>
          </button>

          <button
            type="button"
            onClick={() => handleProtectedNav('/clients')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium ${
              location.pathname === '/clients' ? 'font-semibold text-[#0F766E]' : 'text-[#6B7280]'
            }`}
          >
            <Users className="h-5 w-5" />
            <span>{terms.people}</span>
          </button>

          <button
            type="button"
            onClick={() => handleProtectedNav('/reports')}
            className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium ${
              location.pathname === '/reports' ? 'font-semibold text-[#0F766E]' : 'text-[#6B7280]'
            }`}
          >
            <BarChart3 className="h-5 w-5" />
            <span>Reports</span>
            {roleMode === 'receptionist' && (
              <Lock className="absolute right-3 top-1.5 h-3 w-3 text-[#D97706]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => handleProtectedNav('/settings')}
            className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium ${
              location.pathname === '/settings' ? 'font-semibold text-[#0F766E]' : 'text-[#6B7280]'
            }`}
          >
            <Settings className="h-5 w-5" />
            <span>Settings</span>
            {roleMode === 'receptionist' && (
              <Lock className="absolute right-3 top-1.5 h-3 w-3 text-[#D97706]" />
            )}
          </button>
        </div>
      </nav>

      <PinLockModal
        isOpen={pinModalOpen}
        onClose={() => {
          setPinModalOpen(false);
          setPendingRoute(null);
        }}
        onSuccess={() => {
          setRoleMode('owner');
          setPinModalOpen(false);
          if (pendingRoute) {
            navigate(pendingRoute);
            setPendingRoute(null);
          }
        }}
      />
    </div>
  );
};
