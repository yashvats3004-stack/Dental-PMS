import { useCallback, useEffect, useRef, useState } from 'react';
import {
  parseSpokenPhoneNumber,
  processSpeechTranscript,
  type PhoneParseResult,
  type SpeechCorrectionResult,
  type SpeechFieldContext,
  type SpeechSuggestion,
} from '../lib/speechCorrection';

export type { PhoneParseResult, SpeechCorrectionResult, SpeechFieldContext, SpeechSuggestion };
export type VoiceLanguage = 'en-IN' | 'hi-IN';
export type VoiceInputMode = 'text' | 'age' | 'phone' | 'number';
export type VoiceStatus = 'stopped' | 'requesting' | 'listening' | 'processing';
export type VoicePermissionState = 'prompt' | 'granted' | 'denied' | 'unknown';
export type BrowserKind =
  | 'chrome-android'
  | 'chrome-desktop'
  | 'edge'
  | 'safari-ios'
  | 'safari-mac'
  | 'other';

const VOICE_LANG_STORAGE_KEY = 'dentflow.voice.lang.v1';
const MAX_CONSECUTIVE_RESTART_FAILURES = 8;
const RESTART_BACKOFF_MS = 160;
const DUPLICATE_FINAL_WINDOW_MS = 2400;

/**
 * Pure helper controlling whether Web Speech API should auto-restart when it ends unexpectedly.
 * NEVER restarts after a manual Stop or fatal permission/hardware/network error.
 */
export function shouldAutoRestartRecognition(params: {
  shouldStayActive: boolean;
  manuallyStopped: boolean;
  consecutiveFailures: number;
  maxFailures?: number;
  fatalError?: boolean;
}): boolean {
  if (!params.shouldStayActive) return false;
  if (params.manuallyStopped) return false;
  if (params.fatalError) return false;
  const max = params.maxFailures ?? MAX_CONSECUTIVE_RESTART_FAILURES;
  return params.consecutiveFailures < max;
}

/**
 * Guards against Android Chrome / restarted Web Speech sessions re-emitting the same final phrase.
 * Only suppresses identical normalized transcripts emitted within a short duplicate window.
 */
