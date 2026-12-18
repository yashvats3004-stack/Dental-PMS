import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Globe,
  Monitor,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { ClinicLogo } from './ClinicLogo';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface AppAccessChoiceModalProps {
  clinicName: string;
  logoDataUrl?: string;
}

export function AppAccessChoiceModal({ clinicName, logoDataUrl }: AppAccessChoiceModalProps) {
  const {
    isInstalled,
    platformGuide,
    canPromptNative,
    canShowIOSGuide,
    dismissed,
    promptToInstall,
    dismissPrompt,
  } = usePWAInstall();

  const [showInstructions, setShowInstructions] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [copied, setCopied] = useState(false);

  const open = !isInstalled && !dismissed;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dismissPrompt();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, dismissPrompt]);

  if (!open) {
    return null;
  }

  const handleInstallClick = async () => {
    if (canPromptNative) {
      setInstalling(true);
      try {
        const outcome = await promptToInstall();
        if (outcome === 'accepted') {
          dismissPrompt();
        } else if (outcome === 'unavailable') {
          setShowInstructions(true);
        }
      } finally {
        setInstalling(false);
      }
      return;
    }
    setShowInstructions(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-slate-900/50 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="access-choice-title"
    >
      <div className="w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92dvh] overflow-y-auto safe-pb">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <ClinicLogo logoDataUrl={logoDataUrl} clinicName={clinicName} size="sm" />
            <div className="min-w-0">
              <h2 id="access-choice-title" className="text-base font-bold text-slate-900 truncate">
                {showInstructions ? 'Install DentFlow App' : 'How would you like to use DentFlow?'}
              </h2>
              <p className="text-xs text-slate-500 truncate">{clinicName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissPrompt}
            aria-label="Continue in browser"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!showInstructions ? (
          <>
            <p className="text-xs text-slate-600 leading-relaxed">
              Your clinic data is synced and ready. You can continue using DentFlow PMS in this web
              browser or install it directly as an app on your Android phone, tablet, or computer.
            </p>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={installing}
                onClick={handleInstallClick}
                className="w-full flex items-center justify-between gap-3 rounded-xl border border-teal-600 bg-teal-600 px-4 py-3 text-left text-white hover:bg-teal-700 transition-colors disabled:opacity-60"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15">
                    <Smartphone className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">
                      {installing
                        ? 'Opening Installer...'
                        : canShowIOSGuide
                          ? 'Install App (iPhone / iPad)'
                          : 'Install App (Android / Desktop)'}
                    </span>
                    <span className="block text-[11px] text-teal-100">
                      {canPromptNative
                        ? 'One-tap install to your Home Screen in standalone mode'
                        : 'Open quick steps to add DentFlow to your Home Screen'}
                    </span>
                  </span>
                </span>
                <Download className="h-4 w-4 shrink-0" />
              </button>

              <button
                type="button"
                onClick={dismissPrompt}
                className="w-full flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left text-slate-900 hover:bg-slate-100 transition-colors"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-700">
                    <Globe className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">Continue in Browser</span>
                    <span className="block text-[11px] text-slate-500">
                      Use DentFlow PMS right here without installing
                    </span>
                  </span>
                </span>
              </button>
            </div>

            <p className="text-[11px] text-slate-500 text-center">
              You can install anytime later from the sidebar or Settings → Install DentFlow App.
            </p>
          </>
        ) : (
          <div className="space-y-3">
            {platformGuide === 'android-chromium' && (
              <ol className="space-y-2.5 text-xs text-slate-700">
                <li className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
                    1
                  </span>
                  <span>
                    In <strong className="text-slate-900">Google Chrome</strong> on Android, tap the{' '}
                    <strong className="text-slate-900">⋮</strong> menu in the top-right corner.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
                    2
                  </span>
                  <span>
                    Tap <strong className="text-slate-900">Add to Home screen</strong> →{' '}
                    <strong className="text-slate-900">Install app</strong> to install DentFlow on
                    your Android phone.
                  </span>
                </li>
              </ol>
            )}

            {platformGuide === 'ios' && (
              <ol className="space-y-2.5 text-xs text-slate-700">
                <li className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
                    1
                  </span>
                  <span>
                    Tap <strong className="text-slate-900">Share</strong>{' '}
                    <Share className="inline h-3.5 w-3.5 text-sky-600 align-text-bottom" /> in
                    Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
                    2
                  </span>
                  <span>
                    Tap <strong className="text-slate-900">Add to Home Screen</strong>{' '}
                    <PlusSquare className="inline h-3.5 w-3.5 text-slate-700 align-text-bottom" />{' '}
                    and confirm <strong className="text-slate-900">Add</strong>.
                  </span>
                </li>
              </ol>
            )}

            {platformGuide === 'desktop-chromium' && (
              <ol className="space-y-2.5 text-xs text-slate-700">
                <li className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
                    1
                  </span>
                  <span>
                    Click the <strong className="text-slate-900">Install</strong> icon{' '}
                    <Monitor className="inline h-3.5 w-3.5 text-teal-700 align-text-bottom" /> on
                    the right side of your Chrome/Edge address bar (or menu → Install DentFlow PMS).
                  </span>
                </li>
              </ol>
            )}

            {platformGuide === 'macos-safari' && (
              <ol className="space-y-2.5 text-xs text-slate-700">
                <li className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
                    1
                  </span>
                  <span>
                    In Safari, choose <strong className="text-slate-900">File → Add to Dock…</strong>{' '}
                    or open this link in Chrome/Edge.
                  </span>
                </li>
              </ol>
            )}

            {platformGuide === 'unsupported' && (
              <div className="space-y-2.5 text-xs text-slate-700">
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-950">
                  Open this link in <strong>Google Chrome</strong> on Android/Desktop or{' '}
                  <strong>Safari</strong> on iPhone/iPad to install DentFlow PMS as an app.
                </p>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600" />
                      <span>App Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 text-slate-600" />
                      <span>Copy App Link</span>
                    </>
                  )}
                </button>
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowInstructions(false)}
                className="flex-1 min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Back
              </button>
              <button
                type="button"
                onClick={dismissPrompt}
                className="flex-1 min-h-[42px] rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
              >
                Continue in Browser
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
