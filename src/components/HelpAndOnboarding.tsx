import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  HelpCircle,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  getAvailableFeatures,
  getFeatureHelp,
  getTourSteps,
  type FeatureHelpEntry,
} from '../lib/featureRegistry';
import type { NavSection } from '../types/pms';

interface OnboardingTourModalProps {
  open: boolean;
  onFinish: () => void;
  onNavigate?: (section: NavSection) => void;
}

export function OnboardingTourModal({
  open,
  onFinish,
  onNavigate,
}: OnboardingTourModalProps) {
  const steps = useMemo(() => getTourSteps(), []);
  const [stepIndex, setStepIndex] = useState<number>(-1); // -1 = welcome screen

  if (!open) return null;

  const isWelcome = stepIndex < 0;
  const activeStep: FeatureHelpEntry | null =
    !isWelcome && steps[stepIndex] ? steps[stepIndex] : null;
  const isLast = stepIndex >= steps.length - 1;

  const handleClose = () => {
    setStepIndex(-1);
    onFinish();
  };

  const handleNext = () => {
    if (isLast) {
      handleClose();
      return;
    }
    const next = stepIndex + 1;
    setStepIndex(next);
    if (steps[next]) onNavigate?.(steps[next].navSection);
  };

  const handlePrev = () => {
    const prev = Math.max(0, stepIndex - 1);
    setStepIndex(prev);
    if (steps[prev]) onNavigate?.(steps[prev].navSection);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B3C]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dentflow-tour-title"
    >
      <div className="w-full max-w-md rounded-[24px] border border-[#E5DFD3] bg-[#FFFEFB] p-6 shadow-[0_24px_60px_rgba(20,43,60,0.24)] space-y-5">
        {isWelcome ? (
          <>
            <div className="flex items-start justify-between gap-3">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#142B3C] text-[#E8D6B3]">
                <Sparkles className="h-5 w-5" />
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close welcome dialog"
                className="rounded-lg p-1.5 text-[#68747C] hover:bg-[#EFECE4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2">
              <h2
                id="dentflow-tour-title"
                className="font-display text-xl font-bold text-[#142B3C] leading-snug"
              >
                Welcome to DENTFLOW – Designed by Dentists, for Dentists.
              </h2>
              <p className="text-sm text-[#68747C] leading-relaxed">
                Take a quick 1-minute tour of the everyday tools—from booking and one-visit
                payments to fast prescriptions—or jump straight into your clinic.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setStepIndex(0);
                  if (steps[0]) onNavigate?.(steps[0].navSection);
                }}
                className="df-btn-primary flex-1 min-h-[44px] px-4 py-2 text-sm"
              >
                <Compass className="h-4 w-4 text-[#E8D6B3]" />
                Start Tour
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="df-btn-secondary flex-1 min-h-[44px] px-4 py-2 text-sm"
              >
                Skip for Now
              </button>
            </div>
          </>
        ) : (
          activeStep && (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#9B7B42]">
                    Step {stepIndex + 1} of {steps.length}
                  </p>
                  <h2
                    id="dentflow-tour-title"
                    className="mt-0.5 font-display text-lg font-bold text-[#142B3C]"
                  >
                    {activeStep.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Skip tour"
                  className="text-xs font-semibold text-[#68747C] hover:text-[#142B3C] px-2 py-1"
                >
                  Skip
                </button>
              </div>

              <div className="h-1.5 w-full rounded-full bg-[#EFECE4] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#C6A46A] transition-all"
                  style={{ width: `${Math.round(((stepIndex + 1) / steps.length) * 100)}%` }}
                />
              </div>

              <p className="text-sm text-[#4B5861] leading-relaxed">
                {activeStep.description}
              </p>

              <ul className="space-y-2 rounded-xl border border-[#E5DFD3] bg-[#FAF8F3] p-3.5 text-xs text-[#253A4A]">
                {activeStep.instructions.map((line, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#247A63] shrink-0 mt-0.5" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={stepIndex === 0}
                  className="df-btn-secondary min-h-[40px] px-3.5 py-1.5 text-xs disabled:opacity-40"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Previous
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="df-btn-primary min-h-[40px] px-4 py-1.5 text-xs"
                >
                  <span>{isLast ? 'Finish' : 'Next'}</span>
                  {!isLast && <ArrowRight className="h-3.5 w-3.5 text-[#E8D6B3]" />}
                </button>
              </div>
            </>
          )
        )}
      </div>
    </div>
  );
}

interface ContextualHelpDrawerProps {
  open: boolean;
  activeSection: NavSection;
  onClose: () => void;
  onOpenFullGuide: () => void;
  onRestartTour: () => void;
}

export function ContextualHelpDrawer({
  open,
  activeSection,
  onClose,
  onOpenFullGuide,
  onRestartTour,
}: ContextualHelpDrawerProps) {
  if (!open) return null;

  const entry = getFeatureHelp(activeSection);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-end bg-[#142B3C]/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contextual-help-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-sm sm:h-full max-h-[85dvh] overflow-y-auto rounded-t-[24px] sm:rounded-none sm:rounded-l-[24px] border-t sm:border-t-0 sm:border-l border-[#E5DFD3] bg-[#FFFEFB] p-5 shadow-[0_20px_50px_rgba(20,43,60,0.22)] flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3 border-b border-[#EFECE4] pb-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#E8D6B3]/45 text-[#8F6F36]">
              <HelpCircle className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#9B7B42]">
                Screen Help
              </p>
              <h2
                id="contextual-help-title"
                className="font-display text-base font-bold text-[#142B3C]"
              >
                {entry.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close help panel"
            className="rounded-lg p-1.5 text-[#68747C] hover:bg-[#EFECE4]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-sm text-[#4B5861] leading-relaxed">{entry.description}</p>

        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#142B3C]">
            How to use this screen
          </h3>
          <ul className="space-y-2 rounded-xl border border-[#E5DFD3] bg-[#FAF8F3] p-3.5 text-xs text-[#253A4A]">
            {entry.instructions.map((line, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#247A63] shrink-0 mt-0.5" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>

        {entry.relatedActions.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[#142B3C]">
              Quick actions here
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {entry.relatedActions.map((action) => (
                <span
                  key={action}
                  className="rounded-lg border border-[#E5DFD3] bg-[#F7F5F0] px-2.5 py-1 text-[11px] font-medium text-[#3C4D58]"
                >
                  {action}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="mt-auto pt-3 border-t border-[#EFECE4] flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenFullGuide();
            }}
            className="df-btn-secondary min-h-[40px] w-full justify-center px-3 py-2 text-xs"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#142B3C]" />
            Open Full Help & Guide
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onRestartTour();
            }}
            className="df-btn-primary min-h-[40px] w-full justify-center px-3 py-2 text-xs"
          >
            <Compass className="h-3.5 w-3.5 text-[#E8D6B3]" />
            Restart Welcome Tour
          </button>
        </div>
      </div>
    </div>
  );
}

interface FullHelpGuidePanelProps {
  onRestartTour?: () => void;
}

export function FullHelpGuidePanel({ onRestartTour }: FullHelpGuidePanelProps) {
  const [query, setQuery] = useState('');
  const features = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = getAvailableFeatures();
    if (!q) return list;
    return list.filter(
      (f) =>
        f.title.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q) ||
        f.instructions.some((line) => line.toLowerCase().includes(q))
    );
  }, [query]);

  return (
    <section className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#EFECE4] pb-4">
        <div>
          <h3 className="text-base font-bold text-[#172B3A]">Help & Guide</h3>
          <p className="text-xs text-[#68747C] mt-0.5">
            DENTFLOW — Designed by Dentists, for Dentists. Every active screen guide in one place.
          </p>
        </div>
        {onRestartTour && (
          <button
            type="button"
            onClick={onRestartTour}
            className="df-btn-primary min-h-[40px] px-4 py-2 text-xs shrink-0"
          >
            <Compass className="h-3.5 w-3.5 text-[#E8D6B3]" />
            Restart Tour
          </button>
        )}
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#68747C]" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search help topics (e.g., prescription, PT ID, payment)..."
          className="w-full min-h-[42px] rounded-xl border border-[#E5DFD3] bg-[#FAF8F3] pl-9 pr-3 py-2 text-sm text-[#172B3A]"
        />
      </div>

      {features.length === 0 ? (
        <p className="text-xs text-[#68747C] py-4">No help topics matched your search.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {features.map((entry) => (
            <div
              key={entry.id}
              className="rounded-xl border border-[#E5DFD3] bg-[#FAF8F3] p-4 space-y-2"
            >
              <h4 className="text-sm font-bold text-[#142B3C]">{entry.title}</h4>
              <p className="text-xs text-[#4B5861] leading-relaxed">{entry.description}</p>
              <ul className="space-y-1.5 pt-1 text-[11px] text-[#253A4A]">
                {entry.instructions.map((line, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <CheckCircle2 className="h-3 w-3 text-[#247A63] shrink-0 mt-0.5" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
