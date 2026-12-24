import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw, SignalLow, Wifi, WifiOff } from 'lucide-react';
import { useNetworkStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const { isOnline, isSlowConnection } = useNetworkStatus();
  const wasOfflineRef = useRef(false);
  const [justReconnected, setJustReconnected] = useState(false);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!isOnline) {
      wasOfflineRef.current = true;
      setJustReconnected(false);
      return;
    }
    if (wasOfflineRef.current) {
      wasOfflineRef.current = false;
      setJustReconnected(true);
      const timer = window.setTimeout(() => setJustReconnected(false), 3500);
      return () => window.clearTimeout(timer);
    }
  }, [isOnline]);

  const handleRetry = () => {
    setChecking(true);
    window.setTimeout(() => {
      setChecking(false);
      if (navigator.onLine && !isOnline) {
        window.dispatchEvent(new Event('online'));
      }
    }, 500);
  };

  if (!isOnline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="no-print border-b border-[#B98742]/30 bg-[#FBF5E8] px-4 py-2 text-xs text-[#8C6328] flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 text-center"
      >
        <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#B98742]" />
        <span>
          Offline — open forms stay on screen, but saving and syncing require internet.
        </span>
        <button
          type="button"
          onClick={handleRetry}
          disabled={checking}
          className="inline-flex items-center gap-1 rounded-md border border-[#B98742]/40 bg-[#B98742]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#8C6328] hover:bg-[#B98742]/25 transition-colors disabled:opacity-60"
        >
          <RefreshCw className={`h-3 w-3 ${checking ? 'animate-spin' : ''}`} />
          <span>{checking ? 'Checking…' : 'Retry'}</span>
        </button>
      </div>
    );
  }

  if (justReconnected) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="no-print border-b border-[#247A63]/30 bg-[#ECF5F1] px-4 py-1.5 text-xs font-medium text-[#1D6350] flex items-center justify-center gap-2 text-center"
      >
        <Wifi className="h-3.5 w-3.5 shrink-0 text-[#247A63]" />
        <span>Back online. You can continue saving and syncing clinic records.</span>
      </div>
    );
  }

  if (isSlowConnection) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="no-print border-b border-[#E5DFD3] bg-[#EFECE4] px-4 py-1.5 text-[11px] text-[#3C4D58] flex items-center justify-center gap-2 text-center"
      >
        <SignalLow className="h-3.5 w-3.5 shrink-0 text-[#9B7B42]" />
        <span>Low-bandwidth connection detected — screens load progressively to save data.</span>
      </div>
    );
  }

  return null;
}
