import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type InstallPlatformGuide =
  | 'ios'
  | 'macos-safari'
  | 'android-chromium'
  | 'desktop-chromium'
  | 'unsupported';

const DISMISS_STORAGE_KEY = 'dentflow_pwa_install_dismissed_v1';

// Global capture so beforeinstallprompt is never missed while user is on LoginScreen
let globalDeferredPrompt: BeforeInstallPromptEvent | null = null;
let globalInstalled = false;
const listeners = new Set<() => void>();

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

if (typeof window !== 'undefined') {
  globalInstalled = detectStandalone();

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    globalDeferredPrompt = e as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    globalInstalled = true;
    globalDeferredPrompt = null;
    notifyListeners();
  });
}

function detectIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isAppleMobile = /iPhone|iPad|iPod/i.test(ua);
  const isIpadOS =
    navigator.platform === 'MacIntel' &&
    typeof navigator.maxTouchPoints === 'number' &&
    navigator.maxTouchPoints > 1;
  return isAppleMobile || isIpadOS;
}

function detectPlatformGuide(): InstallPlatformGuide {
  if (typeof navigator === 'undefined') return 'unsupported';
  if (detectIOS()) return 'ios';

  const ua = navigator.userAgent || '';
  const isFirefox = /Firefox|FxiOS/i.test(ua);
  if (isFirefox) return 'unsupported';

  const isSafari = /Safari/i.test(ua) && !/Chrome|Chromium|Edg|OPR|CriOS|FxiOS/i.test(ua);
  const isMac = /Macintosh|Mac OS X/i.test(ua);
  if (isSafari && isMac) return 'macos-safari';

  const isAndroid = /Android/i.test(ua);
  const isChromium = /Chrome|Chromium|Edg|SamsungBrowser/i.test(ua);
  if (isAndroid && isChromium) return 'android-chromium';
  if (isChromium) return 'desktop-chromium';

  return 'unsupported';
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => globalDeferredPrompt
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(
    () => globalInstalled || detectStandalone()
  );
  const [isIOS, setIsIOS] = useState<boolean>(detectIOS);
  const [platformGuide, setPlatformGuide] = useState<InstallPlatformGuide>(detectPlatformGuide);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return (
        typeof sessionStorage !== 'undefined' &&
        sessionStorage.getItem(DISMISS_STORAGE_KEY) === '1'
      );
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const syncGlobal = () => {
      setDeferredPrompt(globalDeferredPrompt);
      setIsInstalled(globalInstalled || detectStandalone());
    };

    syncGlobal();
    setIsIOS(detectIOS());
    setPlatformGuide(detectPlatformGuide());
    listeners.add(syncGlobal);

    const nav = window.navigator as Navigator & {
      getInstalledRelatedApps?: () => Promise<Array<{ id?: string; platform?: string }>>;
    };
    if (typeof nav.getInstalledRelatedApps === 'function') {
      nav
        .getInstalledRelatedApps()
        .then((apps) => {
          if (Array.isArray(apps) && apps.length > 0) {
            globalInstalled = true;
            notifyListeners();
          }
        })
        .catch(() => {
          // Ignore browser restrictions
        });
    }

    const mediaStandalone = window.matchMedia('(display-mode: standalone)');
    const mediaMinimal = window.matchMedia('(display-mode: minimal-ui)');
    const onDisplayChange = () => {
      if (detectStandalone()) {
        globalInstalled = true;
        globalDeferredPrompt = null;
        notifyListeners();
      }
    };

    mediaStandalone.addEventListener?.('change', onDisplayChange);
    mediaMinimal.addEventListener?.('change', onDisplayChange);

    return () => {
      listeners.delete(syncGlobal);
      mediaStandalone.removeEventListener?.('change', onDisplayChange);
      mediaMinimal.removeEventListener?.('change', onDisplayChange);
    };
  }, []);

  const promptToInstall = useCallback(async () => {
    const promptEvt = deferredPrompt || globalDeferredPrompt;
    if (!promptEvt) return 'unavailable' as const;
    await promptEvt.prompt();
    const { outcome } = await promptEvt.userChoice;
    if (outcome === 'accepted') {
      globalInstalled = true;
      globalDeferredPrompt = null;
      notifyListeners();
      return 'accepted' as const;
    }
    return 'dismissed' as const;
  }, [deferredPrompt]);

  const dismissPrompt = useCallback(() => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_STORAGE_KEY, '1');
    } catch {
      // Ignore storage failures
    }
  }, []);

  const canPromptNative = Boolean(deferredPrompt) && !isInstalled;
  const canShowIOSGuide = isIOS && !isInstalled && !canPromptNative;

  return {
    isInstalled,
    isIOS,
    platformGuide,
    canPromptNative,
    canShowIOSGuide,
    canOfferInstall: !isInstalled,
    dismissed,
    promptToInstall,
    dismissPrompt,
  };
}
