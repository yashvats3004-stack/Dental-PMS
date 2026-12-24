import React from 'react';
import {
  ArrowRight,
  CalendarClock,
  CreditCard,
  FolderOpen,
  Pill,
  Receipt,
  ShieldCheck,
  Smile,
  Stethoscope,
  Table2,
  Users,
} from 'lucide-react';
import { ClinicLogo } from './ClinicLogo';

interface LandingPageProps {
  onNavigate: (path: string) => void;
}

export function LandingPage({ onNavigate }: LandingPageProps) {

  const handleRouteClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <div className="min-h-[100dvh] bg-[#0B0D10] text-[#F5F5F2] flex flex-col">
      {/* Top Bar: Strict 3-zone contract */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0D10]/96 safe-pt">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single-line brand wordmark */}
          <a
            href="/"
            onClick={(e) => handleRouteClick(e, '/')}
            className="font-display text-lg font-bold tracking-[0.06em] text-[#F5F5F2] whitespace-nowrap shrink-0"
          >
            DENTFLOW
          </a>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#A6ADB7]"
            aria-label="Primary navigation"
          >
            <a
              href="#features"
              className="hover:text-[#F5F5F2] transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#google-integration"
              className="hover:text-[#F5F5F2] transition-colors whitespace-nowrap shrink-0"
            >
              Architecture
            </a>
            <a
              href="/privacy-policy"
              className="hover:text-[#F5F5F2] transition-colors whitespace-nowrap shrink-0"
            >
              Privacy
            </a>
            <a
              href="/terms"
              className="hover:text-[#F5F5F2] transition-colors whitespace-nowrap shrink-0"
            >
              Terms
            </a>
            <a
              href="/login"
              onClick={(e) => handleRouteClick(e, '/login')}
              className="hover:text-[#F5F5F2] transition-colors whitespace-nowrap shrink-0"
            >
              Sign in
            </a>
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            <a
              href="/login"
              onClick={(e) => handleRouteClick(e, '/login')}
              className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[#D6B46A] px-4 py-2 text-sm font-semibold text-[#0B0D10] hover:bg-[#E8CC8D] transition-colors whitespace-nowrap shrink-0"
            >
              Open Workspace
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Split Section */}
        <section className="relative overflow-hidden">
          <div
            className="pointer-events-none absolute -top-24 right-[-120px] h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(214,180,106,0.09)_0%,transparent_70%)]"
            aria-hidden="true"
          />
          <div className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-22">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                <div className="flex items-center gap-3">
                  <ClinicLogo size="md" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold tracking-wide text-[#D6B46A]">
                      Designed by Dentists, for Dentists.
                    </p>
                    <p className="text-[11px] text-[#A6ADB7]">
                      Dental Clinic Management Software
                    </p>
                  </div>
                </div>

                <h1 className="font-display text-[clamp(2.15rem,4.1vw,3.4rem)] font-bold leading-[1.08] tracking-[-0.025em] text-[#F5F5F2]">
                  Modern clinical precision, owned inside your Google Drive
                </h1>

                <p className="text-base sm:text-[17px] leading-relaxed text-[#A6ADB7] max-w-xl">
                  DentFlow unites patient records, scheduling, FDI dental charts, prescriptions,
                  treatment tracking, billing, and practice analytics in a refined workspace backed
                  directly by your own Google Drive and Google Sheets.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href="/login"
                    onClick={(e) => handleRouteClick(e, '/login')}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#D6B46A] px-6 py-3 text-sm font-semibold text-[#0B0D10] hover:bg-[#E8CC8D] shadow-[0_6px_24px_rgba(214,180,106,0.18)] transition-all whitespace-nowrap shrink-0"
                  >
                    <span>Get Started</span>
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </a>
                  <a
                    href="/login"
                    onClick={(e) => handleRouteClick(e, '/login')}
                    className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-white/14 bg-[#171C22] px-6 py-3 text-sm font-semibold text-[#F5F5F2] hover:bg-[#1D242C] hover:border-white/24 transition-colors whitespace-nowrap shrink-0"
                  >
                    Continue with Google
                  </a>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#A6ADB7] pt-1">
                  <span>Google Sign-In</span>
                  <span aria-hidden="true" className="text-white/25">·</span>
                  <span>Private clinic Drive storage</span>
                  <span aria-hidden="true" className="text-white/25">·</span>
                  <span>Desktop, tablet &amp; mobile PWA</span>
                </div>
              </div>

              <div className="lg:col-span-6 flex">
                <div className="relative w-full rounded-2xl border border-white/[0.1] bg-gradient-to-br from-[#171C22] via-[#12161B] to-[#0E1216] p-6 sm:p-7 shadow-[0_18px_40px_rgba(0,0,0,0.45)] flex flex-col justify-between gap-6">
                  <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-5">
                    <div>
                      <p className="font-display text-lg font-bold tracking-[0.04em] text-[#F5F5F2]">
                        DENTFLOW
                      </p>
                      <p className="mt-1 text-xs font-medium text-[#D6B46A]">
                        Designed by Dentists, for Dentists.
                      </p>
                    </div>
                    <span className="rounded-lg border border-[#D6B46A]/30 bg-[#D6B46A]/10 px-2.5 py-1 text-[11px] font-medium text-[#E8CC8D] whitespace-nowrap shrink-0">
                      Private
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {[
                      {
                        icon: Users,
                        title: 'Patients & History',
                        detail: 'Profiles, medical notes, search, and bulk import',
                        accent: 'text-[#D6B46A]',
                      },
                      {
                        icon: CalendarClock,
                        title: 'Scheduling & Reminders',
                        detail: 'Time slots, walk-ins, WhatsApp, call & SMS',
                        accent: 'text-[#38A8A0]',
                      },
                      {
                        icon: Smile,
                        title: 'FDI Chart & Prescriptions',
                        detail: 'Adult & primary teeth, post-op guides, A4 PDFs',
                        accent: 'text-[#38A8A0]',
                      },
                      {
                        icon: CreditCard,
                        title: 'Billing & Ledger',
                        detail: 'Invoices, partial payments, dues & receipts',
                        accent: 'text-[#D6B46A]',
                      },
                    ].map((item) => {
                      const Icon = item.icon;
                      return (
                        <div
                          key={item.title}
                          className="rounded-xl border border-white/[0.07] bg-[#0B0D10]/55 p-4 space-y-1.5"
                        >
                          <div className={`flex items-center gap-2 ${item.accent}`}>
                            <Icon className="h-4 w-4 shrink-0" />
                            <h2 className="text-xs font-semibold text-[#F5F5F2]">
                              {item.title}
                            </h2>
                          </div>
                          <p className="text-xs leading-relaxed text-[#A6ADB7]">
                            {item.detail}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="rounded-xl border border-white/[0.07] bg-[#0B0D10]/55 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#C7CDD6]">
                      Dental Clinic Management Software
                    </span>
                    <span className="text-[#8E96A4]">
                      Private Google Drive &amp; Sheets storage
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Clinical & Operational Capabilities */}
        <section
          id="features"
          className="border-t border-white/[0.07] bg-[#12161B] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2.5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F5F2]">
                Engineered around daily dental clinic workflows
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-[#A6ADB7]">
                Every clinical and financial module reads and writes directly to your own Google
                Spreadsheet tabs so records remain transparent, inspectable, and portable.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <article className="md:col-span-2 rounded-2xl border border-white/[0.08] bg-[#171C22] p-6 sm:p-7 space-y-3 hover:border-[#D6B46A]/35 transition-colors">
                <div className="flex items-center gap-2.5 text-[#D6B46A]">
                  <Users className="h-5 w-5 shrink-0" />
                  <span className="text-xs font-semibold">01. Front Desk &amp; Scheduling</span>
                </div>
                <h3 className="font-display text-lg font-bold text-[#F5F5F2]">
                  Patient profiles, walk-in appointments, and follow-ups
                </h3>
                <p className="text-sm leading-relaxed text-[#A6ADB7] max-w-2xl">
                  Register new and existing patients with demographics, chief complaints, medical
                  history, and referral notes. Schedule visits using customizable clinic time slots,
                  track appointment statuses from Scheduled to Completed, and stay ahead of overdue,
                  today, and upcoming patient follow-ups.
                </p>
              </article>

              <article className="rounded-2xl border border-white/[0.08] bg-[#171C22] p-6 sm:p-7 space-y-3 hover:border-[#38A8A0]/40 transition-colors">
                <div className="flex items-center gap-2.5 text-[#38A8A0]">
                  <Smile className="h-5 w-5 shrink-0" />
                  <span className="text-xs font-semibold">02. Clinical Charting</span>
                </div>
                <h3 className="font-display text-lg font-bold text-[#F5F5F2]">
                  Interactive FDI dental chart
                </h3>
                <p className="text-sm leading-relaxed text-[#A6ADB7]">
                  Record tooth conditions, surfaces, and diagnoses across permanent, primary, and
                  mixed dentition with an append-only per-patient chart history.
                </p>
              </article>

              <article className="rounded-2xl border border-white/[0.08] bg-[#171C22] p-6 sm:p-7 space-y-3 hover:border-[#38A8A0]/40 transition-colors">
                <div className="flex items-center gap-2.5 text-[#38A8A0]">
                  <Pill className="h-5 w-5 shrink-0" />
                  <span className="text-xs font-semibold">03. Prescriptions</span>
                </div>
                <h3 className="font-display text-lg font-bold text-[#F5F5F2]">
                  Tooth-wise plans &amp; A4 PDFs
                </h3>
                <p className="text-sm leading-relaxed text-[#A6ADB7]">
                  Create prescriptions with medications, multi-visit treatment plans, safety checks,
                  and post-operative instructions. Preview, print, download PDF, or share via
                  WhatsApp and email.
                </p>
              </article>

              <article className="md:col-span-2 rounded-2xl border border-white/[0.08] bg-[#171C22] p-6 sm:p-7 space-y-3 hover:border-[#D6B46A]/35 transition-colors">
                <div className="flex items-center gap-2.5 text-[#D6B46A]">
                  <CreditCard className="h-5 w-5 shrink-0" />
                  <span className="text-xs font-semibold">04. Billing &amp; Clinic Finance</span>
                </div>
                <h3 className="font-display text-lg font-bold text-[#F5F5F2]">
                  Invoices, partial payments, expenses, and analytics
                </h3>
                <p className="text-sm leading-relaxed text-[#A6ADB7] max-w-2xl">
                  Generate itemized invoices with optional clinic-configured tax settings and custom
                  prefixes. Track partial or full payments across multiple modes, monitor clinic
                  expenses, and review daily, monthly, and procedure-wise collection reports.
                </p>
              </article>

              <article className="rounded-2xl border border-white/[0.08] bg-[#171C22] p-6 sm:p-7 space-y-3 hover:border-[#D6B46A]/35 transition-colors">
                <div className="flex items-center gap-2.5 text-[#D6B46A]">
                  <Stethoscope className="h-5 w-5 shrink-0" />
                  <span className="text-xs font-semibold">05. Treatment Master</span>
                </div>
                <h3 className="font-display text-lg font-bold text-[#F5F5F2]">
                  Procedure catalog &amp; visits
                </h3>
                <p className="text-sm leading-relaxed text-[#A6ADB7]">
                  Maintain your clinic’s standardized procedures and fee schedule to accelerate
                  booking, multi-visit RCT tracking, and invoicing.
                </p>
              </article>

              <article className="rounded-2xl border border-white/[0.08] bg-[#171C22] p-6 sm:p-7 space-y-3 hover:border-[#38A8A0]/40 transition-colors">
                <div className="flex items-center gap-2.5 text-[#38A8A0]">
                  <Receipt className="h-5 w-5 shrink-0" />
                  <span className="text-xs font-semibold">06. Backups &amp; Audit Trail</span>
                </div>
                <h3 className="font-display text-lg font-bold text-[#F5F5F2]">
                  Drive snapshots &amp; audit log
                </h3>
                <p className="text-sm leading-relaxed text-[#A6ADB7]">
                  Save encrypted clinic backups in your Google Drive folder, restore safely with an
                  automatic snapshot, and review timestamped activity in your audit history.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* How Google Integration Works */}
        <section
          id="google-integration"
          className="cv-auto mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
        >
          <div className="max-w-2xl space-y-2.5">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F5F2]">
              Private by architecture
            </h2>
            <p className="text-sm sm:text-base leading-relaxed text-[#A6ADB7]">
              DentFlow connects directly to your Google account so your clinical database and backup
              folders remain strictly inside your own Google Drive.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-8 border-t border-white/[0.08] pt-8">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F5F5F2]">
                <ShieldCheck className="h-4 w-4 text-[#D6B46A] shrink-0" />
                <span>01. Sign in with Google</span>
              </div>
              <p className="text-sm leading-relaxed text-[#A6ADB7]">
                Sign in securely with your clinic’s Google account. DentFlow never asks for or
                stores your Google password or private patient records on shared browser storage.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F5F5F2]">
                <FolderOpen className="h-4 w-4 text-[#38A8A0] shrink-0" />
                <span>02. Drive folder organization</span>
              </div>
              <p className="text-sm leading-relaxed text-[#A6ADB7]">
                DentFlow creates and manages only its own{' '}
                <span className="font-medium text-[#F5F5F2]">Dental PMS</span> folders for patient
                documents, images, invoices, and backups—never unrelated personal files.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F5F5F2]">
                <Table2 className="h-4 w-4 text-[#D6B46A] shrink-0" />
                <span>03. Your own Google Sheet</span>
              </div>
              <p className="text-sm leading-relaxed text-[#A6ADB7]">
                Choose an existing spreadsheet or create a new one during setup, keeping every
                patient and billing record under your clinic’s direct ownership.
              </p>
            </div>
          </div>
        </section>

        {/* Action Band */}
        <section className="border-t border-white/[0.08] bg-[#12161B] py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-8">
            <div className="max-w-xl space-y-2.5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F5F2]">
                Ready to elevate your clinic workspace?
              </h2>
              <p className="text-sm sm:text-base text-[#A6ADB7] leading-relaxed">
                Sign in with your Google account to open your existing clinic spreadsheet or run the
                first-time setup wizard. Review our practices anytime in the{' '}
                <a
                  href="/privacy-policy"
                  className="text-[#D6B46A] underline underline-offset-4 hover:text-[#E8CC8D]"
                >
                  Privacy Policy
                </a>{' '}
                and{' '}
                <a
                  href="/terms"
                  className="text-[#D6B46A] underline underline-offset-4 hover:text-[#E8CC8D]"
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
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#D6B46A] px-6 py-3 text-sm font-semibold text-[#0B0D10] hover:bg-[#E8CC8D] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Open Workspace</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </a>
              <a
                href="/login"
                onClick={(e) => handleRouteClick(e, '/login')}
                className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-white/14 bg-[#171C22] px-6 py-3 text-sm font-semibold text-[#F5F5F2] hover:bg-[#1D242C] transition-colors whitespace-nowrap shrink-0"
              >
                Sign in
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/[0.08] bg-[#0B0D10]">
        <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 footer-badge-safe">
          <div className="space-y-1">
            <p className="font-display text-sm font-bold tracking-[0.06em] text-[#F5F5F2]">
              DENTFLOW
            </p>
            <p className="text-xs text-[#A6ADB7]">
              Dental Clinic Management Software · Designed by Dentists, for Dentists. ·{' '}
              <a
                href="mailto:oracledentalunit@gmail.com"
                className="text-[#C7CDD6] hover:text-[#D6B46A] underline-offset-2 hover:underline"
              >
                oracledentalunit@gmail.com
              </a>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#A6ADB7]">
            <a href="#features" className="hover:text-[#F5F5F2] whitespace-nowrap">
              Features
            </a>
            <a
              href="/login"
              onClick={(e) => handleRouteClick(e, '/login')}
              className="hover:text-[#F5F5F2] whitespace-nowrap"
            >
              Sign in
            </a>
            <a href="/privacy-policy" className="hover:text-[#F5F5F2] whitespace-nowrap">
              Privacy Policy
            </a>
            <a href="/terms" className="hover:text-[#F5F5F2] whitespace-nowrap">
              Terms &amp; Conditions
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