export function isDuplicateFinalSegment(
  candidate: string,
  lastText: string,
  elapsedMs: number,
  windowMs: number = DUPLICATE_FINAL_WINDOW_MS
): boolean {
  const normA = (candidate || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const normB = (lastText || '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (!normA || !normB) return false;
  return normA === normB && elapsedMs >= 0 && elapsedMs < windowMs;
}

// Minimal TypeScript definitions for the browser Web Speech API
interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstanceLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  processLocally?: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: ((this: SpeechRecognitionInstanceLike, ev: Event) => void) | null;
  onresult: ((this: SpeechRecognitionInstanceLike, ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((this: SpeechRecognitionInstanceLike, ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: ((this: SpeechRecognitionInstanceLike, ev: Event) => void) | null;
}

type SpeechRecognitionConstructor = (new () => SpeechRecognitionInstanceLike) & {
  available?: (options: { langs: string[]; processLocally?: boolean }) => Promise<string>;
};

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

// Tracks on-device speech pack availability passively so we NEVER force processLocally=true
// on browsers without the language pack installed (which silently fails with language-not-supported).
const localPackStatusByLang = new Map<string, 'available' | 'unavailable'>();
const localPackProbeInFlight = new Set<string>();

function probeLocalSpeechPack(Ctor: SpeechRecognitionConstructor, lang: string): void {
  if (localPackStatusByLang.has(lang) || localPackProbeInFlight.has(lang)) return;
  if (typeof Ctor.available !== 'function') {
    localPackStatusByLang.set(lang, 'unavailable');
    return;
  }
  localPackProbeInFlight.add(lang);
  try {
    Ctor.available({ langs: [lang], processLocally: true })
      .then((status) => {
        localPackStatusByLang.set(lang, status === 'available' ? 'available' : 'unavailable');
      })
      .catch(() => {
        localPackStatusByLang.set(lang, 'unavailable');
      })
      .finally(() => {
        localPackProbeInFlight.delete(lang);
      });
  } catch {
    localPackStatusByLang.set(lang, 'unavailable');
    localPackProbeInFlight.delete(lang);
  }
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

export function hasContinuousSilenceQuirk(browser?: BrowserKind): boolean {
  const b = browser ?? detectBrowserKind();
  return b === 'safari-ios' || b === 'safari-mac' || b === 'chrome-android';
}

export function isGetUserMediaSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function')
  );
}

export function isSecureVoiceContext(): boolean {
  if (typeof window === 'undefined') return true;
  if (typeof window.isSecureContext === 'boolean') {
    return window.isSecureContext;
  }
  const protocol = window.location?.protocol;
  const host = window.location?.hostname;
  return (
    protocol === 'https:' ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '[::1]'
  );
}

export const UNSUPPORTED_VOICE_MESSAGE =
  "Voice input is not supported in this browser. Please use your device keyboard's microphone.";

export const INSECURE_CONTEXT_MESSAGE =
  'Voice input requires a secure HTTPS connection. Please open DentFlow PMS over HTTPS and try again.';

export const PERMISSION_BLOCKED_MESSAGE =
  'Microphone access is blocked for DentFlow PMS. Please allow microphone access in your browser settings to use voice input.';

export function detectBrowserKind(
  userAgent?: string,
  platform?: string,
  maxTouchPoints?: number
): BrowserKind {
  const ua =
    userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const plat =
    platform ?? (typeof navigator !== 'undefined' ? navigator.platform : '');
  const touchPoints =
    maxTouchPoints ?? (typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0);

  if (!ua) return 'other';

  const lower = ua.toLowerCase();
  const isEdge = lower.includes('edg/') || lower.includes('edga/') || lower.includes('edgios/');
  if (isEdge) return 'edge';

  const isIOS =
    /iphone|ipad|ipod/.test(lower) ||
    (plat === 'MacIntel' && touchPoints > 1);

  const isAndroid = lower.includes('android');
  const isChrome =
    (lower.includes('chrome/') || lower.includes('crios/')) &&
    !lower.includes('opr/') &&
    !lower.includes('samsungbrowser/');

  if (isChrome && isAndroid) return 'chrome-android';
  if (isChrome) return 'chrome-desktop';

  const isSafari = lower.includes('safari/') && !lower.includes('chrome/') && !lower.includes('crios/');
  if (isIOS && (isSafari || lower.includes('applewebkit'))) return 'safari-ios';
  if (isSafari) return 'safari-mac';

  return 'other';
}

export interface BrowserMicSettingsGuide {
  title: string;
  steps: string[];
  settingsUrl?: string;
  settingsLabel?: string;
  note?: string;
}

export function getBrowserMicSettingsGuide(browser: BrowserKind): BrowserMicSettingsGuide {
  switch (browser) {
    case 'chrome-android':
      return {
        title: 'Chrome on Android',
        steps: [
          'Tap the site info icon (sliders or lock) on the left of the address bar.',
          'Tap Permissions, then tap Microphone.',
          'Choose Allow, then return here and tap Retry Permission.',
        ],
        note: 'If Microphone is disabled at the device level, open Android Settings → Apps → Chrome → Permissions → Microphone → Allow.',
      };
    case 'chrome-desktop':
      return {
        title: 'Google Chrome',
        steps: [
          'Click the site info icon (sliders or lock) on the left side of the address bar.',
          'Turn Microphone to Allow (or click Site settings → Microphone → Allow).',
          'Return to this tab and click Retry Permission.',
        ],
        settingsUrl: 'chrome://settings/content/microphone',
        settingsLabel: 'chrome://settings/content/microphone',
        note: 'Browsers block websites from opening settings automatically. You can copy the address above and paste it into a new tab.',
      };
    case 'edge':
      return {
        title: 'Microsoft Edge',
        steps: [
          'Click the lock icon on the left side of the address bar.',
          'Select Permissions for this site and set Microphone to Allow.',
          'Return to this tab and click Retry Permission.',
        ],
        settingsUrl: 'edge://settings/content/microphone',
        settingsLabel: 'edge://settings/content/microphone',
        note: 'Browsers block websites from opening settings automatically. You can copy the address above and paste it into a new tab.',
      };
    case 'safari-ios':
      return {
        title: 'Safari on iPhone / iPad',
        steps: [
          'Tap the Page Settings icon (aA or sliders) in the Safari address bar.',
          'Tap Website Settings → Microphone → Allow.',
          'If needed, open iPhone/iPad Settings → Safari → Microphone → Allow, then tap Retry Permission.',
        ],
      };
    case 'safari-mac':
      return {
        title: 'Safari on Mac',
        steps: [
          'In the top menu bar, click Safari → Settings for This Website (or Settings → Websites → Microphone).',
          'Change Microphone permission for this site to Allow.',
          'Return to this tab and click Retry Permission.',
        ],
      };
    default:
      return {
        title: 'Browser Settings',
        steps: [
          'Click the lock or site info icon next to the website address.',
          'Find Microphone permission and switch it to Allow.',
          'Return to this page and select Retry Permission.',
        ],
      };
  }
}

export function releaseMediaStream(stream: MediaStream | null | undefined): void {
  if (!stream) return;
  try {
    stream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // Ignore individual track stop errors
      }
    });
  } catch {
    // Ignore stream cleanup errors
  }
}

export function mapMediaErrorToState(errorName?: string): {
  message: string;
  isPermissionBlocked: boolean;
} {
  switch (errorName) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return {
        message: PERMISSION_BLOCKED_MESSAGE,
        isPermissionBlocked: true,
      };
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return {
        message: 'No microphone was detected. Please connect or enable a microphone and try again.',
        isPermissionBlocked: false,
      };
    case 'NotReadableError':
    case 'TrackStartError':
      return {
        message:
          'Your microphone appears to be in use by another app. Close it and try again.',
        isPermissionBlocked: false,
      };
    default:
      return {
        message:
          'Unable to access the microphone. Check your device microphone or use your keyboard microphone.',
        isPermissionBlocked: false,
      };
  }
}

