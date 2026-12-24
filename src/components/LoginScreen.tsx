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
    <div className="min-h-[100dvh] bg-[#0B0D10] text-[#F5F5F2] flex flex-col justify-between safe-pt relative overflow-x-clip">
      <div
        className="pointer-events-none absolute top-[-140px] left-1/2 -translate-x-1/2 h-[420px] w-[760px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(214,180,106,0.08)_0%,transparent_70%)]"
        aria-hidden="true"
      />
      <main className="relative flex-1 flex items-center justify-center px-4 py-8 sm:px-6 lg:px-8">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left column */}
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ClinicLogo size="md" />
                <div>
                  <span className="block font-display text-lg font-bold tracking-[0.06em] text-[#F5F5F2] leading-tight">
                    DENTFLOW
                  </span>
                  <span className="block text-[11px] font-medium text-[#D6B46A] leading-tight">
                    Designed by Dentists, for Dentists.
                  </span>
                </div>
              </div>
              <a
                href="/"
                onClick={handleHomeClick}
                className="inline-flex items-center gap-1.5 min-h-[38px] text-xs font-medium text-[#A6ADB7] hover:text-[#D6B46A] transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to home
              </a>
            </div>

            <div className="space-y-3">
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F5F2] leading-[1.12]">
                Your dental practice workspace, isolated inside your own Google Drive
              </h1>
              <p className="text-base text-[#A6ADB7] leading-relaxed max-w-xl">
                Manage patients, scheduling, FDI permanent and primary dental charts, prescriptions,
                billing, and clinic backups—with complete ownership inside your Google Spreadsheet.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="rounded-2xl border border-white/[0.08] bg-[#171C22] p-4">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#F5F5F2]">
                  <HardDrive className="h-4 w-4 text-[#D6B46A] shrink-0" />
                  <span>Why Google Drive access?</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#A6ADB7]">
                  Organizes your clinic’s{' '}
                  <span className="font-medium text-[#F5F5F2]">Dental PMS</span> folders for patient
                  documents, images, invoices, and backups. Only files created or chosen by this
                  app are accessed.
                </p>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#171C22] p-4">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#F5F5F2]">
                  <Table2 className="h-4 w-4 text-[#38A8A0] shrink-0" />
                  <span>Choose your spreadsheet</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#A6ADB7]">
                  Connect directly to the clinic spreadsheet you create during setup or select an
                  existing one from your Google Drive.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#A6ADB7] pt-1">
              <span className="inline-flex items-center gap-1.5">
                <FolderLock className="h-3.5 w-3.5 text-[#D6B46A]" />
                Isolated per Google account
              </span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#38A8A0]" />
                Your Google password is never stored
              </span>
            </div>
          </div>

          {/* Right column: Elevated Sign-In Card */}
          <div className="lg:col-span-5 flex flex-col justify-center">
            <div className="rounded-2xl border border-white/[0.1] bg-[#171C22] p-7 sm:p-8 shadow-[0_18px_40px_rgba(0,0,0,0.45)]">
              <h2 className="font-display text-xl font-bold text-[#F5F5F2]">
                Sign in to your clinic
              </h2>
              <p className="mt-1.5 text-sm text-[#A6ADB7] leading-relaxed">
                Use your clinic’s Google account. DentFlow only accesses the clinic spreadsheet and
                folders you create or select.
              </p>

              {signedInEmail && !needsDriveRetry && (
                <div className="mt-4 rounded-xl border border-[#D6B46A]/35 bg-[#D6B46A]/[0.08] px-3.5 py-3 text-xs text-[#F5F5F2] space-y-1">
                  <p className="font-semibold text-[#E8CC8D]">
                    Welcome back{signedInName ? `, ${signedInName}` : ''}
                  </p>
                  <p className="text-[#C7CDD6] leading-relaxed">
                    Your DentFlow login (<span className="font-semibold text-[#F5F5F2]">{signedInEmail}</span>) is
                    restored. Tap below to refresh your secure Google Drive connection and open your
                    clinic spreadsheet.
                  </p>
                </div>
              )}

              {errorMessage && (
                <div
                  className="mt-5 rounded-xl border border-[#E36B6B]/35 bg-[#E36B6B]/10 p-3.5 text-xs text-[#F3A5A5] space-y-2.5"
                  role="alert"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#E36B6B]" />
                    <p className="leading-relaxed">{errorMessage}</p>
                  </div>
                  {needsDriveRetry && (
                    <button
                      type="button"
                      onClick={() => onSignIn(true)}
                      disabled={isSigningIn}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#E36B6B] px-3 py-1.5 text-xs font-semibold text-[#0B0D10] hover:bg-[#EE8585] transition-colors"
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
                    className="w-full min-h-[44px] rounded-xl border border-white/12 bg-[#1D242C] px-3 py-2 text-xs font-medium text-[#C7CDD6] hover:bg-[#252E38] hover:text-[#F5F5F2] transition-colors"
                  >
                    Use a different Google account
                  </button>
                )}
              </div>

              <div className="mt-6 border-t border-white/[0.08] pt-5 space-y-2 text-xs text-[#A6ADB7]">
                <p className="font-semibold text-[#F5F5F2]">What happens after sign-in:</p>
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

      <footer className="relative pt-5 px-4 text-center text-xs text-[#A6ADB7] space-y-1.5 footer-badge-safe">
        <p>DENTFLOW · Dental Clinic Management Software · Designed by Dentists, for Dentists.</p>
        <nav
          aria-label="Legal and support links"
          className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1"
        >
          <a href="/" onClick={handleHomeClick} className="hover:text-[#D6B46A] hover:underline">
            Home
          </a>
          <span aria-hidden="true" className="text-white/25">·</span>
          <a href="/privacy-policy" className="hover:text-[#D6B46A] hover:underline">
            Privacy Policy
          </a>
          <span aria-hidden="true" className="text-white/25">·</span>
          <a href="/terms" className="hover:text-[#D6B46A] hover:underline">
            Terms &amp; Conditions
          </a>
          <span aria-hidden="true" className="text-white/25">·</span>
          <a
            href="mailto:oracledentalunit@gmail.com"
            className="hover:text-[#D6B46A] hover:underline"
          >
            oracledentalunit@gmail.com
          </a>
        </nav>
      </footer>
    </div>
  );
}
