import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Mic, MicOff, X } from 'lucide-react';
import {
  UNSUPPORTED_VOICE_MESSAGE,
  applyVoiceText,
  useVoiceLanguage,
  useVoiceRecognition,
  type VoiceInputMode,
  type VoiceLanguage,
} from '../hooks/useVoiceRecognition';
import { MicrophonePermissionDialog } from './MicrophonePermissionDialog';

interface VoiceLanguageToggleProps {
  className?: string;
}

/**
 * Compact Hindi / English (en-IN / hi-IN) voice language selector shared across all voice fields.
 */
export function VoiceLanguageToggle({ className = '' }: VoiceLanguageToggleProps) {
  const [language, setLanguage] = useVoiceLanguage();

  return (
    <div
      className={`inline-flex items-center gap-0.5 rounded-md border border-white/[0.08] bg-[#12161B] p-0.5 text-[10px] font-semibold ${className}`}
      role="group"
      aria-label="Voice typing language"
      title="Select voice typing language"
    >
      <Mic className="h-3 w-3 text-[#D6B46A] ml-1 mr-0.5 shrink-0" aria-hidden="true" />
      <button
        type="button"
        onClick={() => setLanguage('en-IN')}
        aria-pressed={language === 'en-IN'}
        className={`rounded px-1.5 py-0.5 transition-colors whitespace-nowrap ${
          language === 'en-IN'
            ? 'bg-[#D6B46A] text-[#0B0D10] shadow-2xs'
            : 'text-[#A6ADB7] hover:text-[#F5F5F2]'
        }`}
        title="English (India) — en-IN"
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLanguage('hi-IN')}
        aria-pressed={language === 'hi-IN'}
        className={`rounded px-1.5 py-0.5 transition-colors whitespace-nowrap ${
          language === 'hi-IN'
            ? 'bg-[#E6AE52] text-[#0B0D10] shadow-2xs'
            : 'text-[#A6ADB7] hover:text-[#F5F5F2]'
        }`}
        title="Hindi (India) — hi-IN"
      >
        हिं
      </button>
    </div>
  );
}

export interface VoiceInputButtonProps {
  value: string;
  onChangeValue: (nextValue: string) => void;
  mode?: VoiceInputMode;
  targetRef?: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  size?: 'xs' | 'sm';
  label?: string;
  className?: string;
}

/**
 * Reusable compact microphone button powered exclusively by the browser's free Web Speech API.
 * Uses a portal for the active recording/error notice so it is never clipped inside scrollable
 * modals or horizontal tables on desktop or mobile.
 * Never auto-saves or auto-submits any form.
 */
