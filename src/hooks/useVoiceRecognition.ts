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
export type VoicePermissionState = 'prompt' | 'granted' | 'denied' | 'unknown';
export type BrowserKind =
  | 'chrome-android'
  | 'chrome-desktop'
  | 'edge'
  | 'safari-ios'
  | 'safari-mac'
  | 'other';

const VOICE_LANG_STORAGE_KEY = 'dentflow.voice.lang.v1';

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
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: ((this: SpeechRecognitionInstanceLike, ev: Event) => void) | null;
  onresult: ((this: SpeechRecognitionInstanceLike, ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((this: SpeechRecognitionInstanceLike, ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: ((this: SpeechRecognitionInstanceLike, ev: Event) => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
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
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [language, setLanguage] = useVoiceLanguage();

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const requestTokenRef = useRef(0);
  const lastFinalIndexRef = useRef(-1);
  const modeRef = useRef<VoiceInputMode>(mode);
  modeRef.current = mode;
  const onFinalResultRef = useRef(onFinalResult);
  onFinalResultRef.current = onFinalResult;

  const releaseOwnedStream = useCallback(() => {
    if (mediaStreamRef.current) {
      releaseMediaStream(mediaStreamRef.current);
      mediaStreamRef.current = null;
    }
  }, []);

  const stopListening = useCallback(() => {
    // Invalidate any pending getUserMedia request so it won't start listening after user stopped
    requestTokenRef.current += 1;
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
    setInterimText('');
    clearActiveSession(ownerIdRef.current);
  }, [releaseOwnedStream]);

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

  // Ensure microphone stops and stream is released cleanly on unmount / navigation / modal close
  useEffect(() => {
    return () => {
      requestTokenRef.current += 1;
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
  }, [releaseOwnedStream]);

  const beginSpeechRecognition = useCallback(
    (token: number) => {
      const Ctor = getSpeechRecognitionConstructor();
      if (!Ctor) {
        setIsRequestingPermission(false);
        setIsPermissionBlocked(false);
        setError(UNSUPPORTED_VOICE_MESSAGE);
        clearActiveSession(ownerIdRef.current);
        return;
      }

      if (requestTokenRef.current !== token) {
        return;
      }

      try {
        const recognition = new Ctor();
        recognition.lang = getGlobalVoiceLanguage();
        recognition.continuous = false; // Auto-stop cleanly after speech ends
        recognition.interimResults = true;
        recognition.maxAlternatives = 3;
        lastFinalIndexRef.current = -1;

        recognition.onstart = () => {
          if (requestTokenRef.current !== token) return;
          setIsRequestingPermission(false);
          setIsPermissionBlocked(false);
          setIsPermissionPreviouslyBlocked(false);
          setIsListening(true);
          setError(null);
        };

        recognition.onresult = (event) => {
          if (requestTokenRef.current !== token) return;
          let finalChunk = '';
          let interimChunk = '';
          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const result = event.results[i];
            if (!result) continue;
            let text = result?.[0]?.transcript || '';
            if (!text) continue;
            if (result.isFinal) {
              // Guard against mobile browsers re-emitting the same final segment index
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
              finalChunk += `${text} `;
            } else {
              interimChunk += `${text} `;
            }
          }

          if (interimChunk.trim()) {
            setInterimText(interimChunk.trim());
          } else {
            setInterimText('');
          }

          if (finalChunk.trim()) {
            setInterimText('');
            onFinalResultRef.current(finalChunk.trim());
          }
        };

        recognition.onerror = (event) => {
          if (requestTokenRef.current !== token) return;
          const isDenied =
            event.error === 'not-allowed' || event.error === 'service-not-allowed';
          if (isDenied) {
            const wasDenied = cachedPermissionState === 'denied';
            notifyPermissionSubscribers('denied');
            setIsPermissionBlocked(true);
            setIsPermissionPreviouslyBlocked(wasDenied);
          }
          const msg = mapSpeechErrorToMessage(event.error);
          if (msg) {
            setError(msg);
          }
          releaseOwnedStream();
          setIsRequestingPermission(false);
          setIsListening(false);
          setInterimText('');
          recognitionRef.current = null;
          clearActiveSession(ownerIdRef.current);
        };

        recognition.onend = () => {
          if (requestTokenRef.current !== token) return;
          releaseOwnedStream();
          setIsRequestingPermission(false);
          setIsListening(false);
          setInterimText('');
          recognitionRef.current = null;
          clearActiveSession(ownerIdRef.current);
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch (err: any) {
        releaseOwnedStream();
        recognitionRef.current = null;
        clearActiveSession(ownerIdRef.current);
        setIsRequestingPermission(false);
        setIsListening(false);
        const denied = err?.name === 'NotAllowedError' || err?.name === 'SecurityError';
        if (denied) {
          const wasDenied = cachedPermissionState === 'denied';
          notifyPermissionSubscribers('denied');
          setIsPermissionBlocked(true);
          setIsPermissionPreviouslyBlocked(wasDenied);
          setError(PERMISSION_BLOCKED_MESSAGE);
        } else {
          setError('Unable to start voice typing. Please check microphone permissions or retry.');
        }
      }
    },
    [releaseOwnedStream]
  );

  const startListening = useCallback(
    (options?: StartListeningOptions) => {
      const forcePrompt = Boolean(options?.forcePrompt);
      setError(null);
      setIsPermissionBlocked(false);
      setIsPermissionPreviouslyBlocked(false);
      setInterimText('');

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

      // If permission is already granted (or browser lacks getUserMedia),
      // start Web Speech API directly without re-prompting.
      if (
        !forcePrompt &&
        (cachedPermissionState === 'granted' ||
          micPermissionGrantedInSession ||
          !isGetUserMediaSupported())
      ) {
        beginSpeechRecognition(myToken);
        return;
      }

      if (!isGetUserMediaSupported()) {
        beginSpeechRecognition(myToken);
        return;
      }

      // Trigger the browser's native microphone permission popup synchronously inside the click gesture
      const startedAt = Date.now();
      const priorState = cachedPermissionState;
      setIsRequestingPermission(true);
      let permissionPromise: Promise<MediaStream>;
      try {
        permissionPromise = navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (err: any) {
        setIsRequestingPermission(false);
        clearActiveSession(ownerIdRef.current);
        const mapped = mapMediaErrorToState(err?.name);
        if (mapped.isPermissionBlocked) {
          notifyPermissionSubscribers('denied');
          setIsPermissionPreviouslyBlocked(priorState === 'denied' || forcePrompt);
        }
        setIsPermissionBlocked(mapped.isPermissionBlocked);
        setError(mapped.message);
        return;
      }

      permissionPromise
        .then((stream) => {
          // Hold briefly in ref and immediately release tracks before handing off to SpeechRecognition
          // so Android Chrome does not block speech capture and zero audio is ever kept/recorded.
          mediaStreamRef.current = stream;
          releaseOwnedStream();

          if (requestTokenRef.current !== myToken) {
            return;
          }

          notifyPermissionSubscribers('granted');
          setIsRequestingPermission(false);
          setIsPermissionBlocked(false);
          setIsPermissionPreviouslyBlocked(false);
          beginSpeechRecognition(myToken);
        })
        .catch((err: any) => {
          releaseOwnedStream();
          if (requestTokenRef.current !== myToken) {
            return;
          }

          setIsRequestingPermission(false);
          setIsListening(false);
          clearActiveSession(ownerIdRef.current);

          const mapped = mapMediaErrorToState(err?.name);
          if (mapped.isPermissionBlocked) {
            const elapsedMs = Date.now() - startedAt;
            notifyPermissionSubscribers('denied');
            setIsPermissionPreviouslyBlocked(
              priorState === 'denied' || (forcePrompt && elapsedMs < 350)
            );
          }
          setIsPermissionBlocked(mapped.isPermissionBlocked);
          setError(mapped.message);
        });
    },
    [stopListening, beginSpeechRecognition, releaseOwnedStream]
  );

  const toggleListening = useCallback(() => {
    if (isListening || isRequestingPermission) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, isRequestingPermission, startListening, stopListening]);

  const clearError = useCallback(() => {
    setError(null);
    setIsPermissionBlocked(false);
    setIsPermissionPreviouslyBlocked(false);
  }, []);

  return {
    isSupported,
    permissionState,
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
  };
}
