import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BellRing,
  Calendar,
  CreditCard,
  ExternalLink,
  FolderOpen,
  HelpCircle,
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
  onOpenHelp?: () => void;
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

const MOBILE_TABS: NavSection[] = ['dashboard', 'appointments', 'patients', 'billing'];
const TABLET_EXTRA_TAB: NavSection = 'prescriptions';

export function AppShell({
  settings,
  activeSection,
  onSelectSection,
  onQuickBook,
  onRefresh,
  isRefreshing,
  onLogout,
  onOpenHelp,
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
    <div className="min-h-[100dvh] df-pearl-canvas text-[#172B3A] flex overflow-x-clip">
      {/* Collapsible Porcelain Desktop Sidebar */}
      <aside
        className={`no-print hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#E5DFD3] bg-[#FFFEFB] shadow-[2px_0_18px_rgba(20,43,60,0.03)] z-30 transition-all duration-200 ${
          sidebarCollapsed ? 'lg:w-20' : 'lg:w-64'
        }`}
      >
        <div
          className={`flex items-center h-16 border-b border-[#E5DFD3] shrink-0 ${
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
                <p className="font-display text-sm font-bold text-[#142B3C] truncate">
                  {settings.clinicName}
                </p>
                <p className="text-[11px] text-[#68747C] truncate">{settings.ownerName}</p>
              </div>
            )}
          </div>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="rounded-xl p-1.5 text-[#68747C] hover:bg-[#EFECE4] hover:text-[#142B3C] transition-colors cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
          {sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="w-full flex items-center justify-center rounded-xl py-2 text-[#68747C] hover:bg-[#EFECE4] hover:text-[#142B3C] mb-2 transition-colors cursor-pointer"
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
                className={`w-full flex items-center min-h-[42px] rounded-[14px] px-3 py-2 text-sm transition-all whitespace-nowrap cursor-pointer ${
                  sidebarCollapsed ? 'justify-center' : 'gap-3'
                } ${
                  isActive
                    ? 'bg-[#E8D6B3]/45 text-[#142B3C] font-semibold border border-[#C6A46A]/45 shadow-[0_2px_8px_rgba(198,164,106,0.14)]'
                    : 'text-[#56636C] font-medium border border-transparent hover:bg-[#F7F5F0] hover:text-[#142B3C]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#9B7B42]' : 'text-[#7C878F]'}`}
                />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Google Resources, PWA Install + Account footer */}
        <div className="border-t border-[#E5DFD3] bg-[#FAF8F3] p-3 pb-4 space-y-1.5 shrink-0 footer-badge-safe lg:pb-3">
          <PWAInstallButton variant="sidebar" collapsed={sidebarCollapsed} />

          <a
            href={sheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="View My Google Sheet"
            className={`flex items-center rounded-[14px] border border-[#E5DFD3] bg-[#FFFEFB] px-3 py-2 text-xs font-semibold text-[#172B3A] shadow-[0_1px_3px_rgba(20,43,60,0.04)] hover:border-[#C6A46A]/65 hover:bg-[#F7F5F0] transition-colors ${
              sidebarCollapsed ? 'justify-center' : 'justify-between gap-2'
            }`}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Table2 className="h-3.5 w-3.5 text-[#247A63] shrink-0" />
              {!sidebarCollapsed && <span className="truncate">Google Sheet</span>}
            </span>
            {!sidebarCollapsed && <ExternalLink className="h-3 w-3 text-[#68747C] shrink-0" />}
          </a>

          <a
            href={driveUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open My Google Drive"
            className={`flex items-center rounded-[14px] border border-[#E5DFD3] bg-[#FFFEFB] px-3 py-2 text-xs font-semibold text-[#172B3A] shadow-[0_1px_3px_rgba(20,43,60,0.04)] hover:border-[#C6A46A]/65 hover:bg-[#F7F5F0] transition-colors ${
              sidebarCollapsed ? 'justify-center' : 'justify-between gap-2'
            }`}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <FolderOpen className="h-3.5 w-3.5 text-[#B98742] shrink-0" />
              {!sidebarCollapsed && <span className="truncate">Google Drive</span>}
            </span>
            {!sidebarCollapsed && <ExternalLink className="h-3 w-3 text-[#68747C] shrink-0" />}
          </a>

          <div
            className={`pt-1.5 flex items-center gap-2 px-1 ${
              sidebarCollapsed ? 'justify-center' : 'justify-between'
            }`}
          >
            {!sidebarCollapsed && (
              <span className="text-[11px] text-[#68747C] truncate">{settings.ownerEmail}</span>
            )}
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              aria-label="Sign out"
              className="inline-flex items-center gap-1 rounded-xl px-2 py-1 text-xs font-semibold text-[#68747C] hover:bg-[#EFECE4] hover:text-[#142B3C] transition-colors shrink-0 cursor-pointer"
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
            className="fixed inset-0 bg-[#142B3C]/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-80 max-w-[86vw] flex-col bg-[#FFFEFB] border-r border-[#E5DFD3] h-full shadow-[8px_0_32px_rgba(20,43,60,0.16)] safe-pt">
            <div className="flex items-center justify-between px-4 h-16 border-b border-[#E5DFD3] shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <ClinicLogo
                  logoDataUrl={settings.logoDataUrl}
                  clinicName={settings.clinicName}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-[#142B3C] truncate">
                    {settings.clinicName}
                  </p>
                  <p className="text-[11px] text-[#68747C] truncate">{settings.ownerName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#68747C] hover:bg-[#EFECE4] hover:text-[#142B3C]"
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
                    className={`w-full flex items-center gap-3 min-h-[46px] rounded-[14px] px-3.5 py-2.5 text-sm transition-colors ${
                      isActive
                        ? 'bg-[#E8D6B3]/45 text-[#142B3C] font-semibold border border-[#C6A46A]/45'
                        : 'text-[#56636C] font-medium border border-transparent hover:bg-[#F7F5F0] hover:text-[#142B3C]'
                    }`}
                  >
                    <Icon
                      className={`h-4.5 w-4.5 shrink-0 ${
                        isActive ? 'text-[#9B7B42]' : 'text-[#7C878F]'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="border-t border-[#E5DFD3] bg-[#FAF8F3] p-3 space-y-2 shrink-0 footer-badge-safe">
              <PWAInstallButton variant="sidebar" />
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={sheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 min-h-[44px] rounded-[14px] border border-[#E5DFD3] bg-[#FFFEFB] px-2.5 py-2 text-xs font-semibold text-[#172B3A]"
                >
                  <Table2 className="h-3.5 w-3.5 text-[#247A63] shrink-0" />
                  <span className="truncate">Sheet</span>
                </a>
                <a
                  href={driveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 min-h-[44px] rounded-[14px] border border-[#E5DFD3] bg-[#FFFEFB] px-2.5 py-2 text-xs font-semibold text-[#172B3A]"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-[#B98742] shrink-0" />
                  <span className="truncate">Drive</span>
                </a>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="w-full flex items-center justify-center gap-2 min-h-[44px] rounded-[14px] border border-[#E5DFD3] bg-[#FFFEFB] py-2 text-xs font-semibold text-[#142B3C] hover:bg-[#EFECE4]"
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
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-2 sm:gap-3 border-b border-[#E5DFD3] bg-[#F7F5F0]/98 px-3 sm:px-6 lg:px-8 safe-pt safe-pr">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#172B3A] hover:bg-[#EFECE4] shrink-0"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 leading-tight">
              <h1 className="font-display text-[15px] sm:text-lg font-bold tracking-tight text-[#142B3C] truncate">
                {currentNav.label}
              </h1>
              <p className="lg:hidden text-[11px] font-medium text-[#68747C] truncate">
                {settings.clinicName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <PWAInstallButton variant="compact" />

            {onOpenHelp && (
              <button
                type="button"
                onClick={onOpenHelp}
                title={`Help for ${currentNav.label}`}
                aria-label={`Open help for ${currentNav.label}`}
                className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] rounded-[14px] border border-[#DFD7C8] bg-[#FFFEFB] px-2 text-xs font-semibold text-[#68747C] shadow-[0_2px_6px_rgba(20,43,60,0.04)] hover:border-[#C6A46A] hover:text-[#142B3C] transition-colors cursor-pointer"
              >
                <HelpCircle className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              title="Refresh data from Google Sheets"
              aria-label={isRefreshing ? 'Syncing Google Sheets' : 'Sync Sheet'}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] rounded-[14px] border border-[#DFD7C8] bg-[#FFFEFB] px-2.5 sm:px-3.5 py-1.5 text-xs font-semibold text-[#142B3C] shadow-[0_2px_6px_rgba(20,43,60,0.04)] hover:border-[#C6A46A] hover:bg-[#EFECE4]/60 transition-colors whitespace-nowrap disabled:opacity-55 cursor-pointer"
            >
              <RefreshCw
                className={`h-4 w-4 sm:h-3.5 sm:w-3.5 ${isRefreshing ? 'animate-spin text-[#C6A46A]' : 'text-[#68747C]'}`}
              />
              <span className="hidden sm:inline">{isRefreshing ? 'Syncing...' : 'Sync Sheet'}</span>
            </button>

            <button
              type="button"
              onClick={onQuickBook}
              className="df-btn-primary min-h-[44px] sm:min-h-[40px] px-3.5 sm:px-4 py-1.5 text-xs sm:text-sm whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4 shrink-0 text-[#E8D6B3]" />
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

      {/* Floating Porcelain Mobile & Tablet Bottom Dock */}
      <nav
        className="no-print lg:hidden fixed inset-x-2.5 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-[540px] z-30 mobile-dock-bottom rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] shadow-[0_12px_32px_rgba(20,43,60,0.14),0_2px_6px_rgba(20,43,60,0.05)] px-1.5 py-1.5 grid grid-cols-5 md:grid-cols-6 gap-0.5"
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
              className={`relative flex flex-col items-center justify-center min-h-[52px] rounded-[14px] gap-0.5 text-[11px] leading-none transition-all px-1 ${
                active
                  ? 'bg-[#142B3C] text-[#FFFEFB] font-semibold shadow-[0_4px_12px_rgba(20,43,60,0.2)]'
                  : 'text-[#68747C] hover:bg-[#EFECE4]/70 hover:text-[#142B3C] font-medium'
              }`}
            >
              <Icon className={`h-4.5 w-4.5 shrink-0 ${active ? 'text-[#E8D6B3]' : ''}`} />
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
              className={`hidden md:flex relative flex-col items-center justify-center min-h-[52px] rounded-[14px] gap-0.5 text-[11px] leading-none transition-all px-1 ${
                active
                  ? 'bg-[#142B3C] text-[#FFFEFB] font-semibold shadow-[0_4px_12px_rgba(20,43,60,0.2)]'
                  : 'text-[#68747C] hover:bg-[#EFECE4]/70 hover:text-[#142B3C] font-medium'
              }`}
            >
              <Icon className={`h-4.5 w-4.5 shrink-0 ${active ? 'text-[#E8D6B3]' : ''}`} />
              <span className="truncate max-w-full mt-0.5">{item.shortLabel}</span>
            </button>
          );
        })()}

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="More clinic sections"
          aria-expanded={mobileMenuOpen}
          className={`relative flex flex-col items-center justify-center min-h-[52px] rounded-[14px] gap-0.5 text-[11px] leading-none transition-all px-1 ${
            isSecondaryTabletTab
              ? 'bg-[#142B3C] text-[#FFFEFB] font-semibold shadow-[0_4px_12px_rgba(20,43,60,0.2)]'
              : isSecondaryMobileTab
              ? 'bg-[#142B3C] text-[#FFFEFB] font-semibold shadow-[0_4px_12px_rgba(20,43,60,0.2)] md:bg-transparent md:text-[#68747C] md:shadow-none md:hover:bg-[#EFECE4]/70 md:hover:text-[#142B3C] md:font-medium'
              : 'text-[#68747C] hover:bg-[#EFECE4]/70 hover:text-[#142B3C] font-medium'
          }`}
        >
          <Menu
            className={`h-4.5 w-4.5 shrink-0 ${
              isSecondaryTabletTab
                ? 'text-[#E8D6B3]'
                : isSecondaryMobileTab
                ? 'text-[#E8D6B3] md:text-current'
                : ''
            }`}
          />
          <span className="mt-0.5">More</span>
        </button>
      </nav>
    </div>
  );
}