// Tracks microphone permission state passively so repeat clicks start instantly
// and previously blocked sites show the settings dialog without looping prompts.
let micPermissionGrantedInSession = false;
let cachedPermissionState: VoicePermissionState = 'unknown';
let permissionObserverInitialized = false;
const permissionSubscribers = new Set<(state: VoicePermissionState) => void>();

function notifyPermissionSubscribers(next: VoicePermissionState): void {
  cachedPermissionState = next;
  if (next === 'granted') {
    micPermissionGrantedInSession = true;
  } else if (next === 'denied' || next === 'prompt') {
    micPermissionGrantedInSession = false;
  }
  permissionSubscribers.forEach((cb) => cb(next));
}

export function getCachedMicPermissionState(): VoicePermissionState {
  return cachedPermissionState;
}

export function setCachedMicPermissionState(next: VoicePermissionState): void {
  notifyPermissionSubscribers(next);
}

export function resetMicPermissionSessionFlag(): void {
  micPermissionGrantedInSession = false;
  cachedPermissionState = 'unknown';
  permissionObserverInitialized = false;
}

function initPermissionObserver(): void {
  if (permissionObserverInitialized) return;
  if (typeof navigator === 'undefined') return;
  const permissionsApi = (navigator as Navigator & {
    permissions?: {
      query: (descriptor: { name: string }) => Promise<PermissionStatus>;
    };
  }).permissions;
  if (!permissionsApi || typeof permissionsApi.query !== 'function') return;

  permissionObserverInitialized = true;
  try {
    permissionsApi
      .query({ name: 'microphone' })
      .then((status) => {
        if (
          status.state === 'granted' ||
          status.state === 'denied' ||
          status.state === 'prompt'
        ) {
          notifyPermissionSubscribers(status.state);
        }
        status.onchange = () => {
          if (
            status.state === 'granted' ||
            status.state === 'denied' ||
            status.state === 'prompt'
          ) {
            notifyPermissionSubscribers(status.state);
          }
        };
      })
      .catch(() => {
        // Browsers like older Safari throw on querying 'microphone'; fail silently.
      });
  } catch {
    // Unsupported Permissions API descriptor; rely on click-time getUserMedia result.
  }
}

// --- Shared language preference across all voice inputs (persisted locally only) ---
let currentGlobalLang: VoiceLanguage = (() => {
  if (typeof window === 'undefined') return 'en-IN';
  try {
    const saved = window.localStorage.getItem(VOICE_LANG_STORAGE_KEY);
    if (saved === 'hi-IN' || saved === 'en-IN') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'en-IN';
})();

const langSubscribers = new Set<(lang: VoiceLanguage) => void>();

export function getGlobalVoiceLanguage(): VoiceLanguage {
  return currentGlobalLang;
}

export function setGlobalVoiceLanguage(next: VoiceLanguage): void {
  if (currentGlobalLang === next) return;
  currentGlobalLang = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(VOICE_LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors
    }
  }
  langSubscribers.forEach((cb) => cb(next));
}

export function useVoiceLanguage(): [VoiceLanguage, (lang: VoiceLanguage) => void] {
  const [lang, setLang] = useState<VoiceLanguage>(currentGlobalLang);

  useEffect(() => {
    setLang(currentGlobalLang);
    const listener = (next: VoiceLanguage) => setLang(next);
    langSubscribers.add(listener);
    return () => {
      langSubscribers.delete(listener);
    };
  }, []);

  return [lang, setGlobalVoiceLanguage];
}

