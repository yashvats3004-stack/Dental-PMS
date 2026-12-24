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
  onSignIn: (forceConsent?: boolean) => void;
  isSigningIn: boolean;
  errorMessage?: string | null;
  needsDriveRetry?: boolean;
  signedInEmail?: string | null;
  onNavigate?: (path: string) => void;
}

export function LoginScreen({
  onSignIn,
  isSigningIn,
  errorMessage,
  needsDriveRetry,
  signedInEmail,
  onNavigate,
}: LoginScreenProps) {
  const handleHomeClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!onNavigate || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate('/');
  };

  return (
    <div className="min-h-screen bg-[#F4F8FA] flex flex-col justify-between">
      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left column: Clear value proposition & Drive privacy explanation */}
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ClinicLogo size="md" />
                <span className="text-lg font-bold tracking-tight text-slate-900">DentFlow PMS</span>
              </div>
              <a
                href="/"
                onClick={handleHomeClick}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-teal-700 transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to home
              </a>
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
                Dental practice management stored inside your own Google Drive
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                Manage patients, walk-in appointments, FDI permanent and primary dental charts,
                follow-ups, billing, and clinic backups—with complete data ownership in your own
                Google Spreadsheet.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-900">
                  <HardDrive className="h-4 w-4 text-teal-600 shrink-0" />
                  <span>Why Google Drive access?</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Creates and organizes your clinic’s own{' '}
                  <span className="font-mono text-slate-800">Dental PMS</span> folders for patient
                  documents, dental images, invoices, and JSON backups. Only files created by this
                  app are accessed.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-900">
                  <Table2 className="h-4 w-4 text-sky-600 shrink-0" />
                  <span>Single-file Google Picker access</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Stores your clinic’s database in your own spreadsheet using only the non-sensitive{' '}
                  <span className="font-mono text-slate-800">drive.file</span> permission—select an
                  existing sheet via Google Picker or let setup create a new one.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 pt-1">
              <span className="inline-flex items-center gap-1.5">
                <FolderLock className="h-3.5 w-3.5 text-teal-600" />
                Isolated per Google account
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
                No passwords or tokens in browser storage
              </span>
            </div>
          </div>

          {/* Right column: Clean Google Sign-In card */}
          <div className="lg:col-span-5 flex flex-col justify-center">
            <div className="rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 shadow-sm">
              <h2 className="text-xl font-bold text-slate-900">Sign in to your clinic</h2>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                Use your clinic’s Google account. DentFlow PMS requests only minimum-scope file
                access (<span className="font-mono text-xs">drive.file</span>) for the spreadsheet
                and folders you create or pick.
              </p>

              {signedInEmail && !needsDriveRetry && (
                <div className="mt-4 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-900">
                  Re-authenticate <span className="font-semibold">{signedInEmail}</span> to reconnect
                  your secure session.
                </div>
              )}

              {errorMessage && (
                <div
                  className="mt-5 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 space-y-2"
                  role="alert"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                    <p className="leading-relaxed">{errorMessage}</p>
                  </div>
                  {needsDriveRetry && (
                    <button
                      type="button"
                      onClick={() => onSignIn(true)}
                      disabled={isSigningIn}
                      className="inline-flex items-center gap-1.5 rounded-md bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 transition-colors"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Retry Google Drive Authorization
                    </button>
                  )}
                </div>
              )}

              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => onSignIn(Boolean(needsDriveRetry))}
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
                      {isSigningIn ? 'Connecting to Google...' : 'Continue with Google'}
                    </span>
                  </div>
                </button>
              </div>

              <div className="mt-6 border-t border-slate-100 pt-5 space-y-2 text-xs text-slate-500">
                <p className="font-medium text-slate-700">What happens after sign-in:</p>
                <ol className="list-decimal list-inside space-y-1">
                  <li>Your verified Google email is detected automatically.</li>
                  <li>Existing clinics load their saved Google Sheet immediately.</li>
                  <li>New clinics complete a 1-minute setup wizard to create their folders.</li>
                </ol>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="py-5 px-4 text-center text-xs text-slate-500 space-y-1.5">
        <p>DentFlow PMS · Clinic data stays in your own Google Drive &amp; Google Sheets</p>
        <nav
          aria-label="Legal and support links"
          className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1"
        >
          <a href="/" onClick={handleHomeClick} className="hover:text-teal-700 hover:underline">
            Home
          </a>
          <span aria-hidden="true">·</span>
          <a href="/privacy-policy" className="hover:text-teal-700 hover:underline">
            Privacy Policy
          </a>
          <span aria-hidden="true">·</span>
          <a href="/terms" className="hover:text-teal-700 hover:underline">
            Terms &amp; Conditions
          </a>
          <span aria-hidden="true">·</span>
          <a
            href="mailto:oracledentalunit@gmail.com"
            className="hover:text-teal-700 hover:underline"
          >
            oracledentalunit@gmail.com
          </a>
        </nav>
      </footer>
    </div>
  );
}
