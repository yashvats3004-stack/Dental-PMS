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
      className="no-print fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-[#142B3C]/45 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="access-choice-title"
    >
      <div className="w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-[#E5DFD3] bg-[#FFFEFB] p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92dvh] overflow-y-auto safe-pb">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <ClinicLogo logoDataUrl={logoDataUrl} clinicName={clinicName} size="sm" />
            <div className="min-w-0">
              <h2 id="access-choice-title" className="text-base font-bold text-[#172B3A] truncate">
                {showInstructions ? 'Install DentFlow App' : 'How would you like to use DentFlow?'}
              </h2>
              <p className="text-xs text-[#68747C] truncate">{clinicName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissPrompt}
            aria-label="Continue in browser"
            className="rounded-lg p-1.5 text-[#68747C] hover:bg-[#F4F0E7] hover:text-[#3C4D58] shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!showInstructions ? (
          <>
            <p className="text-xs text-[#68747C] leading-relaxed">
              Your clinic data is synced and ready. You can continue using DentFlow PMS in this web
              browser or install it directly as an app on your Android phone, tablet, or computer.
            </p>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={installing}
                onClick={handleInstallClick}
                className="w-full flex items-center justify-between gap-3 rounded-xl border border-[#C6A46A]/65 bg-[#142B3C] px-4 py-3 text-left text-[#FFFEFB] hover:bg-[#203D50] transition-colors disabled:opacity-60"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FFFEFB]/15">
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
                className="w-full flex items-center justify-between gap-3 rounded-xl border border-[#E5DFD3] bg-[#EFECE4] px-4 py-3 text-left text-[#172B3A] hover:bg-[#F4F0E7] transition-colors"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FFFEFB] border border-[#E5DFD3] text-[#3C4D58]">
                    <Globe className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">Continue in Browser</span>
                    <span className="block text-[11px] text-[#68747C]">
                      Use DentFlow PMS right here without installing
                    </span>
                  </span>
                </span>
              </button>
            </div>

            <p className="text-[11px] text-[#68747C] text-center">
              You can install anytime later from the sidebar or Settings → Install DentFlow App.
            </p>
          </>
        ) : (
          <div className="space-y-3">
            {platformGuide === 'android-chromium' && (
              <ol className="space-y-2.5 text-xs text-[#3C4D58]">
                <li className="flex items-start gap-2.5 rounded-xl border border-[#E5DFD3] bg-[#EFECE4] p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#142B3C] text-[11px] font-bold text-[#FFFEFB]">
                    1
                  </span>
                  <span>
                    In <strong className="text-[#172B3A]">Google Chrome</strong> on Android, tap the{' '}
                    <strong className="text-[#172B3A]">⋮</strong> menu in the top-right corner.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 rounded-xl border border-[#E5DFD3] bg-[#EFECE4] p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#142B3C] text-[11px] font-bold text-[#FFFEFB]">
                    2
                  </span>
                  <span>
                    Tap <strong className="text-[#172B3A]">Add to Home screen</strong> →{' '}
                    <strong className="text-[#172B3A]">Install app</strong> to install DentFlow on
                    your Android phone.
                  </span>
                </li>
              </ol>
            )}

            {platformGuide === 'ios' && (
              <ol className="space-y-2.5 text-xs text-[#3C4D58]">
                <li className="flex items-start gap-2.5 rounded-xl border border-[#E5DFD3] bg-[#EFECE4] p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#142B3C] text-[11px] font-bold text-[#FFFEFB]">
                    1
                  </span>
                  <span>
                    Tap <strong className="text-[#172B3A]">Share</strong>{' '}
                    <Share className="inline h-3.5 w-3.5 text-[#2A7D75] align-text-bottom" /> in
                    Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 rounded-xl border border-[#E5DFD3] bg-[#EFECE4] p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#142B3C] text-[11px] font-bold text-[#FFFEFB]">
                    2
                  </span>
                  <span>
                    Tap <strong className="text-[#172B3A]">Add to Home Screen</strong>{' '}
                    <PlusSquare className="inline h-3.5 w-3.5 text-[#3C4D58] align-text-bottom" />{' '}
                    and confirm <strong className="text-[#172B3A]">Add</strong>.
                  </span>
                </li>
              </ol>
            )}

            {platformGuide === 'desktop-chromium' && (
              <ol className="space-y-2.5 text-xs text-[#3C4D58]">
                <li className="flex items-start gap-2.5 rounded-xl border border-[#E5DFD3] bg-[#EFECE4] p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#142B3C] text-[11px] font-bold text-[#FFFEFB]">
                    1
                  </span>
                  <span>
                    Click the <strong className="text-[#172B3A]">Install</strong> icon{' '}
                    <Monitor className="inline h-3.5 w-3.5 text-[#9B7B42] align-text-bottom" /> on
                    the right side of your Chrome/Edge address bar (or menu → Install DentFlow PMS).
                  </span>
                </li>
              </ol>
            )}

            {platformGuide === 'macos-safari' && (
              <ol className="space-y-2.5 text-xs text-[#3C4D58]">
                <li className="flex items-start gap-2.5 rounded-xl border border-[#E5DFD3] bg-[#EFECE4] p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#142B3C] text-[11px] font-bold text-[#FFFEFB]">
                    1
                  </span>
                  <span>
                    In Safari, choose <strong className="text-[#172B3A]">File → Add to Dock…</strong>{' '}
                    or open this link in Chrome/Edge.
                  </span>
                </li>
              </ol>
            )}

            {platformGuide === 'unsupported' && (
              <div className="space-y-2.5 text-xs text-[#3C4D58]">
                <p className="rounded-xl border border-[#B98742]/30 bg-[#B98742]/12 p-3 text-[#8C6328]">
                  Open this link in <strong>Google Chrome</strong> on Android/Desktop or{' '}
                  <strong>Safari</strong> on iPhone/iPad to install DentFlow PMS as an app.
                </p>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#DDD5C7] bg-[#FFFEFB] px-4 py-2 text-xs font-semibold text-[#253A4A] hover:bg-[#EFECE4]"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-[#247A63]" />
                      <span>App Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 text-[#68747C]" />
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
                className="flex-1 min-h-[42px] rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] px-4 py-2 text-xs font-semibold text-[#3C4D58] hover:bg-[#EFECE4]"
              >
                Back
              </button>
              <button
                type="button"
                onClick={dismissPrompt}
                className="flex-1 min-h-[42px] rounded-[15px] bg-[#142B3C] shadow-[0_6px_18px_rgba(20,43,60,0.18)] border border-[#E8D6B3]/25 px-4 py-2 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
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
