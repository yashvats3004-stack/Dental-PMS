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
  Sparkles,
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
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'appointments', label: 'Appointments', icon: Calendar },
  { id: 'patients', label: 'Patients', icon: Users },
  { id: 'dental-chart', label: 'Dental Chart', icon: Smile },
  { id: 'prescriptions', label: 'Prescriptions', icon: Pill },
  { id: 'ai-assistant', label: 'AI Assistant', icon: Sparkles },
  { id: 'follow-ups', label: 'Follow-ups', icon: BellRing },
  { id: 'treatments', label: 'Treatments', icon: Stethoscope },
  { id: 'billing', label: 'Billing & Invoices', icon: CreditCard },
  { id: 'expenses', label: 'Expenses', icon: Receipt },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const MOBILE_TABS: NavSection[] = ['dashboard', 'appointments', 'patients', 'prescriptions'];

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
    <div className="min-h-[100dvh] bg-[#F5F8FA] text-slate-900 flex overflow-x-clip">
      {/* Collapsible Desktop Sidebar */}
      <aside
        className={`no-print hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white z-30 transition-all duration-200 ${
          sidebarCollapsed ? 'lg:w-20' : 'lg:w-64'
        }`}
      >
        <div
          className={`flex items-center h-16 border-b border-slate-200 shrink-0 ${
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
                <p className="text-sm font-bold text-slate-900 truncate">{settings.clinicName}</p>
                <p className="text-xs text-slate-500 truncate">{settings.ownerName}</p>
              </div>
            )}
          </div>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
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
              className="w-full flex items-center justify-center rounded-lg py-2 text-slate-500 hover:bg-slate-100 mb-2"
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
                className={`w-full flex items-center min-h-[40px] rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  sidebarCollapsed ? 'justify-center' : 'gap-3'
                } ${
                  isActive
                    ? 'bg-teal-50 text-teal-800 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${isActive ? 'text-teal-700' : 'text-slate-400'}`}
                />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Google Resources, PWA Install + Account footer */}
        <div className="border-t border-slate-200 p-2.5 space-y-1.5 shrink-0">
          <PWAInstallButton variant="sidebar" collapsed={sidebarCollapsed} />

          <a
            href={sheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="View My Google Sheet"
            className={`flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors ${
              sidebarCollapsed ? 'justify-center' : 'justify-between gap-2'
            }`}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Table2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
              {!sidebarCollapsed && <span className="truncate">Google Sheet</span>}
            </span>
            {!sidebarCollapsed && <ExternalLink className="h-3 w-3 text-slate-400 shrink-0" />}
          </a>

          <a
            href={driveUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open My Google Drive"
            className={`flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors ${
              sidebarCollapsed ? 'justify-center' : 'justify-between gap-2'
            }`}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <FolderOpen className="h-3.5 w-3.5 text-sky-700 shrink-0" />
              {!sidebarCollapsed && <span className="truncate">Google Drive</span>}
            </span>
            {!sidebarCollapsed && <ExternalLink className="h-3 w-3 text-slate-400 shrink-0" />}
          </a>

          <div
            className={`pt-1 flex items-center gap-2 px-1 ${
              sidebarCollapsed ? 'justify-center' : 'justify-between'
            }`}
          >
            {!sidebarCollapsed && (
              <span className="text-[11px] text-slate-500 truncate">{settings.ownerEmail}</span>
            )}
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              aria-label="Sign out"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              {!sidebarCollapsed && <span>Sign out</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile & Tablet Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Clinic navigation menu"
        >
          <div
            className="fixed inset-0 bg-slate-900/45"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white h-full shadow-xl safe-pb">
            <div className="flex items-center justify-between px-4 h-14 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <ClinicLogo
                  logoDataUrl={settings.logoDataUrl}
                  clinicName={settings.clinicName}
                  size="sm"
                />
                <span className="text-sm font-bold text-slate-900 truncate">
                  {settings.clinicName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1" aria-label="Mobile drawer navigation">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center gap-3 min-h-[44px] rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-teal-50 text-teal-800 font-semibold'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${isActive ? 'text-teal-700' : 'text-slate-400'}`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="border-t border-slate-200 p-3 space-y-2 shrink-0">
              <PWAInstallButton variant="sidebar" />
              <a
                href={sheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between min-h-[40px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
              >
                <span className="inline-flex items-center gap-2">
                  <Table2 className="h-3.5 w-3.5 text-emerald-700" />
                  View Google Sheet
                </span>
                <ExternalLink className="h-3 w-3 text-slate-400" />
              </a>
              <a
                href={driveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between min-h-[40px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
              >
                <span className="inline-flex items-center gap-2">
                  <FolderOpen className="h-3.5 w-3.5 text-sky-700" />
                  Open Google Drive
                </span>
                <ExternalLink className="h-3 w-3 text-slate-400" />
              </a>
              <button
                type="button"
                onClick={onLogout}
                className="w-full flex items-center justify-center gap-2 min-h-[42px] rounded-lg border border-slate-200 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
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
        <header className="no-print sticky top-0 z-20 flex h-12 sm:h-14 items-center justify-between gap-2 sm:gap-3 border-b border-slate-200 bg-white/95 backdrop-blur-sm px-2.5 sm:px-6 lg:px-8 safe-pt">
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 shrink-0"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-sm sm:text-lg font-bold tracking-tight text-slate-900 truncate">
              {currentNav.label}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton variant="compact" />

            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              title="Refresh data from Google Sheets"
              aria-label={isRefreshing ? 'Syncing Google Sheets' : 'Sync Sheet'}
              className="inline-flex items-center justify-center gap-1.5 min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 bg-white px-2 sm:px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{isRefreshing ? 'Syncing...' : 'Sync Sheet'}</span>
            </button>

            <button
              type="button"
              onClick={onQuickBook}
              className="inline-flex items-center justify-center gap-1.5 min-h-[38px] rounded-lg bg-teal-600 px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-white hover:bg-teal-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span className="sm:hidden">Book</span>
              <span className="hidden sm:inline">Book Appointment</span>
            </button>
          </div>
        </header>

        <OfflineIndicator />

        <main className="flex-1 min-w-0 px-3 py-4 pb-20 sm:px-6 sm:py-5 lg:px-8 lg:pb-10 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Compact Mobile Bottom Navigation Bar */}
      <nav
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur-sm grid grid-cols-5 safe-pb"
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
              onClick={() => handleNavClick(id)}
              className={`flex flex-col items-center justify-center h-13 gap-0.5 text-[10px] font-medium transition-colors px-1 ${
                active ? 'text-teal-700 font-semibold' : 'text-slate-500'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate max-w-full">
                {item.id === 'prescriptions' ? 'Rx' : item.label}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="More clinic sections"
          className="flex flex-col items-center justify-center h-13 gap-0.5 text-[10px] font-medium text-slate-500 px-1"
        >
          <Menu className="h-4 w-4 shrink-0" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}

