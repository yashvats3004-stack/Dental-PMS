import React from 'react';
import {
  AlertCircle,
  ArrowLeft,
  FolderLock,
  HardDrive,
  RefreshCw,
  ShieldCheck,
  Table2,
} from 'lucide-react';
import { ClinicLogo } from './ClinicLogo';

interface LoginScreenProps {
  onSignIn: (forceConsent?: boolean, loginHint?: string | null) => void;
  isSigningIn: boolean;
  errorMessage?: string | null;
  needsDriveRetry?: boolean;
  signedInEmail?: string | null;
  signedInName?: string | null;
  onSwitchAccount?: () => void;
  onNavigate?: (path: string) => void;
}

export function LoginScreen({
  onSignIn,
  isSigningIn,
  errorMessage,
  needsDriveRetry,
  signedInEmail,
  signedInName,
  onSwitchAccount,
  onNavigate,
}: LoginScreenProps) {
  const handleHomeClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!onNavigate || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate('/');
  };

  return (
    <div className="min-h-[100dvh] df-pearl-canvas text-[#172B3A] flex flex-col justify-between safe-pt relative overflow-x-clip">
      {/* Delicate Champagne Flowing Wave Motif */}
      <svg
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 w-full h-[260px] opacity-55"
        viewBox="0 0 1440 260"
        preserveAspectRatio="none"
      >
        <path
          d="M0,96 C320,176 620,24 1020,112 C1210,154 1340,126 1440,86 L1440,0 L0,0 Z"
          fill="#EFECE4"
          fillOpacity="0.65"
        />
        <path
          d="M0,120 C360,204 720,44 1120,136 C1280,172 1370,148 1440,122"
          fill="none"
          stroke="#C6A46A"
          strokeOpacity="0.26"
          strokeWidth="1.25"
        />
      </svg>

      <main className="relative flex-1 flex items-center justify-center px-4 py-8 sm:px-6 lg:px-8">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left column */}
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ClinicLogo size="md" />
                <div>
                  <span className="block font-display text-lg font-bold tracking-[0.06em] text-[#142B3C] leading-tight">
                    DENTFLOW
                  </span>
                  <span className="block text-[11px] font-semibold text-[#9B7B42] leading-tight">
                    Designed by Dentists, for Dentists.
                  </span>
                </div>
              </div>
              <a
                href="/"
                onClick={handleHomeClick}
                className="inline-flex items-center gap-1.5 min-h-[38px] text-xs font-semibold text-[#68747C] hover:text-[#142B3C] transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to home
              </a>
            </div>

            <div className="space-y-3">
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#142B3C] leading-[1.12]">
                Your dental practice workspace, isolated inside your own Google Drive
              </h1>
              <p className="text-base text-[#68747C] leading-relaxed max-w-xl">
                Manage patients, scheduling, FDI permanent and primary dental charts, prescriptions,
                billing, and clinic backups—with complete ownership inside your Google Spreadsheet.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] p-4 shadow-[0_2px_10px_rgba(20,43,60,0.04)]">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#142B3C]">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E8D6B3]/45 text-[#9B7B42] shrink-0">
                    <HardDrive className="h-4 w-4" />
                  </span>
                  <span>Why Google Drive access?</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#68747C]">
                  Organizes your clinic’s{' '}
                  <span className="font-semibold text-[#172B3A]">Dental PMS</span> folders for patient
                  documents, images, invoices, and backups. Only files created or chosen by this
                  app are accessed.
                </p>
              </div>

              <div className="rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] p-4 shadow-[0_2px_10px_rgba(20,43,60,0.04)]">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#142B3C]">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#247A63]/10 text-[#247A63] shrink-0">
                    <Table2 className="h-4 w-4" />
                  </span>
                  <span>Choose your spreadsheet</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#68747C]">
                  Connect directly to the clinic spreadsheet you create during setup or select an
                  existing one from your Google Drive.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#68747C] pt-1">
              <span className="inline-flex items-center gap-1.5">
                <FolderLock className="h-3.5 w-3.5 text-[#C6A46A]" />
                Isolated per Google account
              </span>
              <span aria-hidden="true" className="text-[#CFC6B6]">·</span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#247A63]" />
                Your Google password is never stored
              </span>
            </div>
          </div>

          {/* Right column: Elevated Porcelain Sign-In Card */}
          <div className="lg:col-span-5 flex flex-col justify-center">
            <div className="rounded-[24px] df-hero-surface p-7 sm:p-8 shadow-[0_20px_50px_rgba(20,43,60,0.09),0_4px_12px_rgba(20,43,60,0.04)]">
              <div className="h-[2px] w-12 rounded-full bg-gradient-to-r from-[#C6A46A] to-[#E8D6B3] mb-5" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold text-[#142B3C]">
                Sign in to your clinic
              </h2>
              <p className="mt-1.5 text-sm text-[#68747C] leading-relaxed">
                Use your clinic’s Google account. DentFlow only accesses the clinic spreadsheet and
                folders you create or select.
              </p>

              {signedInEmail && !needsDriveRetry && (
                <div className="mt-4 rounded-[16px] border border-[#C6A46A]/45 bg-[#E8D6B3]/30 px-4 py-3 text-xs text-[#172B3A] space-y-1">
                  <p className="font-bold text-[#142B3C]">
                    Welcome back{signedInName ? `, ${signedInName}` : ''}
                  </p>
                  <p className="text-[#4B5861] leading-relaxed">
                    Your DentFlow login (<span className="font-semibold text-[#142B3C]">{signedInEmail}</span>) is
                    restored. Tap below to refresh your secure Google Drive connection and open your
                    clinic spreadsheet.
                  </p>
                </div>
              )}

              {errorMessage && (
                <div
                  className="mt-5 rounded-[16px] border border-[#B94D4D]/30 bg-[#B94D4D]/8 p-3.5 text-xs text-[#8D3434] space-y-2.5"
                  role="alert"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#B94D4D]" />
                    <p className="leading-relaxed">{errorMessage}</p>
                  </div>
                  {needsDriveRetry && (
                    <button
                      type="button"
                      onClick={() => onSignIn(true)}
                      disabled={isSigningIn}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[12px] bg-[#B94D4D] px-3.5 py-1.5 text-xs font-semibold text-[#FFFEFB] hover:bg-[#A34242] transition-colors cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Retry Google Drive Authorization
                    </button>
                  )}
                </div>
              )}

              <div className="mt-6 space-y-2.5">
                <button
                  type="button"
                  onClick={() => onSignIn(Boolean(needsDriveRetry), signedInEmail)}
                  disabled={isSigningIn}
                  className="gsi-material-button"
                >
                  <div className="gsi-material-button-content-wrapper">
                    <div className="gsi-material-button-icon">
                      <svg
                        version="1.1"
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 48 48"
                        style={{ display: 'block' }}
                      >
                        <path
                          fill="#EA4335"
                          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                        />
                        <path
                          fill="#4285F4"
                          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                        />
                        <path
                          fill="#34A853"
                          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l7.98 6.19C6.51 42.62 14.62 48 24 48z"
                        />
                        <path fill="none" d="M0 0h48v48H0z" />
                      </svg>
                    </div>
                    <span className="gsi-material-button-contents">
                      {isSigningIn
                        ? 'Connecting to Google...'
                        : signedInEmail && !needsDriveRetry
                        ? 'Continue to My Clinic'
                        : 'Continue with Google'}
                    </span>
                  </div>
                </button>
                {signedInEmail && !needsDriveRetry && onSwitchAccount && (
                  <button
                    type="button"
                    disabled={isSigningIn}
                    onClick={onSwitchAccount}
                    className="df-btn-secondary w-full min-h-[44px] px-3 py-2 text-xs"
                  >
                    Use a different Google account
                  </button>
                )}
              </div>

              <div className="mt-6 border-t border-[#E5DFD3] pt-5 space-y-2 text-xs text-[#68747C]">
                <p className="font-semibold text-[#142B3C]">What happens after sign-in:</p>
                <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                  <li>Your verified Google account is detected automatically.</li>
                  <li>Existing clinics load their saved Google Sheet immediately.</li>
                  <li>New clinics complete a 1-minute setup wizard to initialize Drive.</li>
                </ol>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative pt-5 px-4 text-center text-xs text-[#68747C] space-y-1.5 footer-badge-safe">
        <p>DENTFLOW · Dental Clinic Management Software · Designed by Dentists, for Dentists.</p>
        <nav
          aria-label="Legal and support links"
          className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1"
        >
          <a href="/" onClick={handleHomeClick} className="hover:text-[#142B3C] hover:underline">
            Home
          </a>
          <span aria-hidden="true" className="text-[#CFC6B6]">·</span>
          <a href="/privacy-policy" className="hover:text-[#142B3C] hover:underline">
            Privacy Policy
          </a>
          <span aria-hidden="true" className="text-[#CFC6B6]">·</span>
          <a href="/terms" className="hover:text-[#142B3C] hover:underline">
            Terms &amp; Conditions
          </a>
          <span aria-hidden="true" className="text-[#CFC6B6]">·</span>
          <a
            href="mailto:oracledentalunit@gmail.com"
            className="hover:text-[#142B3C] hover:underline"
          >
            oracledentalunit@gmail.com
          </a>
        </nav>
      </footer>
    </div>
  );
}
