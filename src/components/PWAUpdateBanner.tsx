import React, { useState } from 'react';
import { RefreshCw, Sparkles, X } from 'lucide-react';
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

      // Check every 30 minutes and whenever app returns to foreground
      const intervalId = window.setInterval(checkForUpdate, 30 * 60 * 1000);
      const onVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
          checkForUpdate();
        }
      };
      document.addEventListener('visibilitychange', onVisibilityChange);

      // Keep cleanup harmlessly scoped to window lifetime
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
      className="no-print fixed top-3 left-3 right-3 sm:left-auto sm:right-5 sm:max-w-md z-[80] rounded-2xl border border-teal-200 bg-white p-4 shadow-xl ring-1 ring-slate-900/5"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-slate-900">
                New DentFlow PMS update ready
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                Reload safely when finished with your current entry. Your Google Drive data and sign-in
                stay intact.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setNeedRefresh(false)}
              aria-label="Dismiss update notification"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              disabled={updating}
              onClick={handleSafeUpdate}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${updating ? 'animate-spin' : ''}`} />
              <span>{updating ? 'Updating...' : 'Reload & Update'}</span>
            </button>
            <button
              type="button"
              disabled={updating}
              onClick={() => setNeedRefresh(false)}
              className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