// --- Single active microphone coordinator so only one field listens at a time ---
let activeStopFn: (() => void) | null = null;
let activeOwnerId: string | null = null;

function registerActiveSession(ownerId: string, stopFn: () => void) {
  if (activeOwnerId && activeOwnerId !== ownerId && activeStopFn) {
    try {
      activeStopFn();
    } catch {
      // Ignore stop errors from previous session
    }
  }
  activeOwnerId = ownerId;
  activeStopFn = stopFn;
}

function clearActiveSession(ownerId: string) {
  if (activeOwnerId === ownerId) {
    activeOwnerId = null;
    activeStopFn = null;
  }
}

// --- Field-aware text & numeric formatting helpers powered by local speechCorrection.ts ---

export function extractSpokenDigits(raw: string): string {
  return parseSpokenPhoneNumber(raw).digits;
}

export function formatVoiceTranscript(
  raw: string,
  mode: VoiceInputMode,
  options?: { fieldContext?: SpeechFieldContext; label?: string; existingValue?: string }
): string {
  return processSpeechTranscript(raw, {
    mode,
    fieldContext: options?.fieldContext,
    label: options?.label,
    existingValue: options?.existingValue,
  }).correctedText;
}

export function applyVoiceText(
  currentValue: string,
  spokenRaw: string,
  mode: VoiceInputMode = 'text',
  selectionStart?: number | null,
  selectionEnd?: number | null,
  options?: { fieldContext?: SpeechFieldContext; label?: string }
): { nextValue: string; nextCursor: number | null; correction: SpeechCorrectionResult } {
  const safeValue = currentValue || '';
  const correction = processSpeechTranscript(spokenRaw, {
    mode,
    fieldContext: options?.fieldContext,
    label: options?.label,
    existingValue: safeValue,
  });
  const formatted = correction.correctedText;
  if (!formatted) {
    return { nextValue: safeValue, nextCursor: null, correction };
  }

  // Age/numeric fields replace cleanly only when valid numeric speech was detected
  if (correction.fieldContext === 'age' || correction.fieldContext === 'number') {
    return { nextValue: formatted, nextCursor: null, correction };
  }

  // Spoken self-correction across segments (e.g. "47 nahi, 46") replaces the corrected value cleanly
  if (correction.replacesPreviousText) {
    return { nextValue: formatted, nextCursor: formatted.length, correction };
  }

  // Phone mode preserves leading zeros, repeated digits, and existing digits without adding/dropping
  if (correction.fieldContext === 'phone') {
    const existingTrimmed = safeValue.trim();
    let chunk = formatted;
    if (existingTrimmed && chunk.startsWith('+')) {
      chunk = chunk.slice(1);
    }
    const nextValue = existingTrimmed ? `${existingTrimmed}${chunk}` : chunk;
    return { nextValue, nextCursor: nextValue.length, correction };
  }

  // Text mode: intelligently insert at cursor position without overwriting surrounding text
  const hasSelection =
    typeof selectionStart === 'number' &&
    typeof selectionEnd === 'number' &&
    selectionStart >= 0 &&
    selectionEnd >= selectionStart &&
    selectionEnd <= safeValue.length;

  const start = hasSelection ? selectionStart : safeValue.length;
  const end = hasSelection ? selectionEnd : safeValue.length;

  const before = safeValue.slice(0, start);
  const after = safeValue.slice(end);

  const needsLeadingSpace =
    before.length > 0 &&
    !/[\s(\[{/\-–—]$/.test(before) &&
    !/^[,.;:!?)\]}]/.test(formatted) &&
    !(/\.$/.test(before) && /^\d/.test(formatted));
  const needsTrailingSpace =
    after.length > 0 && !/^[\s,.;:!?)\]}\-/]/.test(after) && !/\s$/.test(formatted);

  const insertion = `${needsLeadingSpace ? ' ' : ''}${formatted}${needsTrailingSpace ? ' ' : ''}`;
  const nextValue = `${before}${insertion}${after}`;
  const nextCursor = before.length + (needsLeadingSpace ? 1 : 0) + formatted.length;

  return { nextValue, nextCursor, correction };
}

