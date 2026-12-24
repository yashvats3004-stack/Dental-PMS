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
        <div className="rounded-2xl border border-white/[0.08] bg-[#171C22] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D6B46A]/12 border border-[#D6B46A]/25 text-[#D6B46A]">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-[#F5F5F2]">
                Install DentFlow App (PWA)
              </h3>
              <p className="text-xs text-[#A6ADB7] mt-0.5 leading-relaxed">
                {isInstalled
                  ? 'DentFlow is already installed and running in standalone app mode on this device.'
                  : canPromptNative
                    ? 'Install DentFlow directly onto your desktop or Android home screen for standalone access.'
                    : canShowIOSGuide
                      ? 'Add DentFlow to your iPhone or iPad Home Screen via Safari for an app-like experience.'
                      : platformGuide === 'macos-safari'
                        ? 'Add DentFlow to your macOS Dock from Safari for standalone clinic access.'
                        : 'View instructions to install DentFlow on your browser or open it in Chrome, Edge, or Safari.'}
              </p>
            </div>
          </div>
          {isInstalled ? (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#42B883]/30 bg-[#42B883]/12 px-3.5 py-2 text-xs font-semibold text-[#7ED9B0] shrink-0 self-start sm:self-center">
              <CheckCircle2 className="h-4 w-4" />
              Installed
            </span>
          ) : (
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] rounded-xl bg-[#D6B46A] px-4 py-2 text-xs font-semibold text-[#0B0D10] hover:bg-[#E8CC8D] transition-colors shrink-0 self-start sm:self-center"
            >
              <Download className="h-4 w-4" />
              <span>
                {canPromptNative
                  ? 'Install App'
                  : canShowIOSGuide
                    ? 'iPhone / iPad Steps'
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
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] rounded-xl border border-[#D6B46A]/30 bg-[#D6B46A]/10 px-2.5 py-1.5 text-xs font-semibold text-[#E8CC8D] hover:bg-[#D6B46A]/18 transition-colors whitespace-nowrap cursor-pointer"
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
        className={`w-full flex items-center rounded-xl border border-[#D6B46A]/30 bg-[#D6B46A]/10 px-2.5 py-2 text-xs font-semibold text-[#E8CC8D] hover:bg-[#D6B46A]/18 transition-colors cursor-pointer ${
          collapsed ? 'justify-center' : 'justify-between gap-2'
        }`}
      >
        <span className="inline-flex items-center gap-2 truncate">
          <Download className="h-3.5 w-3.5 text-[#D6B46A] shrink-0" />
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
      ? 'Add DentFlow to your Home Screen via Safari for full-screen standalone access.'
      : platformGuide === 'macos-safari'
        ? 'Pin DentFlow directly into your macOS Dock using Safari.'
        : platformGuide === 'unsupported'
          ? 'This browser does not support direct PWA installation. Open DentFlow in a supported browser below.'
          : 'Install DentFlow as a standalone app from your browser menu or address bar.';

  const stepClass =
    'flex items-start gap-3 rounded-xl border border-white/[0.08] bg-[#12161B] p-3';
  const numClass =
    'flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#D6B46A] text-[11px] font-bold text-[#0B0D10]';

  return (
    <div
      className="no-print fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/75 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-title"
    >
      <div className="w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-white/[0.12] bg-[#171C22] p-5 sm:p-6 shadow-[0_24px_64px_rgba(0,0,0,0.65)] space-y-4 max-h-[90dvh] overflow-y-auto footer-badge-safe sm:pb-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="pwa-install-title" className="font-display text-base font-bold text-[#F5F5F2]">
              {title}
            </h3>
            <p className="text-xs text-[#A6ADB7] mt-0.5">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close installation instructions"
            className="rounded-lg p-1.5 text-[#A6ADB7] hover:bg-white/[0.06] hover:text-[#F5F5F2]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {platformGuide === 'ios' && (
          <ol className="space-y-2.5 text-xs text-[#C7CDD6]">
            <li className={stepClass}>
              <span className={numClass}>1</span>
              <div className="leading-relaxed">
                Open this page in <strong className="text-[#F5F5F2]">Safari</strong> and tap{' '}
                <strong className="text-[#F5F5F2]">Share</strong>{' '}
                <Share className="inline h-3.5 w-3.5 text-[#38A8A0] align-text-bottom mx-0.5" />.
              </div>
            </li>
            <li className={stepClass}>
              <span className={numClass}>2</span>
              <div className="leading-relaxed">
                Scroll down and tap <strong className="text-[#F5F5F2]">Add to Home Screen</strong>{' '}
                <PlusSquare className="inline h-3.5 w-3.5 text-[#C7CDD6] align-text-bottom mx-0.5" />.
              </div>
            </li>
            <li className={stepClass}>
              <span className={numClass}>3</span>
              <div className="leading-relaxed">
                Tap <strong className="text-[#F5F5F2]">Add</strong> in the top-right corner to
                launch in standalone mode.
              </div>
            </li>
          </ol>
        )}

        {platformGuide === 'macos-safari' && (
          <ol className="space-y-2.5 text-xs text-[#C7CDD6]">
            <li className={stepClass}>
              <span className={numClass}>1</span>
              <div className="leading-relaxed">
                In Safari (macOS Sonoma+), click <strong className="text-[#F5F5F2]">File</strong>{' '}
                or the <strong className="text-[#F5F5F2]">Share</strong> icon{' '}
                <Share className="inline h-3.5 w-3.5 text-[#38A8A0] align-text-bottom mx-0.5" />.
              </div>
            </li>
            <li className={stepClass}>
              <span className={numClass}>2</span>
              <div className="leading-relaxed">
                Select <strong className="text-[#F5F5F2]">Add to Dock...</strong> and confirm{' '}
                <strong className="text-[#F5F5F2]">Add</strong>.
              </div>
            </li>
            <li className={stepClass}>
              <span className={numClass}>3</span>
              <div className="leading-relaxed">
                On older macOS versions, open in <strong className="text-[#F5F5F2]">Chrome</strong>{' '}
                or <strong className="text-[#F5F5F2]">Edge</strong> to install.
              </div>
            </li>
          </ol>
        )}

        {platformGuide === 'desktop-chromium' && (
          <ol className="space-y-2.5 text-xs text-[#C7CDD6]">
            <li className={stepClass}>
              <span className={numClass}>1</span>
              <div className="leading-relaxed">
                Click the <strong className="text-[#F5F5F2]">Install</strong> icon{' '}
                <Monitor className="inline h-3.5 w-3.5 text-[#D6B46A] align-text-bottom mx-0.5" />{' '}
                on the right side of the Chrome or Edge address bar.
              </div>
            </li>
            <li className={stepClass}>
              <span className={numClass}>2</span>
              <div className="leading-relaxed">
                Or open the browser menu (<strong className="text-[#F5F5F2]">⋮</strong> /{' '}
                <strong className="text-[#F5F5F2]">⋯</strong>) →{' '}
                <strong className="text-[#F5F5F2]">Install DentFlow PMS</strong>.
              </div>
            </li>
          </ol>
        )}

        {platformGuide === 'android-chromium' && (
          <ol className="space-y-2.5 text-xs text-[#C7CDD6]">
            <li className={stepClass}>
              <span className={numClass}>1</span>
              <div className="leading-relaxed">
                Tap the <strong className="text-[#F5F5F2]">⋮</strong> menu in the top-right corner
                of Chrome on Android.
              </div>
            </li>
            <li className={stepClass}>
              <span className={numClass}>2</span>
              <div className="leading-relaxed">
                Tap <strong className="text-[#F5F5F2]">Add to Home screen</strong> →{' '}
                <strong className="text-[#F5F5F2]">Install</strong>.
              </div>
            </li>
          </ol>
        )}

        {platformGuide === 'unsupported' && (
          <div className="space-y-3 text-xs text-[#C7CDD6]">
            <div className="rounded-xl border border-[#E6AE52]/30 bg-[#E6AE52]/10 p-3.5 text-[#F5D391] leading-relaxed">
              Your current browser does not natively install standalone web apps. Open DentFlow in{' '}
              <strong>Google Chrome</strong>, <strong>Microsoft Edge</strong>, or{' '}
              <strong>Apple Safari</strong>.
            </div>
            <button
              type="button"
              onClick={handleCopyUrl}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-white/14 bg-[#1D242C] px-4 py-2 text-xs font-semibold text-[#F5F5F2] hover:bg-[#252E38]"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-[#42B883]" />
                  <span>App Link Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-[#A6ADB7]" />
                  <span>Copy App URL</span>
                </>
              )}
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] rounded-xl bg-[#D6B46A] px-4 py-2.5 text-sm font-semibold text-[#0B0D10] hover:bg-[#E8CC8D] transition-colors"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
