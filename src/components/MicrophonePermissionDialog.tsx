import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, MicOff, RotateCcw, Settings, X } from 'lucide-react';
import {
  PERMISSION_BLOCKED_MESSAGE,
  detectBrowserKind,
  getBrowserMicSettingsGuide,
} from '../hooks/useVoiceRecognition';

export interface MicrophonePermissionDialogProps {
  open: boolean;
  isPreviouslyBlocked?: boolean;
  onRetry: () => void;
  onCancel: () => void;
}

/**
 * In-app dialog shown when microphone permission is denied or previously blocked.
 * Explains how to re-enable access in the user's browser without claiming a web page
 * can bypass browser security or directly open chrome://settings.
 */
export function MicrophonePermissionDialog({
  open,
  isPreviouslyBlocked = false,
  onRetry,
  onCancel,
}: MicrophonePermissionDialogProps) {
  const [showSettingsGuide, setShowSettingsGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const guide = useMemo(() => {
    const browser = detectBrowserKind();
    return getBrowserMicSettingsGuide(browser);
  }, [open]);

  useEffect(() => {
    if (!open) {
      setShowSettingsGuide(false);
      setCopiedUrl(false);
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCancel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onCancel]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  const handleCopySettingsUrl = async () => {
    if (!guide.settingsUrl) return;
    try {
      await navigator.clipboard.writeText(guide.settingsUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      setCopiedUrl(false);
    }
  };

  return createPortal(
    <div
      className="no-print fixed inset-0 z-[10050] flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mic-permission-dialog-title"
      aria-describedby="mic-permission-dialog-desc"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onCancel();
        }
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-white/[0.08] bg-[#171C22] shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.06] px-5 pt-4 pb-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E36B6B]/12 text-[#E36B6B] border border-[#E36B6B]/30">
              <MicOff className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="mic-permission-dialog-title"
                className="text-base font-semibold text-[#F5F5F2] leading-snug"
              >
                Microphone Access Blocked
              </h2>
              <p className="text-xs text-[#8E96A4]">DentFlow PMS Voice Input</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close microphone permission dialog"
            className="rounded-lg p-1.5 text-[#778190] hover:bg-[#1D242C] hover:text-[#C7CDD6] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-3 text-sm text-[#C7CDD6]">
          <p id="mic-permission-dialog-desc" className="leading-relaxed">
            {PERMISSION_BLOCKED_MESSAGE}
          </p>

          {isPreviouslyBlocked && (
            <p className="rounded-lg border border-[#E6AE52]/30 bg-[#E6AE52]/12 px-3 py-2 text-xs text-[#F5D391] leading-relaxed">
              Once a browser saves a Block decision, it will not show the permission prompt again
              until you change it to Allow in your browser’s site settings.
            </p>
          )}

          {showSettingsGuide && (
            <div className="rounded-lg border border-[#D6B46A]/30 bg-[#D6B46A]/10 p-3 space-y-2">
              <p className="text-xs font-semibold text-[#E8CC8D]">
                How to allow microphone in {guide.title}
              </p>
              <ol className="list-decimal list-inside space-y-1 text-xs text-[#C7CDD6] leading-relaxed">
                {guide.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>

              {guide.settingsUrl && (
                <div className="flex items-center gap-2 pt-1">
                  <code className="flex-1 truncate rounded border border-[#D6B46A]/30 bg-[#171C22] px-2 py-1 text-[11px] text-[#E4E7EC] select-all">
                    {guide.settingsLabel || guide.settingsUrl}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopySettingsUrl}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#D6B46A]/30 bg-[#171C22] px-2.5 py-1 text-[11px] font-medium text-[#E8CC8D] hover:bg-[#D6B46A]/10 transition-colors"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="h-3 w-3 text-[#42B883]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              )}

              {guide.note && (
                <p className="text-[11px] text-[#A6ADB7] leading-snug">{guide.note}</p>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/[0.06] bg-[#12161B] px-5 py-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-white/14 bg-[#171C22] px-3 py-1.5 text-xs font-semibold text-[#C7CDD6] hover:bg-[#1D242C] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => setShowSettingsGuide((prev) => !prev)}
            aria-expanded={showSettingsGuide}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6B46A]/65/30 bg-[#D6B46A]/10 px-3 py-1.5 text-xs font-semibold text-[#E8CC8D] hover:bg-[#D6B46A]/16 transition-colors"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            Open Browser Settings
          </button>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#D6B46A] px-3.5 py-1.5 text-xs font-semibold text-[#0B0D10] hover:bg-[#E8CC8D] transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry Permission
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
