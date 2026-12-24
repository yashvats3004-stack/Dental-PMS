import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Check, Loader2, Mic, MicOff, RotateCcw, Sparkles, X } from 'lucide-react';
import {
  UNSUPPORTED_VOICE_MESSAGE,
  applyVoiceText,
  useVoiceLanguage,
  useVoiceRecognition,
  type SpeechCorrectionResult,
  type SpeechFieldContext,
  type VoiceInputMode,
  type VoiceLanguage,
} from '../hooks/useVoiceRecognition';
import { inferSpeechFieldContext } from '../lib/speechCorrection';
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
      className={`inline-flex items-center gap-0.5 rounded-md border border-[#E5DFD3] bg-[#EFECE4] p-0.5 text-[10px] font-semibold ${className}`}
      role="group"
      aria-label="Voice typing language"
      title="Select voice typing language"
    >
      <Mic className="h-3 w-3 text-[#9B7B42] ml-1 mr-0.5 shrink-0" aria-hidden="true" />
      <button
        type="button"
        onClick={() => setLanguage('en-IN')}
        aria-pressed={language === 'en-IN'}
        className={`rounded px-1.5 py-0.5 transition-colors whitespace-nowrap ${
          language === 'en-IN'
            ? 'bg-[#142B3C] text-[#FFFEFB] shadow-2xs'
            : 'text-[#68747C] hover:text-[#172B3A]'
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
            ? 'bg-[#B98742] text-[#FFFEFB] shadow-2xs'
            : 'text-[#68747C] hover:text-[#172B3A]'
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
  fieldContext?: SpeechFieldContext;
  targetRef?: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  size?: 'xs' | 'sm';
  label?: string;
  className?: string;
}

/**
 * Reusable compact microphone button powered exclusively by the browser's free Web Speech API
 * and DentFlow's local field-aware speech correction engine.
 * Uses a portal for the active recording/feedback notice so it is never clipped inside scrollable
 * modals or horizontal tables on desktop or mobile.
 * Never auto-saves or auto-submits any form.
 */
export function VoiceInputButton({
  value,
  onChangeValue,
  mode = 'text',
  fieldContext,
  targetRef,
  size = 'sm',
  label,
  className = '',
}: VoiceInputButtonProps) {
  const resolvedContext = useMemo(
    () => inferSpeechFieldContext(mode, label, fieldContext),
    [mode, label, fieldContext]
  );
  const effectiveMode: VoiceInputMode =
    resolvedContext === 'phone' ? 'phone' : resolvedContext === 'age' ? 'age' : mode;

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
  const [feedback, setFeedback] = useState<{
    previousValue: string;
    result: SpeechCorrectionResult;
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
    mode: effectiveMode,
    onFinalResult: (spoken) => {
      const previousValue = valueRef.current;
      const { nextValue, nextCursor, correction } = applyVoiceText(
        previousValue,
        spoken,
        effectiveMode,
        savedSelectionRef.current.start,
        savedSelectionRef.current.end,
        { fieldContext: resolvedContext, label }
      );
      if (nextValue !== previousValue) {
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
      const hasNotableFeedback =
        correction.phoneMeta?.needsVerification ||
        correction.suggestions.length > 0 ||
        correction.appliedCorrections.some((c) => c.level === 1 || c.level === 2);
      if (hasNotableFeedback) {
        setFeedback({ previousValue, result: correction });
      } else {
        setFeedback(null);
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
    isListening ||
    isRequestingPermission ||
    (Boolean(error) && !isPermissionBlocked) ||
    Boolean(feedback);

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

  useEffect(() => {
    if (!feedback) return;
    const timeoutMs = feedback.result.phoneMeta?.needsVerification ? 10000 : 7000;
    const t = window.setTimeout(() => setFeedback(null), timeoutMs);
    return () => window.clearTimeout(t);
  }, [feedback]);

  const contextHint =
    resolvedContext === 'phone'
      ? 'Phone digits'
      : resolvedContext === 'diagnosis' ||
          resolvedContext === 'treatment' ||
          resolvedContext === 'chiefComplaint' ||
          resolvedContext === 'clinicalNotes'
        ? 'Dental terms'
        : resolvedContext === 'prescription'
          ? 'Rx preserved'
          : resolvedContext === 'name'
            ? 'Name preserved'
            : null;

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
            ? 'border-rose-500 bg-[#B94D4D]/12 text-[#B94D4D] animate-pulse'
            : isRequestingPermission
            ? 'border-[#C6A46A]/30 bg-[#E8D6B3]/40 text-[#9B7B42]'
            : !isSupported
            ? 'border-[#E5DFD3] bg-[#EFECE4] text-[#68747C] hover:bg-[#F4F0E7]'
            : 'border-transparent bg-transparent text-[#9B7B42] hover:border-[#C6A46A]/45 hover:bg-[#E8D6B3]/65'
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
              className="no-print flex flex-col gap-1 w-[260px] max-w-[calc(100vw-24px)] rounded-lg border border-[#B94D4D]/30 bg-[#FFFEFB] px-2.5 py-2 shadow-xl text-left"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#B94D4D]">
                  <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
                  Listening ({language === 'hi-IN' ? 'Hindi' : 'English'})
                </span>
                <div className="inline-flex items-center gap-0.5 rounded bg-[#F4F0E7] p-0.5 text-[9px] font-bold">
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleSwitchLanguageWhileListening('en-IN')}
                    className={`rounded px-1.5 py-0.5 ${
                      language === 'en-IN' ? 'bg-[#142B3C] text-[#FFFEFB]' : 'text-[#68747C]'
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleSwitchLanguageWhileListening('hi-IN')}
                    className={`rounded px-1.5 py-0.5 ${
                      language === 'hi-IN' ? 'bg-[#B98742] text-[#FFFEFB]' : 'text-[#68747C]'
                    }`}
                  >
                    हिं
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-[#68747C] leading-snug break-words">
                {interimText ||
                  (resolvedContext === 'phone'
                    ? 'Dictate digits, e.g. “nine eight double five…”'
                    : 'Speak now… tap mic again to stop.')}
              </p>
              {contextHint && (
                <span className="text-[10px] font-medium text-[#9B7B42]">{contextHint}</span>
              )}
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
              className="no-print flex items-center gap-2 w-[260px] max-w-[calc(100vw-24px)] rounded-lg border border-[#C6A46A]/30 bg-[#FFFEFB] px-2.5 py-2 shadow-xl text-left text-[11px] text-[#3C4D58]"
            >
              <Loader2 className="h-3.5 w-3.5 text-[#9B7B42] animate-spin shrink-0" />
              <span className="leading-snug flex-1">
                Waiting for your browser’s microphone permission popup…
              </span>
            </div>
          ) : error && !isPermissionBlocked ? (
            <div
              role="alert"
              style={{
                position: 'fixed',
                top: `${popoverCoords.top}px`,
                left: `${popoverCoords.left}px`,
                transform: popoverCoords.placeBelow ? 'none' : 'translateY(-100%)',
                zIndex: 10000,
              }}
              className="no-print flex flex-col gap-2 w-[264px] max-w-[calc(100vw-24px)] rounded-lg border border-[#B98742]/30 bg-[#FBF5E8] px-2.5 py-2 text-[11px] text-[#8C6328] shadow-xl"
            >
              <div className="flex items-start gap-1.5">
                <span className="leading-snug flex-1">{error}</span>
                <button
                  type="button"
                  onClick={clearError}
                  aria-label="Dismiss voice typing message"
                  className="text-[#B98742] hover:text-[#8C6328] shrink-0"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>
          ) : feedback ? (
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
              className={`no-print flex flex-col gap-1.5 w-[268px] max-w-[calc(100vw-24px)] rounded-lg border px-2.5 py-2 text-[11px] shadow-xl text-left ${
                feedback.result.phoneMeta?.needsVerification
                  ? 'border-[#B98742]/40 bg-[#FBF5E8] text-[#8C6328]'
                  : 'border-[#C6A46A]/35 bg-[#FFFEFB] text-[#172B3A]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#8F6F36]">
                  {feedback.result.phoneMeta?.needsVerification ? (
                    <AlertTriangle className="h-3.5 w-3.5 text-[#B98742] shrink-0" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-[#9B7B42] shrink-0" />
                  )}
                  {feedback.result.phoneMeta?.needsVerification
                    ? 'Verify phone number'
                    : feedback.result.suggestions.length > 0
                      ? 'Suggestion'
                      : 'Voice auto-corrected'}
                </span>
                <button
                  type="button"
                  onClick={() => setFeedback(null)}
                  aria-label="Dismiss correction notice"
                  className="text-[#68747C] hover:text-[#172B3A] shrink-0"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>

              {feedback.result.phoneMeta?.verificationReason && (
                <p className="leading-snug text-[#8C6328]">
                  {feedback.result.phoneMeta.verificationReason}
                </p>
              )}

              {feedback.result.appliedCorrections.length > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#68747C] truncate">
                    {feedback.result.appliedCorrections[0].corrected}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeRef.current(feedback.previousValue);
                      setFeedback(null);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-[#DDD5C7] bg-[#F4F0E7] px-1.5 py-0.5 text-[10px] font-medium text-[#3C4D58] hover:text-[#172B3A] shrink-0"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                    Undo
                  </button>
                </div>
              )}

              {feedback.result.suggestions.map((sug, idx) => (
                <div
                  key={`${sug.original}-${idx}`}
                  className="flex items-center justify-between gap-2 border-t border-[#E5DFD3] pt-1.5"
                >
                  <span className="text-[#3C4D58] leading-snug">{sug.reason}</span>
                  <button
                    type="button"
                    onClick={() => {
                      const escaped = sug.original.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                      const updated = valueRef.current.replace(
                        new RegExp(`\\b${escaped}\\b`, 'i'),
                        sug.suggested
                      );
                      if (updated !== valueRef.current) {
                        onChangeRef.current(updated);
                      }
                      setFeedback(null);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-[#C6A46A]/40 bg-[#E8D6B3]/40 px-1.5 py-0.5 text-[10px] font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/65 shrink-0"
                  >
                    <Check className="h-2.5 w-2.5" />
                    Use {sug.suggested}
                  </button>
                </div>
              ))}
            </div>
          ) : null,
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
  fieldContext?: SpeechFieldContext;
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
  fieldContext,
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
          fieldContext={fieldContext}
          targetRef={inputRef}
          size={size}
          label={label}
        />
      </div>
    </div>
  );
}
