import React, { useState } from 'react';
import {
  ArrowRight,
  CreditCard,
  FolderOpen,
  Pill,
  Receipt,
  ShieldCheck,
  Smile,
  Sparkles,
  Stethoscope,
  Table2,
  Users,
} from 'lucide-react';
import clinicHeroImg from '../assets/images/dentflow_clinic_hero_1797877579918.jpg';
import { ClinicLogo } from './ClinicLogo';

interface LandingPageProps {
  onNavigate: (path: string) => void;
}

export function LandingPage({ onNavigate }: LandingPageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const handleRouteClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* Top Bar: Clean 3-zone contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm safe-pt">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Brand wordmark */}
          <a
            href="/"
            onClick={(e) => handleRouteClick(e, '/')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            DentFlow PMS
          </a>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
            aria-label="Primary navigation"
          >
            <a
              href="#features"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#google-integration"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="/privacy-policy"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Terms
            </a>
            <a
              href="/login"
              onClick={(e) => handleRouteClick(e, '/login')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Login
            </a>
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            <a
              href="/login"
              onClick={(e) => handleRouteClick(e, '/login')}
              className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 transition-colors whitespace-nowrap shrink-0"
            >
              Get Started
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Split Section */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="flex items-center gap-3">
                <ClinicLogo size="md" />
                <span className="text-sm font-medium text-slate-600">
                  Dental Practice Management Software
                </span>
              </div>

              <h1 className="text-[clamp(2.15rem,4vw,3.35rem)] font-bold leading-[1.1] tracking-tight text-slate-900">
                Manage your dental clinic inside your own Google Drive
              </h1>

              <p className="text-base sm:text-lg leading-relaxed text-slate-600 max-w-xl">
                DentFlow PMS helps dentists and dental clinics run patient records, appointments,
                FDI dental charts, prescriptions, treatment plans, billing, and financial reports—
                with clinic data stored directly in your authenticated Google Drive and Google
                Sheets.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="/login"
                  onClick={(e) => handleRouteClick(e, '/login')}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-teal-600 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-700 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Get Started</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </a>
                <a
                  href="/login"
                  onClick={(e) => handleRouteClick(e, '/login')}
                  className="inline-flex min-h-[46px] items-center justify-center rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  Login with Google
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 pt-1">
                <span>Google Sign-In</span>
                <span aria-hidden="true">·</span>
                <span>12-tab Google Sheet per clinic</span>
                <span aria-hidden="true">·</span>
                <span>Desktop, tablet &amp; mobile web app</span>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 aspect-[4/3] lg:aspect-auto lg:min-h-[380px]">
                {!heroImgFailed ? (
                  <img
                    src={clinicHeroImg}
                    alt="Sunlit modern dental clinic consultation desk and operatory"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-50 to-teal-50 p-8 text-center">
                    <ClinicLogo size="lg" />
                    <p className="mt-4 text-base font-semibold text-slate-900">DentFlow PMS</p>
                    <p className="mt-1 text-xs text-slate-600">
                      Patient records, charting, prescriptions, and billing
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Core Clinical & Operational Capabilities (Asymmetric Bento Grid) */}
        <section
          id="features"
          className="border-t border-slate-200 bg-slate-50/70 py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2.5">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Built around daily dental clinic workflows
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-slate-600">
                Every module in DentFlow PMS reads and writes directly to your clinic’s own Google
                Spreadsheet tabs so records remain organized, inspectable, and portable.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <article className="md:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 space-y-3">
                <div className="flex items-center gap-2.5 text-teal-700">
                  <Users className="h-5 w-5 shrink-0" />
                  <span className="text-xs font-semibold">01. Front Desk &amp; Scheduling</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  Patient profiles, walk-in appointments, and follow-ups
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 max-w-2xl">
                  Register new and existing patients with demographics, chief complaints, medical
                  history, and referral notes. Schedule visits using customizable clinic time slots,
                  track appointment statuses from Scheduled to Completed, and manage overdue, today,
                  and upcoming patient follow-ups.
                </p>
              </article>

              <article className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 space-y-3">
                <div className="flex items-center gap-2.5 text-teal-700">
                  <Smile className="h-5 w-5 shrink-0" />
                  <span className="text-xs font-semibold">02. Clinical Charting</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">Interactive FDI dental chart</h3>
                <p className="text-sm leading-relaxed text-slate-600">
                  Record tooth conditions, surfaces, and diagnoses across permanent, primary, and
                  mixed dentition with an append-only per-patient chart history.
                </p>
              </article>

              <article className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 space-y-3">
                <div className="flex items-center gap-2.5 text-teal-700">
                  <Pill className="h-5 w-5 shrink-0" />
                  <span className="text-xs font-semibold">03. Prescriptions</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  Tooth-wise plans &amp; A4 PDFs
                </h3>
                <p className="text-sm leading-relaxed text-slate-600">
                  Create prescriptions with medications, tooth-wise treatment plans, local safety
                  checks, and post-operative instructions. Preview, print, download PDF, or share
                  via WhatsApp on supported devices.
                </p>
              </article>

              <article className="md:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 space-y-3">
                <div className="flex items-center gap-2.5 text-teal-700">
                  <CreditCard className="h-5 w-5 shrink-0" />
                  <span className="text-xs font-semibold">04. Billing &amp; Clinic Finance</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  Invoices, partial payments, expenses, and reports
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 max-w-2xl">
                  Generate itemized invoices with optional clinic-configured GST/tax settings and
                  customizable invoice prefixes. Record partial or full payments across Cash, UPI,
                  Card, or Bank Transfer, track clinic expenses (lab, salary, rent, materials), and
                  review daily, monthly, and treatment-wise collection reports.
                </p>
              </article>

              <article className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 space-y-3">
                <div className="flex items-center gap-2.5 text-teal-700">
                  <Stethoscope className="h-5 w-5 shrink-0" />
                  <span className="text-xs font-semibold">05. Treatment Master</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  Procedure catalog &amp; records
                </h3>
                <p className="text-sm leading-relaxed text-slate-600">
                  Maintain your clinic’s list of dental procedures and default charges to speed up
                  appointment booking, treatment entry, and billing.
                </p>
              </article>

              <article className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 space-y-3">
                <div className="flex items-center gap-2.5 text-teal-700">
                  <Receipt className="h-5 w-5 shrink-0" />
                  <span className="text-xs font-semibold">06. Backups &amp; Audit Trail</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  Drive snapshots &amp; audit log
                </h3>
                <p className="text-sm leading-relaxed text-slate-600">
                  Save JSON backups in your clinic’s Google Drive folder, restore with an automatic
                  pre-restore safety snapshot, and review timestamped changes in the AuditLog tab.
                </p>
              </article>

              <article className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 space-y-3">
                <div className="flex items-center gap-2.5 text-teal-700">
                  <Sparkles className="h-5 w-5 shrink-0" />
                  <span className="text-xs font-semibold">07. Optional AI Support</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  Opt-in AI Dental Assistant
                </h3>
                <p className="text-sm leading-relaxed text-slate-600">
                  When enabled and consented by the clinic, sends de-identified clinical text for
                  decision-support drafts only. All core workflows operate without AI enabled.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* How Google Login & Google Drive/Sheets Integration Works */}
        <section id="google-integration" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-2xl space-y-2.5">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              How Google integration works
            </h2>
            <p className="text-sm sm:text-base leading-relaxed text-slate-600">
              DentFlow PMS connects to your Google account so your clinic spreadsheet and backup
              folders remain inside your own Google Drive.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-8 border-t border-slate-200 pt-8">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-teal-600 shrink-0" />
                <span>01. Sign in with Google</span>
              </div>
              <p className="text-sm leading-relaxed text-slate-600">
                Authenticate using Firebase Authentication and your clinic’s Google account. OAuth
                access tokens stay in active browser memory and are not written to{' '}
                <span className="font-mono text-xs text-slate-800">localStorage</span> or{' '}
                <span className="font-mono text-xs text-slate-800">sessionStorage</span>.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <FolderOpen className="h-4 w-4 text-teal-600 shrink-0" />
                <span>02. Drive folder organization</span>
              </div>
              <p className="text-sm leading-relaxed text-slate-600">
                Using the <span className="font-mono text-xs text-slate-800">drive.file</span>{' '}
                scope, DentFlow PMS creates and manages only its own{' '}
                <span className="font-mono text-xs text-slate-800">Dental PMS</span> folders for
                patient documents, dental images, invoices, and JSON backups.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Table2 className="h-4 w-4 text-teal-600 shrink-0" />
                <span>03. 12-tab Google Spreadsheet</span>
              </div>
              <p className="text-sm leading-relaxed text-slate-600">
                Using the <span className="font-mono text-xs text-slate-800">spreadsheets</span>{' '}
                scope, clinic records are stored in 12 structured tabs inside your Google Drive,
                verified for account ownership before every backend read or write.
              </p>
            </div>
          </div>
        </section>

        {/* Transparency & Action Section */}
        <section className="border-t border-slate-200 bg-slate-900 text-white py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-8">
            <div className="max-w-xl space-y-2.5">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Ready to open your clinic workspace?
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Sign in with your Google account to load your existing clinic spreadsheet or run the
                first-time clinic setup wizard. Review our data practices anytime in the{' '}
                <a
                  href="/privacy-policy"
                  className="text-teal-300 underline underline-offset-4 hover:text-teal-200"
                >
                  Privacy Policy
                </a>{' '}
                and{' '}
                <a
                  href="/terms"
                  className="text-teal-300 underline underline-offset-4 hover:text-teal-200"
                >
                  Terms &amp; Conditions
                </a>
                .
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <a
                href="/login"
                onClick={(e) => handleRouteClick(e, '/login')}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-teal-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-teal-400 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </a>
              <a
                href="/login"
                onClick={(e) => handleRouteClick(e, '/login')}
                className="inline-flex min-h-[46px] items-center justify-center rounded-lg border border-slate-600 px-6 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                Login
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <p className="text-sm font-bold text-slate-900">DentFlow PMS</p>
            <p className="text-xs text-slate-500">
              Dental Practice Management Software ·{' '}
              <a
                href="mailto:oracledentalunit@gmail.com"
                className="text-slate-600 hover:text-slate-900 underline-offset-2 hover:underline"
              >
                oracledentalunit@gmail.com
              </a>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-600">
            <a href="#features" className="hover:text-slate-900 whitespace-nowrap">
              Features
            </a>
            <a
              href="/login"
              onClick={(e) => handleRouteClick(e, '/login')}
              className="hover:text-slate-900 whitespace-nowrap"
            >
              Login
            </a>
            <a href="/privacy-policy" className="hover:text-slate-900 whitespace-nowrap">
              Privacy Policy
            </a>
            <a href="/terms" className="hover:text-slate-900 whitespace-nowrap">
              Terms &amp; Conditions
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
