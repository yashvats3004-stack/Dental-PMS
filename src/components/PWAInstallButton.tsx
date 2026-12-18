import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Monitor,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { type InstallPlatformGuide, usePWAInstall } from '../hooks/usePWAInstall';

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
    platformGuide,
    canPromptNative,
    canShowIOSGuide,
    promptToInstall,
  } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  useEffect(() => {
    if (!showGuideModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowGuideModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuideModal]);

  const handleInstallClick = async () => {
    if (canPromptNative) {
      const outcome = await promptToInstall();
      if (outcome === 'unavailable') {
        setShowGuideModal(true);
      }
      return;
    }
    setShowGuideModal(true);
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
                  ? 'DentFlow PMS is already installed and running in standalone app mode on this device.'
                  : canPromptNative
                    ? 'Install DentFlow PMS directly onto your desktop or Android home screen for full-screen standalone access.'
                    : canShowIOSGuide
                      ? 'Add DentFlow PMS to your iPhone or iPad Home Screen via Safari for an app-like experience.'
                      : platformGuide === 'macos-safari'
                        ? 'Add DentFlow PMS to your macOS Dock from Safari for standalone clinic access.'
                        : 'View step-by-step instructions to install DentFlow PMS on your browser or open it in Chrome, Edge, or Safari.'}
              </p>
            </div>
          </div>
          {isInstalled ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 shrink-0 self-start sm:self-center">
              <CheckCircle2 className="h-4 w-4" />
              Installed
            </span>
          ) : (
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 transition-colors shrink-0 self-start sm:self-center"
            >
              <Download className="h-4 w-4" />
              <span>
                {canPromptNative
                  ? 'Install App'
                  : canShowIOSGuide
                    ? 'iPhone / iPad Install Steps'
                    : 'Install App'}
              </span>
            </button>
          )}
        </div>
        {showGuideModal && (
          <InstallGuideModal
            platformGuide={platformGuide}
            onClose={() => setShowGuideModal(false)}
          />
        )}
      </>
    );
  }

  // Hide sidebar and header buttons when already running in installed standalone mode
  if (isInstalled) {
    return null;
  }

  const buttonLabel = platformGuide === 'unsupported' ? 'Install Guide' : 'Install App';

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
          <span className="hidden md:inline">{buttonLabel}</span>
        </button>
        {showGuideModal && (
          <InstallGuideModal
            platformGuide={platformGuide}
            onClose={() => setShowGuideModal(false)}
          />
        )}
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
      {showGuideModal && (
        <InstallGuideModal
          platformGuide={platformGuide}
          onClose={() => setShowGuideModal(false)}
        />
      )}
    </>
  );
}

function InstallGuideModal({
  platformGuide,
  onClose,
}: {
  platformGuide: InstallPlatformGuide;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const title =
    platformGuide === 'ios'
      ? 'Install DentFlow on iPhone / iPad'
      : platformGuide === 'macos-safari'
        ? 'Install DentFlow on MacBook (Safari)'
        : platformGuide === 'android-chromium'
          ? 'Install DentFlow on Android'
          : platformGuide === 'desktop-chromium'
            ? 'Install DentFlow on Desktop'
            : 'Install DentFlow PMS';

  const subtitle =
    platformGuide === 'ios'
      ? 'Add DentFlow PMS to your Home Screen via Safari for full-screen standalone access.'
      : platformGuide === 'macos-safari'
        ? 'Pin DentFlow PMS directly into your macOS Dock using Safari.'
        : platformGuide === 'unsupported'
          ? 'This browser does not support direct PWA installation. Open DentFlow in a supported browser below.'
          : 'Install DentFlow PMS as a standalone app from your browser menu or address bar.';

  return (
    <div
      className="no-print fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-900/55 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-title"
    >
      <div className="w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto safe-pb">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="pwa-install-title" className="text-base font-bold text-slate-900">
              {title}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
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

        {platformGuide === 'ios' && (
          <ol className="space-y-3 text-xs text-slate-700">
            <li className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
                1
              </span>
              <div className="leading-relaxed">
                Open this page in <strong className="text-slate-900">Safari</strong> and tap the{' '}
                <strong className="text-slate-900">Share</strong> button{' '}
                <Share className="inline h-3.5 w-3.5 text-sky-600 align-text-bottom mx-0.5" /> in the
                toolbar.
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
                DentFlow PMS in standalone mode.
              </div>
            </li>
          </ol>
        )}

        {platformGuide === 'macos-safari' && (
          <ol className="space-y-3 text-xs text-slate-700">
            <li className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
                1
              </span>
              <div className="leading-relaxed">
                In Safari on macOS Sonoma or newer, click <strong className="text-slate-900">File</strong>{' '}
                in the top menu bar (or click the <strong className="text-slate-900">Share</strong> icon{' '}
                <Share className="inline h-3.5 w-3.5 text-sky-600 align-text-bottom mx-0.5" />).
              </div>
            </li>
            <li className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
                2
              </span>
              <div className="leading-relaxed">
                Select <strong className="text-slate-900">Add to Dock...</strong> and confirm{' '}
                <strong className="text-slate-900">Add</strong>.
              </div>
            </li>
            <li className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
                3
              </span>
              <div className="leading-relaxed">
                On older macOS versions, open this link in{' '}
                <strong className="text-slate-900">Google Chrome</strong> or{' '}
                <strong className="text-slate-900">Microsoft Edge</strong> to install DentFlow PMS.
              </div>
            </li>
          </ol>
        )}

        {platformGuide === 'desktop-chromium' && (
          <ol className="space-y-3 text-xs text-slate-700">
            <li className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
                1
              </span>
              <div className="leading-relaxed">
                Click the <strong className="text-slate-900">Install</strong> icon{' '}
                <Monitor className="inline h-3.5 w-3.5 text-teal-700 align-text-bottom mx-0.5" /> on the
                right side of your Chrome or Edge address bar.
              </div>
            </li>
            <li className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
                2
              </span>
              <div className="leading-relaxed">
                Or open the browser menu (<strong className="text-slate-900">⋮</strong> /{' '}
                <strong className="text-slate-900">⋯</strong>) →{' '}
                <strong className="text-slate-900">Cast, save, and share / Apps</strong> →{' '}
                <strong className="text-slate-900">Install DentFlow PMS</strong>.
              </div>
            </li>
          </ol>
        )}

        {platformGuide === 'android-chromium' && (
          <ol className="space-y-3 text-xs text-slate-700">
            <li className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
                1
              </span>
              <div className="leading-relaxed">
                Tap the <strong className="text-slate-900">⋮</strong> menu in the top-right corner of
                Chrome on Android.
              </div>
            </li>
            <li className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
                2
              </span>
              <div className="leading-relaxed">
                Tap <strong className="text-slate-900">Add to Home screen</strong> →{' '}
                <strong className="text-slate-900">Install</strong>.
              </div>
            </li>
          </ol>
        )}

        {platformGuide === 'unsupported' && (
          <div className="space-y-3 text-xs text-slate-700">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-amber-950 leading-relaxed">
              Your current browser does not natively install standalone web apps. Open DentFlow PMS in{' '}
              <strong>Google Chrome</strong>, <strong>Microsoft Edge</strong>, or{' '}
              <strong>Apple Safari</strong> (iOS / macOS Sonoma+) to install it as an app.
            </div>
            <button
              type="button"
              onClick={handleCopyUrl}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  <span>App Link Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-slate-600" />
                  <span>Copy App URL to Open in Chrome / Safari</span>
                </>
              )}
            </button>
          </div>
        )}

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
