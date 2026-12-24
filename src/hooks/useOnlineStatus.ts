import { useEffect, useState } from 'react';

interface NetworkInformationLike {
  effectiveType?: string;
  saveData?: boolean;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

export interface NetworkStatus {
  isOnline: boolean;
  isSlowConnection: boolean;
  saveData: boolean;
}

function readNetworkConnection(): { isSlowConnection: boolean; saveData: boolean } {
  if (typeof navigator === 'undefined') {
    return { isSlowConnection: false, saveData: false };
  }
  const conn = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
  if (!conn) {
    return { isSlowConnection: false, saveData: false };
  }
  const eff = (conn.effectiveType || '').toLowerCase();
  const saveData = Boolean(conn.saveData);
  const isSlowConnection = saveData || eff === 'slow-2g' || eff === '2g';
  return { isSlowConnection, saveData };
}

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return online;
}

export function useNetworkStatus(): NetworkStatus {
  const isOnline = useOnlineStatus();
  const [connInfo, setConnInfo] = useState(() => readNetworkConnection());

  useEffect(() => {
    const conn =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & { connection?: NetworkInformationLike }).connection
        : undefined;
    if (!conn?.addEventListener) return;

    const handleChange = () => setConnInfo(readNetworkConnection());
    conn.addEventListener('change', handleChange);
    return () => {
      conn.removeEventListener?.('change', handleChange);
    };
  }, []);

  return {
    isOnline,
    isSlowConnection: isOnline && connInfo.isSlowConnection,
    saveData: connInfo.saveData,
  };
}
