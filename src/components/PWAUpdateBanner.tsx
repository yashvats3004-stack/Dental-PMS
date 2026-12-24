import React, { useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export function PWAUpdateBanner() {
  const [updating, setUpdating] = useState(false);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;

      const checkForUpdate = () => {
        if (typeof navigator !== 'undefined' && !navigator.onLine) return;
        registration.update().catch(() => {
          // Ignore transient network errors while checking for updates
        });
      };

      const intervalId = window.setInterval(checkForUpdate, 30 * 60 * 1000);
      const onVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
          checkForUpdate();
        }
      };
      document.addEventListener('visibilitychange', onVisibilityChange);

      window.addEventListener(
        'beforeunload',
        () => {
          window.clearInterval(intervalId);
          document.removeEventListener('visibilitychange', onVisibilityChange);
        },
        { once: true }
      );
    },
  });

  if (!needRefresh) {
    return null;
  }

  const handleSafeUpdate = async () => {
    setUpdating(true);
    try {
      await updateServiceWorker(true);
    } catch {
      setUpdating(false);
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed top-safe-offset left-3 right-3 sm:left-auto sm:right-5 sm:max-w-md z-[80] rounded-[20px] border border-[#C6A46A]/45 bg-[#FFFEFB] p-4 shadow-[0_16px_40px_rgba(20,43,60,0.16)]"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8D6B3]/45 text-[#9B7B42]">
          <RefreshCw className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#142B3C]">New DentFlow update ready</p>
              <p className="text-[11px] text-[#68747C] mt-0.5 leading-relaxed">
                Reload safely when finished with your current entry. Your Google Drive data and
                sign-in stay intact.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setNeedRefresh(false)}
              aria-label="Dismiss update notification"
              className="rounded-lg p-1 text-[#68747C] hover:bg-[#EFECE4] hover:text-[#142B3C] shrink-0 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              disabled={updating}
              onClick={handleSafeUpdate}
              className="df-btn-primary min-h-[38px] px-3.5 py-1.5 text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#E8D6B3] ${updating ? 'animate-spin' : ''}`} />
              <span>{updating ? 'Updating...' : 'Reload & Update'}</span>
            </button>
            <button
              type="button"
              disabled={updating}
              onClick={() => setNeedRefresh(false)}
              className="df-btn-secondary min-h-[38px] px-3.5 py-1.5 text-xs"
            >
              Later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
