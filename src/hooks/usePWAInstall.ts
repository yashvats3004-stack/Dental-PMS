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

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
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
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(detectStandalone);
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
    setIsInstalled(detectStandalone());
    setIsIOS(detectIOS());
    setPlatformGuide(detectPlatformGuide());

    // Check installed related apps on supported browsers
    const nav = window.navigator as Navigator & {
      getInstalledRelatedApps?: () => Promise<Array<{ id?: string; platform?: string }>>;
    };
    if (typeof nav.getInstalledRelatedApps === 'function') {
      nav
        .getInstalledRelatedApps()
        .then((apps) => {
          if (Array.isArray(apps) && apps.length > 0) {
            setIsInstalled(true);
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
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
    };

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    mediaStandalone.addEventListener?.('change', onDisplayChange);
    mediaMinimal.addEventListener?.('change', onDisplayChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
      mediaStandalone.removeEventListener?.('change', onDisplayChange);
      mediaMinimal.removeEventListener?.('change', onDisplayChange);
    };
  }, []);

  const promptToInstall = useCallback(async () => {
    if (!deferredPrompt) return 'unavailable' as const;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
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