export function mapSpeechErrorToMessage(errorCode: string): string {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return PERMISSION_BLOCKED_MESSAGE;
    case 'audio-capture':
      return 'No microphone was detected. Please connect or enable a microphone and try again.';
    case 'no-speech':
      return 'No speech was detected. Please tap the mic and speak clearly.';
    case 'language-not-supported':
      return 'This browser does not support the selected speech language pack.';
    case 'network':
      return 'Speech recognition needs an active internet connection in this browser.';
    case 'aborted':
      return '';
    default:
      return 'Voice typing could not start. You can keep typing manually or use your device keyboard microphone.';
  }
}

export interface StartListeningOptions {
  /** Attempt getUserMedia again even if cached state is denied (used by Retry Permission button). */
  forcePrompt?: boolean;
}

export interface UseVoiceRecognitionOptions {
  mode?: VoiceInputMode;
  onFinalResult: (transcript: string) => void;
}

export interface UseVoiceRecognitionResult {
  isSupported: boolean;
  permissionState: VoicePermissionState;
  isRequestingPermission: boolean;
  isPermissionBlocked: boolean;
  isPermissionPreviouslyBlocked: boolean;
  isListening: boolean;
  isProcessing: boolean;
  voiceStatus: VoiceStatus;
  interimText: string;
  error: string | null;
  language: VoiceLanguage;
  setLanguage: (lang: VoiceLanguage) => void;
  startListening: (options?: StartListeningOptions) => void;
  stopListening: () => void;
  toggleListening: () => void;
  clearError: () => void;
}

let sessionCounter = 0;

