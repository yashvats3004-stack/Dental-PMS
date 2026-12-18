import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'compact' | 'card';
  collapsed?: boolean;
}

export function PWAInstallButton({
  variant = 'sidebar',
  collapsed = false,
}: PWAInstallButtonProps) {
  const {
    isInstalled,
    canPromptNative,
    canShowIOSGuide,
    canOfferInstall,
    promptToInstall,
  } = usePWAInstall();
  const [showIOSModal, setShowIOSModal] = useState(false);

  useEffect(() => {
    if (!showIOSModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowIOSModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showIOSModal]);

  const handleInstallClick = async () => {
    if (canPromptNative) {
      await promptToInstall();
    } else if (canShowIOSGuide) {
      setShowIOSModal(true);
    }
  };

  if (variant === 'card') {
    return (
      <>
        <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Install DentFlow App (PWA)</h3>
              <p className="text-xs text-slate-600 mt-0.5">
                {isInstalled
                  ? 'DentFlow PMS is running in standalone app mode on this device.'
                  : canPromptNative
                    ? 'Install DentFlow PMS on your desktop or Android home screen for full-screen standalone access.'
                    : canShowIOSGuide
                      ? 'Add DentFlow PMS to your iPhone or iPad Home Screen via Safari for an app-like experience.'
                      : 'Open DentFlow in Chrome, Edge, or iOS Safari to install it as a standalone clinic app.'}
              </p>
            </div>
          </div>
          {isInstalled ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 shrink-0 self-start sm:self-center">
              <CheckCircle2 className="h-4 w-4" />
              Installed
            </span>
          ) : canOfferInstall ? (
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 transition-colors shrink-0 self-start sm:self-center"
            >
              <Download className="h-4 w-4" />
              <span>{canShowIOSGuide ? 'iPhone / iPad Install Steps' : 'Install App'}</span>
            </button>
          ) : null}
        </div>
        {showIOSModal && <IOSInstallGuideModal onClose={() => setShowIOSModal(false)} />}
      </>
    );
  }

  if (isInstalled || !canOfferInstall) {
    return null;
  }

  if (variant === 'compact') {
    return (
      <>
        <button
          type="button"
          onClick={handleInstallClick}
          title={canShowIOSGuide ? 'Add to Home Screen on iOS' : 'Install DentFlow App'}
          aria-label="Install DentFlow App"
          className="inline-flex items-center justify-center gap-1.5 min-h-[38px] rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 transition-colors whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden md:inline">Install App</span>
        </button>
        {showIOSModal && <IOSInstallGuideModal onClose={() => setShowIOSModal(false)} />}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        title={canShowIOSGuide ? 'Add to Home Screen on iOS' : 'Install DentFlow App'}
        className={`w-full flex items-center rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 transition-colors ${
          collapsed ? 'justify-center' : 'justify-between gap-2'
        }`}
      >
        <span className="inline-flex items-center gap-2 truncate">
          <Download className="h-3.5 w-3.5 text-teal-700 shrink-0" />
          {!collapsed && <span className="truncate">Install DentFlow App</span>}
        </span>
      </button>
      {showIOSModal && <IOSInstallGuideModal onClose={() => setShowIOSModal(false)} />}
    </>
  );
}

function IOSInstallGuideModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="no-print fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-900/55 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-install-title"
    >
      <div className="w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="ios-install-title" className="text-base font-bold text-slate-900">
              Install DentFlow on iPhone / iPad
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Add DentFlow PMS to your Home Screen for full-screen clinic access.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close installation instructions"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <ol className="space-y-3 text-xs text-slate-700">
          <li className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
              1
            </span>
            <div className="leading-relaxed">
              Tap the <strong className="text-slate-900">Share</strong> button{' '}
              <Share className="inline h-3.5 w-3.5 text-sky-600 align-text-bottom mx-0.5" /> in the
              Safari toolbar.
            </div>
          </li>
          <li className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
              2
            </span>
            <div className="leading-relaxed">
              Scroll down and tap <strong className="text-slate-900">Add to Home Screen</strong>{' '}
              <PlusSquare className="inline h-3.5 w-3.5 text-slate-700 align-text-bottom mx-0.5" />.
            </div>
          </li>
          <li className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
              3
            </span>
            <div className="leading-relaxed">
              Tap <strong className="text-slate-900">Add</strong> in the top-right corner to launch
              DentFlow PMS as a standalone app.
            </div>
          </li>
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 transition-colors"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
