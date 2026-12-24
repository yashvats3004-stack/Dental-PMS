import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  inMemoryPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  type Persistence,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
] as const;

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Strictly in-memory OAuth access token cache (NEVER persisted to localStorage/sessionStorage).
// Firebase Auth user identity persists separately via browserLocalPersistence (IndexedDB / localStorage).
let cachedAccessToken: string | null = null;
let isSigningIn = false;
let persistencePromise: Promise<string> | null = null;

/**
 * Initializes the strongest available Firebase Auth persistence before reading auth state
 * or rendering protected routes. Falls back gracefully if IndexedDB or storage is blocked
 * (e.g., restricted iOS Safari private mode or strict browser privacy settings).
 */
export const ensureAuthPersistence = (): Promise<string> => {
  if (persistencePromise) return persistencePromise;

  const candidates: Array<{ name: string; persistence: Persistence }> = [
    { name: 'browserLocal', persistence: browserLocalPersistence },
    { name: 'indexedDB', persistence: indexedDBLocalPersistence },
    { name: 'browserSession', persistence: browserSessionPersistence },
    { name: 'inMemory', persistence: inMemoryPersistence },
  ];

  persistencePromise = (async () => {
    for (const candidate of candidates) {
      try {
        await setPersistence(auth, candidate.persistence);
        return candidate.name;
      } catch {
        // Try next supported persistence mechanism safely
      }
    }
    return 'inMemory';
  })();

  return persistencePromise;
};

function createGoogleProvider(forceConsent = false, loginHint?: string | null): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of WORKSPACE_SCOPES) {
    provider.addScope(scope);
  }
  const params: Record<string, string> = {};
  if (forceConsent) {
    params.prompt = 'consent select_account';
  } else if (loginHint?.trim()) {
    params.login_hint = loginHint.trim();
  } else {
    params.prompt = 'select_account';
  }
  provider.setCustomParameters(params);
  return provider;
}

/**
 * Initializes Firebase Auth persistence and subscribes to session changes.
 * Waits for persistence initialization and authStateReady() before reporting signed-out
 * state so the login screen never flashes while a persisted session is being restored.
 */
export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthNeedsToken?: (user: User | null) => void,
  onPersistenceError?: (message: string) => void
): (() => void) => {
  let cancelled = false;
  let unsubscribe: (() => void) | null = null;

  ensureAuthPersistence()
    .then(async (mode) => {
      if (cancelled) return;
      if (mode === 'inMemory') {
        onPersistenceError?.(
          'Browser storage is restricted on this device. You can still sign in, though you may need to sign in again after closing the app.'
        );
      }

      try {
        if (typeof auth.authStateReady === 'function') {
          await auth.authStateReady();
        }
      } catch {
        // IndexedDB/storage read error — continue safely into onAuthStateChanged
      }
      if (cancelled) return;

      unsubscribe = onAuthStateChanged(
        auth,
        (user: User | null) => {
          if (cancelled) return;
          if (user) {
            if (cachedAccessToken) {
              onAuthSuccess?.(user, cachedAccessToken);
            } else if (!isSigningIn) {
              onAuthNeedsToken?.(user);
            }
          } else {
            cachedAccessToken = null;
            onAuthNeedsToken?.(null);
          }
        },
        () => {
          if (cancelled) return;
          cachedAccessToken = null;
          onAuthNeedsToken?.(null);
        }
      );
    })
    .catch(() => {
      if (cancelled) return;
      onAuthNeedsToken?.(null);
    });

  return () => {
    cancelled = true;
    if (unsubscribe) {
      unsubscribe();
      unsubscribe = null;
    }
  };
};

export const googleSignIn = async (
  forceConsent = false,
  loginHint?: string | null
): Promise<{ user: User; accessToken: string }> => {
  isSigningIn = true;
  try {
    await ensureAuthPersistence();
    const provider = createGoogleProvider(forceConsent, loginHint);
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      const err = new Error(
        'Google Sign-In succeeded, but no Google Drive access token was returned. Please retry and approve file access for DentFlow PMS.'
      ) as Error & { code?: string };
      err.code = 'MISSING_SCOPES';
      throw err;
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => cachedAccessToken;

export const clearAccessToken = (): void => {
  cachedAccessToken = null;
};

export const logoutGoogle = async (): Promise<void> => {
  cachedAccessToken = null;
  await auth.signOut();
};

export function formatFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const rawMessage = err instanceof Error ? err.message : '';
  const currentHost =
    typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : 'this domain';

  switch (code) {
    case 'auth/unauthorized-domain':
      return `This domain (${currentHost}) is not authorized in Firebase Authentication. Add "${currentHost}" under Firebase Console → Authentication → Settings → Authorized domains, then retry.`;
    case 'auth/operation-not-allowed':
      return 'Google Sign-In is not enabled in Firebase Authentication. Enable the Google provider under Firebase Console → Authentication → Sign-in method.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google Sign-In popup. Please allow popups for this site and click Continue with Google again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in popup was closed before completing authorization. Please try again.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Google authentication servers. Check your internet connection or disable strict popup/tracker blockers and retry.';
    case 'auth/user-disabled':
      return 'This Google account has been disabled in Firebase Authentication.';
    case 'auth/web-storage-unsupported':
      return 'Browser storage is disabled or blocked. Please enable cookies/site data for DentFlow PMS so your session can stay signed in.';
    default:
      return rawMessage || 'Google authentication failed. Please try again.';
  }
}