export function useVoiceRecognition({
  mode = 'text',
  onFinalResult,
}: UseVoiceRecognitionOptions): UseVoiceRecognitionResult {
  const ownerIdRef = useRef<string>('');
  if (!ownerIdRef.current) {
    sessionCounter += 1;
    ownerIdRef.current = `voice-${sessionCounter}`;
  }

  const [isSupported] = useState<boolean>(() => isSpeechRecognitionSupported());
  const [permissionState, setPermissionState] = useState<VoicePermissionState>(
    () => cachedPermissionState
  );
  const [isRequestingPermission, setIsRequestingPermission] = useState(false);
  const [isPermissionBlocked, setIsPermissionBlocked] = useState(false);
  const [isPermissionPreviouslyBlocked, setIsPermissionPreviouslyBlocked] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [language, setLanguage] = useVoiceLanguage();

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const requestTokenRef = useRef(0);
  const lastFinalIndexRef = useRef(-1);
  const lastFinalTextRef = useRef('');
  const lastFinalAtRef = useRef(0);
  const shouldStayActiveRef = useRef(false);
  const manualStopRef = useRef(false);
  const fatalErrorRef = useRef(false);
  const usingLocalProcessRef = useRef(false);
  const restartTimerRef = useRef<number | null>(null);
  const processingTimerRef = useRef<number | null>(null);
  const consecutiveRestartFailuresRef = useRef(0);
  const lastStartAtRef = useRef(0);

  const modeRef = useRef<VoiceInputMode>(mode);
  modeRef.current = mode;
  const onFinalResultRef = useRef(onFinalResult);
  onFinalResultRef.current = onFinalResult;

  const clearTimers = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (processingTimerRef.current !== null) {
      window.clearTimeout(processingTimerRef.current);
      processingTimerRef.current = null;
    }
  }, []);

  const releaseOwnedStream = useCallback(() => {
    if (mediaStreamRef.current) {
      releaseMediaStream(mediaStreamRef.current);
      mediaStreamRef.current = null;
    }
  }, []);

  const stopListening = useCallback(() => {
    // Explicit manual stop — NEVER auto-restart after this call
    manualStopRef.current = true;
    shouldStayActiveRef.current = false;
    fatalErrorRef.current = false;
    consecutiveRestartFailuresRef.current = 0;
    requestTokenRef.current += 1;
    clearTimers();
    releaseOwnedStream();

    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      rec.onstart = null;
      try {
        rec.stop();
      } catch {
        try {
          rec.abort();
        } catch {
          // Ignore
        }
      }
    }
    setIsRequestingPermission(false);
    setIsListening(false);
    setIsProcessing(false);
    setInterimText('');
    clearActiveSession(ownerIdRef.current);
  }, [clearTimers, releaseOwnedStream]);

  // Passively observe microphone permission changes (never prompts or accesses the microphone)
  useEffect(() => {
    const listener = (next: VoicePermissionState) => {
      setPermissionState(next);
      if (next === 'granted') {
        setIsPermissionBlocked(false);
        setIsPermissionPreviouslyBlocked(false);
      }
    };
    permissionSubscribers.add(listener);
    initPermissionObserver();
    setPermissionState(cachedPermissionState);
    return () => {
      permissionSubscribers.delete(listener);
    };
  }, []);

  // Ensure microphone stops and stream/timers release cleanly on unmount / navigation / modal close
  useEffect(() => {
    return () => {
      manualStopRef.current = true;
      shouldStayActiveRef.current = false;
      requestTokenRef.current += 1;
      clearTimers();
      releaseOwnedStream();
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      if (rec) {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        rec.onstart = null;
        try {
          rec.abort();
        } catch {
          // Ignore
        }
      }
      clearActiveSession(ownerIdRef.current);
    };
  }, [clearTimers, releaseOwnedStream]);

  const beginSpeechRecognition = useCallback(
    (token: number, isRestart = false) => {
      const Ctor = getSpeechRecognitionConstructor();
      if (!Ctor) {
        shouldStayActiveRef.current = false;
        setIsRequestingPermission(false);
        setIsPermissionBlocked(false);
        setIsProcessing(false);
        setError(UNSUPPORTED_VOICE_MESSAGE);
        clearActiveSession(ownerIdRef.current);
        return;
      }

      if (requestTokenRef.current !== token || manualStopRef.current) {
        return;
      }

      // Prevent duplicate active recognition instances
      if (recognitionRef.current) {
        const prev = recognitionRef.current;
        recognitionRef.current = null;
        prev.onresult = null;
        prev.onerror = null;
        prev.onend = null;
        prev.onstart = null;
        try {
          prev.abort();
        } catch {
          // Ignore cleanup errors on superseded instance
        }
      }

      try {
        const recognition = new Ctor();
        const activeLang = getGlobalVoiceLanguage();
        recognition.lang = activeLang;
        // Keep microphone continuously open across short and long pauses until manual Stop
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.maxAlternatives = 3;

        // Only enable on-device recognition when the browser explicitly confirmed the language pack
        // is already available; otherwise use standard Web Speech API so dictation never fails silently.
        const shouldUseLocal = localPackStatusByLang.get(activeLang) === 'available';
        usingLocalProcessRef.current = false;
        if (shouldUseLocal) {
          try {
            if ('processLocally' in recognition) {
              recognition.processLocally = true;
              usingLocalProcessRef.current = true;
            }
          } catch {
            usingLocalProcessRef.current = false;
          }
        } else {
          probeLocalSpeechPack(Ctor, activeLang);
        }

        lastFinalIndexRef.current = -1;
        lastStartAtRef.current = Date.now();

        recognition.onstart = () => {
          if (requestTokenRef.current !== token || manualStopRef.current) return;
          notifyPermissionSubscribers('granted');
          setIsRequestingPermission(false);
          setIsPermissionBlocked(false);
          setIsPermissionPreviouslyBlocked(false);
          setIsProcessing(false);
          setIsListening(true);
          if (!isRestart) {
            setError(null);
          }
        };

        recognition.onresult = (event) => {
          if (requestTokenRef.current !== token || manualStopRef.current) return;
          // Healthy active stream received speech — reset failure guard counter
          consecutiveRestartFailuresRef.current = 0;

          let finalChunk = '';
          let interimChunk = '';
          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const result = event.results[i];
            if (!result) continue;
            let text = result?.[0]?.transcript || '';
            if (!text) continue;
            if (result.isFinal) {
              // Guard against mobile/restarted browsers re-emitting the same final segment index
              if (i <= lastFinalIndexRef.current) continue;
              lastFinalIndexRef.current = i;

              // In phone mode, safely prefer a cleaner numeric alternative if alt[0] has unrecognized words
              if (modeRef.current === 'phone' && result.length > 1) {
                const topParsed = parseSpokenPhoneNumber(text);
                if (topParsed.unrecognizedTokens.length > 0) {
                  for (let a = 1; a < result.length; a += 1) {
                    const altText = result[a]?.transcript || '';
                    if (!altText) continue;
                    const altParsed = parseSpokenPhoneNumber(altText);
                    if (
                      altParsed.digits &&
                      altParsed.unrecognizedTokens.length < topParsed.unrecognizedTokens.length
                    ) {
                      text = altText;
                      break;
                    }
                  }
                }
              }

              // Guard against Android Chrome / restarted sessions emitting the same final text twice
              const now = Date.now();
              if (
                isDuplicateFinalSegment(
                  text,
                  lastFinalTextRef.current,
                  now - lastFinalAtRef.current
                )
              ) {
                continue;
              }
              lastFinalTextRef.current = text;
              lastFinalAtRef.current = now;

              finalChunk += `${text} `;
            } else {
              interimChunk += `${text} `;
            }
          }

          if (interimChunk.trim()) {
            setInterimText(interimChunk.trim());
            setIsProcessing(false);
          } else {
            setInterimText('');
          }

          if (finalChunk.trim()) {
            setInterimText('');
            setIsProcessing(true);
            if (processingTimerRef.current !== null) {
              window.clearTimeout(processingTimerRef.current);
            }
            onFinalResultRef.current(finalChunk.trim());
            processingTimerRef.current = window.setTimeout(() => {
              processingTimerRef.current = null;
              if (requestTokenRef.current === token && shouldStayActiveRef.current) {
                setIsProcessing(false);
              }
            }, 300);
          }
        };

        recognition.onerror = (event) => {
          if (requestTokenRef.current !== token || manualStopRef.current) return;

          // Silence/pause or transient abort while continuous listening is active: DO NOT stop!
          if (
            (event.error === 'no-speech' || event.error === 'aborted') &&
            shouldStayActiveRef.current &&
            !manualStopRef.current
          ) {
            return;
          }

          // If on-device processLocally failed, gracefully fall back to standard Web Speech API automatically
          if (
            usingLocalProcessRef.current &&
            (event.error === 'language-not-supported' ||
              event.error === 'service-not-allowed' ||
              event.error === 'network')
          ) {
            localPackStatusByLang.set(activeLang, 'unavailable');
            usingLocalProcessRef.current = false;
            return; // onend will immediately restart with processLocally disabled
          }

          const isDenied =
            event.error === 'not-allowed' || event.error === 'service-not-allowed';
          const isFatal =
            isDenied ||
            event.error === 'audio-capture' ||
            event.error === 'network' ||
            event.error === 'language-not-supported';

          if (isDenied) {
            const wasDenied = cachedPermissionState === 'denied';
            notifyPermissionSubscribers('denied');
            setIsPermissionBlocked(true);
            setIsPermissionPreviouslyBlocked(wasDenied);
          }

          if (isFatal) {
            fatalErrorRef.current = true;
            shouldStayActiveRef.current = false;
            const msg = mapSpeechErrorToMessage(event.error);
            if (msg) {
              setError(msg);
            }
            clearTimers();
            releaseOwnedStream();
            setIsRequestingPermission(false);
            setIsListening(false);
            setIsProcessing(false);
            setInterimText('');
            recognitionRef.current = null;
            clearActiveSession(ownerIdRef.current);
          }
        };

        recognition.onend = () => {
          if (requestTokenRef.current !== token) return;
          recognitionRef.current = null;

          // Auto-restart seamlessly if browser ended the session while user hasn't clicked Stop
          const elapsedMs = Date.now() - lastStartAtRef.current;
          if (elapsedMs < 450 && !usingLocalProcessRef.current) {
            consecutiveRestartFailuresRef.current += 1;
          } else {
            consecutiveRestartFailuresRef.current = 0;
          }

          if (
            shouldAutoRestartRecognition({
              shouldStayActive: shouldStayActiveRef.current,
              manuallyStopped: manualStopRef.current,
              consecutiveFailures: consecutiveRestartFailuresRef.current,
              fatalError: fatalErrorRef.current,
            })
          ) {
            // Keep Listening UI active across silent restarts — never flash back to inactive/spinner!
            setIsListening(true);
            setIsProcessing(false);
            setInterimText('');
            const delay =
              RESTART_BACKOFF_MS + Math.min(consecutiveRestartFailuresRef.current, 4) * 140;
            restartTimerRef.current = window.setTimeout(() => {
              restartTimerRef.current = null;
              if (
                requestTokenRef.current === token &&
                shouldStayActiveRef.current &&
                !manualStopRef.current &&
                !fatalErrorRef.current
              ) {
                beginSpeechRecognition(token, true);
              }
            }, delay);
            return;
          }

          // Reached stop condition (manual stop, fatal error, or too many instant restarts)
          shouldStayActiveRef.current = false;
          clearTimers();
          releaseOwnedStream();
          setIsRequestingPermission(false);
          setIsListening(false);
          setIsProcessing(false);
          setInterimText('');
          clearActiveSession(ownerIdRef.current);
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch (err: any) {
        const denied = err?.name === 'NotAllowedError' || err?.name === 'SecurityError';
        if (denied) {
          fatalErrorRef.current = true;
          shouldStayActiveRef.current = false;
          clearTimers();
          releaseOwnedStream();
          recognitionRef.current = null;
          clearActiveSession(ownerIdRef.current);
          setIsRequestingPermission(false);
          setIsListening(false);
          setIsProcessing(false);
          const wasDenied = cachedPermissionState === 'denied';
          notifyPermissionSubscribers('denied');
          setIsPermissionBlocked(true);
          setIsPermissionPreviouslyBlocked(wasDenied);
          setError(PERMISSION_BLOCKED_MESSAGE);
        } else if (
          shouldAutoRestartRecognition({
            shouldStayActive: shouldStayActiveRef.current,
            manuallyStopped: manualStopRef.current,
            consecutiveFailures: consecutiveRestartFailuresRef.current + 1,
            fatalError: false,
          })
        ) {
          consecutiveRestartFailuresRef.current += 1;
          restartTimerRef.current = window.setTimeout(() => {
            restartTimerRef.current = null;
            if (
              requestTokenRef.current === token &&
              shouldStayActiveRef.current &&
              !manualStopRef.current
            ) {
              beginSpeechRecognition(token, true);
            }
          }, RESTART_BACKOFF_MS * 2);
        } else {
          shouldStayActiveRef.current = false;
          clearTimers();
          releaseOwnedStream();
          recognitionRef.current = null;
          clearActiveSession(ownerIdRef.current);
          setIsRequestingPermission(false);
          setIsListening(false);
          setIsProcessing(false);
          setError('Unable to start voice typing. Please check microphone permissions or retry.');
        }
      }
    },
    [clearTimers, releaseOwnedStream]
  );

  const startListening = useCallback(
    (options?: StartListeningOptions) => {
      const forcePrompt = Boolean(options?.forcePrompt);
      clearTimers();
      setError(null);
      setIsPermissionBlocked(false);
      setIsPermissionPreviouslyBlocked(false);
      setInterimText('');
      setIsProcessing(false);

      if (!isSecureVoiceContext()) {
        setError(INSECURE_CONTEXT_MESSAGE);
        return;
      }

      const Ctor = getSpeechRecognitionConstructor();
      if (!Ctor) {
        setError(UNSUPPORTED_VOICE_MESSAGE);
        return;
      }

      // If browser already recorded a Block decision, show the settings dialog immediately
      // instead of calling getUserMedia repeatedly in a loop.
      if (!forcePrompt && cachedPermissionState === 'denied') {
        setIsPermissionBlocked(true);
        setIsPermissionPreviouslyBlocked(true);
        setError(PERMISSION_BLOCKED_MESSAGE);
        return;
      }

      // Stop any other field currently listening or waiting for permission
      registerActiveSession(ownerIdRef.current, stopListening);
      requestTokenRef.current += 1;
      const myToken = requestTokenRef.current;

      manualStopRef.current = false;
      fatalErrorRef.current = false;
      shouldStayActiveRef.current = true;
      consecutiveRestartFailuresRef.current = 0;
      lastFinalTextRef.current = '';
      lastFinalAtRef.current = 0;

      if (forcePrompt) {
        notifyPermissionSubscribers('prompt');
      }

      // Start Web Speech API SYNCHRONOUSLY inside the user's click/tap gesture!
      // Calling getUserMedia().then(() => recognition.start()) breaks transient user activation
      // on iOS/iPadOS Safari and some Android Chrome PWA builds, causing silent start failures.
      // Web Speech API triggers its own native browser microphone permission prompt cleanly.
      setIsRequestingPermission(cachedPermissionState !== 'granted' && !micPermissionGrantedInSession);
      beginSpeechRecognition(myToken);
    },
    [clearTimers, stopListening, beginSpeechRecognition]
  );

  const toggleListening = useCallback(() => {
    if (isListening || isProcessing || isRequestingPermission || shouldStayActiveRef.current) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, isProcessing, isRequestingPermission, startListening, stopListening]);

  const clearError = useCallback(() => {
    setError(null);
    setIsPermissionBlocked(false);
    setIsPermissionPreviouslyBlocked(false);
  }, []);

  const voiceStatus: VoiceStatus = isRequestingPermission
    ? 'requesting'
    : isProcessing
    ? 'processing'
    : isListening
    ? 'listening'
    : 'stopped';

  return {
    isSupported,
    permissionState,
    isRequestingPermission,
    isPermissionBlocked,
    isPermissionPreviouslyBlocked,
    isListening,
    isProcessing,
    voiceStatus,
    interimText,
    error,
    language,
    setLanguage,
    startListening,
    stopListening,
    toggleListening,
    clearError,
  };
}
