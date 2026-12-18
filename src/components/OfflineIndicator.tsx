import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-950 flex items-center justify-center gap-2 text-center"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-700" />
      <span>
        You are offline. Reconnect to load or save patient records, prescriptions, and invoices with
        Google Sheets.
      </span>
    </div>
  );
}
