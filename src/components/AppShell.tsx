import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BellRing,
  Calendar,
  CreditCard,
  ExternalLink,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Pill,
  Plus,
  Receipt,
  RefreshCw,
  Settings,
  Smile,
  Stethoscope,
  Table2,
  Users,
  X,
} from 'lucide-react';
import { ClinicLogo } from './ClinicLogo';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';
import { getGoogleDriveFolderUrl, getGoogleSheetUrl } from '../lib/utils';
import type { ClinicSettings, NavSection } from '../types/pms';

interface AppShellProps {
  settings: ClinicSettings;
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onQuickBook: () => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  onLogout: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'appointments', label: 'Appointments', shortLabel: 'Appts', icon: Calendar },
  { id: 'patients', label: 'Patients', shortLabel: 'Patients', icon: Users },
  { id: 'dental-chart', label: 'Dental Chart', shortLabel: 'Chart', icon: Smile },
  { id: 'prescriptions', label: 'Prescriptions', shortLabel: 'Rx', icon: Pill },
  { id: 'follow-ups', label: 'Follow-ups', shortLabel: 'Follow-up', icon: BellRing },
  { id: 'treatments', label: 'Treatments', shortLabel: 'Tx', icon: Stethoscope },
  { id: 'billing', label: 'Payments', shortLabel: 'Payments', icon: CreditCard },
  { id: 'expenses', label: 'Expenses', shortLabel: 'Expenses', icon: Receipt },
  { id: 'reports', label: 'Reports', shortLabel: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

const MOBILE_TABS: NavSection[] = ['dashboard', 'appointments', 'patients', 'prescriptions'];
const TABLET_EXTRA_TAB: NavSection = 'billing';

export function AppShell({
  settings,
  activeSection,
  onSelectSection,
  onQuickBook,
  onRefresh,
  isRefreshing,
  onLogout,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const sheetUrl = settings.spreadsheetId ? getGoogleSheetUrl(settings.spreadsheetId) : '#';
  const driveUrl = settings.clinicFolderId ? getGoogleDriveFolderUrl(settings.clinicFolderId) : '#';

  const currentNav = NAV_ITEMS.find((n) => n.id === activeSection) || NAV_ITEMS[0];
  const isSecondaryMobileTab = !MOBILE_TABS.includes(activeSection);
  const isSecondaryTabletTab =
    !MOBILE_TABS.includes(activeSection) && activeSection !== TABLET_EXTRA_TAB;

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const handleNavClick = (id: NavSection) => {
    onSelectSection(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-[100dvh] bg-[#0B0D10] text-[#F5F5F2] flex overflow-x-clip">
      {/* Collapsible Obsidian Desktop Sidebar */}
      <aside
        className={`no-print hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 border-r border-white/[0.07] bg-[#12161B] z-30 transition-all duration-200 ${
          sidebarCollapsed ? 'lg:w-20' : 'lg:w-64'
        }`}
      >
        <div
          className={`flex items-center h-16 border-b border-white/[0.07] shrink-0 ${
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <ClinicLogo
              logoDataUrl={settings.logoDataUrl}
              clinicName={settings.clinicName}
              size="sm"
            />
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#F5F5F2] truncate">
                  {settings.clinicName}
                </p>
                <p className="text-[11px] text-[#A6ADB7] truncate">{settings.ownerName}</p>
              </div>
            )}
          </div>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="rounded-lg p-1.5 text-[#A6ADB7] hover:bg-white/[0.06] hover:text-[#F5F5F2] transition-colors"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1" aria-label="Main navigation">
          {sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="w-full flex items-center justify-center rounded-xl py-2 text-[#A6ADB7] hover:bg-white/[0.06] hover:text-[#F5F5F2] mb-2 transition-colors"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          )}
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={sidebarCollapsed ? item.label : undefined}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center min-h-[42px] rounded-xl px-3 py-2 text-sm transition-all whitespace-nowrap cursor-pointer ${
                  sidebarCollapsed ? 'justify-center' : 'gap-3'
                } ${
                  isActive
                    ? 'bg-[#D6B46A]/[0.12] text-[#E8CC8D] font-semibold ring-1 ring-inset ring-[#D6B46A]/30'
                    : 'text-[#A6ADB7] font-medium hover:bg-white/[0.05] hover:text-[#F5F5F2]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#D6B46A]' : 'text-[#778190]'}`}
                />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Google Resources, PWA Install + Account footer */}
        <div className="border-t border-white/[0.07] p-2.5 pb-4 space-y-1.5 shrink-0 footer-badge-safe lg:pb-3">
          <PWAInstallButton variant="sidebar" collapsed={sidebarCollapsed} />

          <a
            href={sheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="View My Google Sheet"
            className={`flex items-center rounded-xl border border-white/[0.08] bg-[#171C22] px-2.5 py-2 text-xs font-medium text-[#C7CDD6] hover:bg-[#1D242C] hover:text-[#F5F5F2] transition-colors ${
              sidebarCollapsed ? 'justify-center' : 'justify-between gap-2'
            }`}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Table2 className="h-3.5 w-3.5 text-[#42B883] shrink-0" />
              {!sidebarCollapsed && <span className="truncate">Google Sheet</span>}
            </span>
            {!sidebarCollapsed && <ExternalLink className="h-3 w-3 text-[#778190] shrink-0" />}
          </a>

          <a
            href={driveUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open My Google Drive"
            className={`flex items-center rounded-xl border border-white/[0.08] bg-[#171C22] px-2.5 py-2 text-xs font-medium text-[#C7CDD6] hover:bg-[#1D242C] hover:text-[#F5F5F2] transition-colors ${
              sidebarCollapsed ? 'justify-center' : 'justify-between gap-2'
            }`}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <FolderOpen className="h-3.5 w-3.5 text-[#38A8A0] shrink-0" />
              {!sidebarCollapsed && <span className="truncate">Google Drive</span>}
            </span>
            {!sidebarCollapsed && <ExternalLink className="h-3 w-3 text-[#778190] shrink-0" />}
          </a>

          <div
            className={`pt-1.5 flex items-center gap-2 px-1 ${
              sidebarCollapsed ? 'justify-center' : 'justify-between'
            }`}
          >
            {!sidebarCollapsed && (
              <span className="text-[11px] text-[#778190] truncate">{settings.ownerEmail}</span>
            )}
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              aria-label="Sign out"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#A6ADB7] hover:bg-white/[0.06] hover:text-[#F5F5F2] transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              {!sidebarCollapsed && <span>Sign out</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile & Tablet Slide-Over Drawer (More Menu) */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Clinic navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/72"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-80 max-w-[86vw] flex-col bg-[#12161B] border-r border-white/[0.09] h-full shadow-2xl safe-pt">
            <div className="flex items-center justify-between px-4 h-16 border-b border-white/[0.07] shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <ClinicLogo
                  logoDataUrl={settings.logoDataUrl}
                  clinicName={settings.clinicName}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-[#F5F5F2] truncate">
                    {settings.clinicName}
                  </p>
                  <p className="text-[11px] text-[#A6ADB7] truncate">{settings.ownerName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#A6ADB7] hover:bg-white/[0.06] hover:text-[#F5F5F2]"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav
              className="flex-1 overflow-y-auto px-3 py-3 space-y-1"
              aria-label="Mobile drawer navigation"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center gap-3 min-h-[46px] rounded-xl px-3.5 py-2.5 text-sm transition-colors ${
                      isActive
                        ? 'bg-[#D6B46A]/[0.12] text-[#E8CC8D] font-semibold ring-1 ring-inset ring-[#D6B46A]/30'
                        : 'text-[#C7CDD6] font-medium hover:bg-white/[0.05] hover:text-[#F5F5F2]'
                    }`}
                  >
                    <Icon
                      className={`h-4.5 w-4.5 shrink-0 ${
                        isActive ? 'text-[#D6B46A]' : 'text-[#778190]'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="border-t border-white/[0.07] p-3 space-y-2 shrink-0 footer-badge-safe">
              <PWAInstallButton variant="sidebar" />
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={sheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 min-h-[44px] rounded-xl border border-white/[0.09] bg-[#171C22] px-2.5 py-2 text-xs font-medium text-[#C7CDD6]"
                >
                  <Table2 className="h-3.5 w-3.5 text-[#42B883] shrink-0" />
                  <span className="truncate">Sheet</span>
                </a>
                <a
                  href={driveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 min-h-[44px] rounded-xl border border-white/[0.09] bg-[#171C22] px-2.5 py-2 text-xs font-medium text-[#C7CDD6]"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-[#38A8A0] shrink-0" />
                  <span className="truncate">Drive</span>
                </a>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="w-full flex items-center justify-center gap-2 min-h-[44px] rounded-xl border border-white/[0.1] bg-[#171C22] py-2 text-xs font-semibold text-[#C7CDD6] hover:bg-[#1D242C] hover:text-[#F5F5F2]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="truncate px-2">Sign out ({settings.ownerEmail})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
          sidebarCollapsed ? 'lg:pl-20' : 'lg:pl-64'
        }`}
      >
        {/* Top Header */}
        <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-2 sm:gap-3 border-b border-white/[0.07] bg-[#0B0D10]/96 px-2.5 sm:px-6 lg:px-8 safe-pt safe-pr">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#A6ADB7] hover:bg-white/[0.06] hover:text-[#F5F5F2] shrink-0"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 leading-tight">
              <h1 className="font-display text-[15px] sm:text-lg font-bold tracking-tight text-[#F5F5F2] truncate">
                {currentNav.label}
              </h1>
              <p className="lg:hidden text-[11px] font-medium text-[#A6ADB7] truncate">
                {settings.clinicName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton variant="compact" />

            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              title="Refresh data from Google Sheets"
              aria-label={isRefreshing ? 'Syncing Google Sheets' : 'Sync Sheet'}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] rounded-xl border border-white/[0.1] bg-[#171C22] px-2 sm:px-3 py-1.5 text-xs font-medium text-[#C7CDD6] hover:bg-[#1D242C] hover:text-[#F5F5F2] transition-colors whitespace-nowrap disabled:opacity-55 cursor-pointer"
            >
              <RefreshCw
                className={`h-4 w-4 sm:h-3.5 sm:w-3.5 ${isRefreshing ? 'animate-spin text-[#D6B46A]' : ''}`}
              />
              <span className="hidden sm:inline">{isRefreshing ? 'Syncing...' : 'Sync Sheet'}</span>
            </button>

            <button
              type="button"
              onClick={onQuickBook}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] rounded-xl bg-[#D6B46A] px-3 sm:px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-[#0B0D10] hover:bg-[#E8CC8D] shadow-[0_2px_10px_rgba(214,180,106,0.16)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span className="sm:hidden">Book</span>
              <span className="hidden sm:inline">Book Appointment</span>
            </button>
          </div>
        </header>

        <OfflineIndicator />

        <main className="flex-1 min-w-0 px-3 pt-4 sm:px-6 sm:pt-5 lg:px-8 max-w-[1440px] w-full mx-auto main-scroll-safe">
          {children}
        </main>
      </div>

      {/* Floating Obsidian Mobile & Tablet Bottom Dock (lifted cleanly above safe area & Netlify badge) */}
      <nav
        className="no-print lg:hidden fixed inset-x-2.5 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-[540px] z-30 mobile-dock-bottom rounded-2xl border border-white/[0.11] bg-[#12161B]/98 shadow-[0_12px_32px_rgba(0,0,0,0.55)] px-1 py-1 grid grid-cols-5 md:grid-cols-6 gap-0.5"
        aria-label="Mobile navigation"
      >
        {MOBILE_TABS.map((id) => {
          const item = NAV_ITEMS.find((n) => n.id === id)!;
          const Icon = item.icon;
          const active = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? 'page' : undefined}
              aria-label={item.label}
              onClick={() => handleNavClick(id)}
              className={`relative flex flex-col items-center justify-center min-h-[52px] rounded-xl gap-0.5 text-[11px] leading-none transition-all px-1 ${
                active
                  ? 'bg-[#D6B46A]/[0.14] text-[#E8CC8D] font-semibold'
                  : 'text-[#A6ADB7] hover:bg-white/[0.05] hover:text-[#F5F5F2] font-medium'
              }`}
            >
              <Icon className={`h-4.5 w-4.5 shrink-0 ${active ? 'text-[#D6B46A]' : ''}`} />
              <span className="truncate max-w-full mt-0.5">{item.shortLabel}</span>
            </button>
          );
        })}

        {/* Tablet-only quick Payments tab */}
        {(() => {
          const item = NAV_ITEMS.find((n) => n.id === TABLET_EXTRA_TAB)!;
          const Icon = item.icon;
          const active = activeSection === TABLET_EXTRA_TAB;
          return (
            <button
              key={TABLET_EXTRA_TAB}
              type="button"
              aria-current={active ? 'page' : undefined}
              aria-label={item.label}
              onClick={() => handleNavClick(TABLET_EXTRA_TAB)}
              className={`hidden md:flex relative flex-col items-center justify-center min-h-[52px] rounded-xl gap-0.5 text-[11px] leading-none transition-all px-1 ${
                active
                  ? 'bg-[#D6B46A]/[0.14] text-[#E8CC8D] font-semibold'
                  : 'text-[#A6ADB7] hover:bg-white/[0.05] hover:text-[#F5F5F2] font-medium'
              }`}
            >
              <Icon className={`h-4.5 w-4.5 shrink-0 ${active ? 'text-[#D6B46A]' : ''}`} />
              <span className="truncate max-w-full mt-0.5">{item.shortLabel}</span>
            </button>
          );
        })()}

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="More clinic sections"
          aria-expanded={mobileMenuOpen}
          className={`relative flex flex-col items-center justify-center min-h-[52px] rounded-xl gap-0.5 text-[11px] leading-none transition-all px-1 ${
            isSecondaryTabletTab
              ? 'bg-[#D6B46A]/[0.14] text-[#E8CC8D] font-semibold'
              : isSecondaryMobileTab
              ? 'bg-[#D6B46A]/[0.14] text-[#E8CC8D] font-semibold md:bg-transparent md:text-[#A6ADB7] md:hover:bg-white/[0.05] md:hover:text-[#F5F5F2] md:font-medium'
              : 'text-[#A6ADB7] hover:bg-white/[0.05] hover:text-[#F5F5F2] font-medium'
          }`}
        >
          <Menu
            className={`h-4.5 w-4.5 shrink-0 ${
              isSecondaryTabletTab
                ? 'text-[#D6B46A]'
                : isSecondaryMobileTab
                ? 'text-[#D6B46A] md:text-current'
                : ''
            }`}
          />
          <span className="mt-0.5">More</span>
        </button>
      </nav>
    </div>
  );
}