export function VoiceInputButton({
  value,
  onChangeValue,
  mode = 'text',
  targetRef,
  size = 'sm',
  label,
  className = '',
}: VoiceInputButtonProps) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  const onChangeRef = useRef(onChangeValue);
  onChangeRef.current = onChangeValue;

  const savedSelectionRef = useRef<{ start: number | null; end: number | null }>({
    start: null,
    end: null,
  });

  const [popoverCoords, setPopoverCoords] = useState<{
    top: number;
    left: number;
    placeBelow: boolean;
  } | null>(null);

  const captureCursor = () => {
    const el = targetRef?.current;
    if (!el || el.type === 'number') {
      savedSelectionRef.current = { start: null, end: null };
      return;
    }
    try {
      savedSelectionRef.current = {
        start: typeof el.selectionStart === 'number' ? el.selectionStart : null,
        end: typeof el.selectionEnd === 'number' ? el.selectionEnd : null,
      };
    } catch {
      savedSelectionRef.current = { start: null, end: null };
    }
  };

  const {
    isSupported,
    isRequestingPermission,
    isPermissionBlocked,
    isPermissionPreviouslyBlocked,
    isListening,
    interimText,
    error,
    language,
    setLanguage,
    startListening,
    stopListening,
    toggleListening,
    clearError,
  } = useVoiceRecognition({
    mode,
    onFinalResult: (spoken) => {
      const { nextValue, nextCursor } = applyVoiceText(
        valueRef.current,
        spoken,
        mode,
        savedSelectionRef.current.start,
        savedSelectionRef.current.end
      );
      if (nextValue !== valueRef.current) {
        onChangeRef.current(nextValue);
        if (nextCursor !== null && targetRef?.current && targetRef.current.type !== 'number') {
          const el = targetRef.current;
          savedSelectionRef.current = { start: nextCursor, end: nextCursor };
          requestAnimationFrame(() => {
            try {
              el.focus();
              el.setSelectionRange(nextCursor, nextCursor);
            } catch {
              // Ignore cursor restore failures on restricted input types
            }
          });
        }
      }
    },
  });

  const updatePopoverPosition = useCallback(() => {
    const el = buttonRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const popoverWidth = Math.min(264, window.innerWidth - 24);
    const placeBelow = rect.top < 96;
    const idealLeft = rect.right - popoverWidth;
    const left = Math.max(12, Math.min(idealLeft, window.innerWidth - popoverWidth - 12));
    const top = placeBelow ? rect.bottom + 6 : rect.top - 6;
    setPopoverCoords({ top, left, placeBelow });
  }, []);

  const showPopover =
    isListening || isRequestingPermission || (Boolean(error) && !isPermissionBlocked);

  useEffect(() => {
    if (!showPopover) {
      setPopoverCoords(null);
      return;
    }
    updatePopoverPosition();
    const handleMove = () => updatePopoverPosition();
    window.addEventListener('scroll', handleMove, true);
    window.addEventListener('resize', handleMove);
    return () => {
      window.removeEventListener('scroll', handleMove, true);
      window.removeEventListener('resize', handleMove);
    };
  }, [showPopover, updatePopoverPosition]);

  // Auto-dismiss transient error notices after 6s, but keep blocked-permission notice visible
  // so the user can read it and tap "Try Again".
  useEffect(() => {
    if (!error || isPermissionBlocked) return;
    const t = window.setTimeout(clearError, 6000);
    return () => window.clearTimeout(t);
  }, [error, isPermissionBlocked, clearError]);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    captureCursor();
    toggleListening();
  };

  const handleSwitchLanguageWhileListening = (next: VoiceLanguage) => {
    if (next === language) return;
    setLanguage(next);
    if (isListening) {
      stopListening();
      window.setTimeout(() => {
        captureCursor();
        startListening();
      }, 120);
    }
  };

  const iconSize = size === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5';
  const btnSize = size === 'xs' ? 'h-6 w-6' : 'h-7 w-7';

  return (
    <span className={`relative inline-flex items-center shrink-0 ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        onMouseDown={(e) => {
          captureCursor();
          e.preventDefault();
        }}
        onClick={handleClick}
        aria-pressed={isListening}
        aria-label={
          isListening
            ? `Stop voice typing${label ? ` for ${label}` : ''}`
            : isRequestingPermission
            ? 'Waiting for microphone permission'
            : `Speak to type${label ? ` for ${label}` : ''} (${language === 'hi-IN' ? 'Hindi' : 'English'})`
        }
        title={
          !isSupported
            ? UNSUPPORTED_VOICE_MESSAGE
            : isListening
            ? 'Listening... Click to stop'
            : isRequestingPermission
            ? 'Waiting for browser microphone permission...'
            : `Speak to type (${language === 'hi-IN' ? 'Hindi · hi-IN' : 'English · en-IN'})`
        }
        className={`inline-flex ${btnSize} items-center justify-center rounded-md border transition-colors focus-visible:outline-2 focus-visible:outline-teal-700 ${
          isListening
            ? 'border-rose-500 bg-[#E36B6B]/12 text-[#E36B6B] animate-pulse'
            : isRequestingPermission
            ? 'border-[#D6B46A]/30 bg-[#D6B46A]/10 text-[#D6B46A]'
            : !isSupported
            ? 'border-white/[0.08] bg-[#12161B] text-[#778190] hover:bg-[#1D242C]'
            : 'border-transparent bg-transparent text-[#D6B46A] hover:border-[#D6B46A]/45 hover:bg-[#D6B46A]/10'
        }`}
      >
        {isListening ? (
          <MicOff className={iconSize} />
        ) : isRequestingPermission ? (
          <Loader2 className={`${iconSize} animate-spin`} />
        ) : (
          <Mic className={iconSize} />
        )}
      </button>

      {showPopover &&
        popoverCoords &&
        typeof document !== 'undefined' &&
        createPortal(
          isListening ? (
            <div
              role="status"
              aria-live="polite"
              style={{
                position: 'fixed',
                top: `${popoverCoords.top}px`,
                left: `${popoverCoords.left}px`,
                transform: popoverCoords.placeBelow ? 'none' : 'translateY(-100%)',
                zIndex: 10000,
              }}
              className="no-print flex flex-col gap-1 w-[260px] max-w-[calc(100vw-24px)] rounded-lg border border-[#E36B6B]/30 bg-[#171C22] px-2.5 py-2 shadow-xl text-left"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#E36B6B]">
                  <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
                  Listening ({language === 'hi-IN' ? 'Hindi' : 'English'})
                </span>
                <div className="inline-flex items-center gap-0.5 rounded bg-[#1D242C] p-0.5 text-[9px] font-bold">
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleSwitchLanguageWhileListening('en-IN')}
                    className={`rounded px-1.5 py-0.5 ${
                      language === 'en-IN' ? 'bg-[#D6B46A] text-[#0B0D10]' : 'text-[#A6ADB7]'
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleSwitchLanguageWhileListening('hi-IN')}
                    className={`rounded px-1.5 py-0.5 ${
                      language === 'hi-IN' ? 'bg-[#E6AE52] text-[#0B0D10]' : 'text-[#A6ADB7]'
                    }`}
                  >
                    हिं
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-[#A6ADB7] leading-snug break-words">
                {interimText || 'Speak now… tap mic again to stop.'}
              </p>
            </div>
          ) : isRequestingPermission ? (
            <div
              role="status"
              aria-live="polite"
              style={{
                position: 'fixed',
                top: `${popoverCoords.top}px`,
                left: `${popoverCoords.left}px`,
                transform: popoverCoords.placeBelow ? 'none' : 'translateY(-100%)',
                zIndex: 10000,
              }}
              className="no-print flex items-center gap-2 w-[260px] max-w-[calc(100vw-24px)] rounded-lg border border-[#D6B46A]/30 bg-[#171C22] px-2.5 py-2 shadow-xl text-left text-[11px] text-[#C7CDD6]"
            >
              <Loader2 className="h-3.5 w-3.5 text-[#D6B46A] animate-spin shrink-0" />
              <span className="leading-snug flex-1">
                Waiting for your browser’s microphone permission popup…
              </span>
            </div>
          ) : (
            <div
              role="alert"
              style={{
                position: 'fixed',
                top: `${popoverCoords.top}px`,
                left: `${popoverCoords.left}px`,
                transform: popoverCoords.placeBelow ? 'none' : 'translateY(-100%)',
                zIndex: 10000,
              }}
              className="no-print flex flex-col gap-2 w-[264px] max-w-[calc(100vw-24px)] rounded-lg border border-[#E6AE52]/30 bg-[#E6AE52]/12 px-2.5 py-2 text-[11px] text-[#F5D391] shadow-xl"
            >
              <div className="flex items-start gap-1.5">
                <span className="leading-snug flex-1">{error}</span>
                <button
                  type="button"
                  onClick={clearError}
                  aria-label="Dismiss voice typing message"
                  className="text-[#E6AE52] hover:text-[#F5D391] shrink-0"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>
          ),
          document.body
        )}

      <MicrophonePermissionDialog
        open={isPermissionBlocked}
        isPreviouslyBlocked={isPermissionPreviouslyBlocked}
        onRetry={() => {
          captureCursor();
          startListening({ forcePrompt: true });
        }}
        onCancel={clearError}
      />
    </span>
  );
}

interface VoiceInputFieldProps {
  value: string;
  onChangeValue: (nextValue: string) => void;
  mode?: VoiceInputMode;
  label?: string;
  size?: 'xs' | 'sm';
  multiline?: boolean;
  className?: string;
  children: (ref: React.RefObject<any>) => React.ReactNode;
}

/**
 * Lightweight positioning wrapper that places a compact VoiceInputButton inside an existing
 * <input> or <textarea> without altering the host form's grid or visual layout.
 */
export function VoiceInputField({
  value,
  onChangeValue,
  mode = 'text',
  label,
  size = 'sm',
  multiline = false,
  className = '',
  children,
}: VoiceInputFieldProps) {
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  return (
    <div className={`relative ${className}`}>
      {children(inputRef)}
      <div
        className={`absolute right-1.5 z-10 ${
          multiline ? 'top-1.5' : 'top-1/2 -translate-y-1/2'
        }`}
      >
        <VoiceInputButton
          value={value}
          onChangeValue={onChangeValue}
          mode={mode}
          targetRef={inputRef}
          size={size}
          label={label}
        />
      </div>
    </div>
  );
}
