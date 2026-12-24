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
      className="no-print fixed top-safe-offset left-3 right-3 sm:left-auto sm:right-5 sm:max-w-md z-[80] rounded-2xl border border-[#D6B46A]/35 bg-[#171C22] p-4 shadow-[0_14px_36px_rgba(0,0,0,0.6)]"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D6B46A]/15 text-[#D6B46A]">
          <RefreshCw className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#F5F5F2]">
                New DentFlow update ready
              </p>
              <p className="text-[11px] text-[#A6ADB7] mt-0.5 leading-relaxed">
                Reload safely when finished with your current entry. Your Google Drive data and
                sign-in stay intact.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setNeedRefresh(false)}
              aria-label="Dismiss update notification"
              className="rounded-lg p-1 text-[#A6ADB7] hover:bg-white/[0.06] hover:text-[#F5F5F2] shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              disabled={updating}
              onClick={handleSafeUpdate}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-[#D6B46A] px-3 py-1.5 text-xs font-semibold text-[#0B0D10] hover:bg-[#E8CC8D] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${updating ? 'animate-spin' : ''}`} />
              <span>{updating ? 'Updating...' : 'Reload & Update'}</span>
            </button>
            <button
              type="button"
              disabled={updating}
              onClick={() => setNeedRefresh(false)}
              className="min-h-[36px] rounded-lg border border-white/12 bg-[#1D242C] px-3 py-1.5 text-xs font-medium text-[#C7CDD6] hover:bg-[#252E38]"
            >
              Later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
