// Client-side Google Picker API loader & spreadsheet selector.
// Uses only the OAuth access token granted for the non-sensitive `drive.file` scope.

export interface PickedSpreadsheet {
  id: string;
  name: string;
  url?: string;
}

interface GooglePickerDoc {
  id?: string;
  name?: string;
  mimeType?: string;
  url?: string;
}

interface GooglePickerResponse {
  action?: string;
  docs?: GooglePickerDoc[];
}

interface GooglePickerWindow extends Window {
  gapi?: {
    load: (api: string, callback: () => void | { callback: () => void; onerror?: () => void }) => void;
  };
  google?: {
    picker?: {
      ViewId: {
        SPREADSHEETS: string;
        DOCS: string;
      };
      Action: {
        PICKED: string;
        CANCEL: string;
      };
      DocsView: new (viewId: string) => {
        setMimeTypes: (mimeTypes: string) => unknown;
        setIncludeFolders: (enabled: boolean) => unknown;
        setSelectFolderEnabled: (enabled: boolean) => unknown;
      };
      PickerBuilder: new () => {
        addView: (view: unknown) => any;
        setOAuthToken: (token: string) => any;
        setCallback: (cb: (data: GooglePickerResponse) => void) => any;
        setOrigin: (origin: string) => any;
        setTitle: (title: string) => any;
        build: () => { setVisible: (visible: boolean) => void };
      };
    };
  };
}

const GAPI_SCRIPT_SRC = 'https://apis.google.com/js/api.js';
const GOOGLE_SPREADSHEET_MIME = 'application/vnd.google-apps.spreadsheet';

let gapiLoadPromise: Promise<void> | null = null;

function loadGoogleApiScript(): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Google Picker is only available in the browser.'));
  }

  const win = window as GooglePickerWindow;
  if (win.google?.picker) {
    return Promise.resolve();
  }

  if (gapiLoadPromise) {
    return gapiLoadPromise;
  }

  gapiLoadPromise = new Promise<void>((resolve, reject) => {
    const finishLoadPicker = () => {
      if (!win.gapi?.load) {
        gapiLoadPromise = null;
        reject(new Error('Google API script loaded, but gapi.load is unavailable.'));
        return;
      }

      const timeout = window.setTimeout(() => {
        gapiLoadPromise = null;
        reject(new Error('Timed out while loading Google Picker. Please check your network and retry.'));
      }, 15000);

      try {
        win.gapi.load('picker', () => {
          window.clearTimeout(timeout);
          if (!win.google?.picker) {
            gapiLoadPromise = null;
            reject(new Error('Google Picker module failed to initialize.'));
            return;
          }
          resolve();
        });
      } catch (err) {
        window.clearTimeout(timeout);
        gapiLoadPromise = null;
        reject(err instanceof Error ? err : new Error('Failed to load Google Picker.'));
      }
    };

    if (win.gapi?.load) {
      finishLoadPicker();
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${GAPI_SCRIPT_SRC}"]`
    );
    if (existingScript) {
      existingScript.addEventListener('load', finishLoadPicker, { once: true });
      existingScript.addEventListener(
        'error',
        () => {
          gapiLoadPromise = null;
          reject(
            new Error(
              'Unable to load Google Picker from apis.google.com. Please check your connection or content blocker.'
            )
          );
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = GAPI_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = finishLoadPicker;
    script.onerror = () => {
      gapiLoadPromise = null;
      reject(
        new Error(
          'Unable to load Google Picker from apis.google.com. Please check your connection or content blocker.'
        )
      );
    };
    document.head.appendChild(script);
  });

  return gapiLoadPromise;
}

export function getPickerOrigin(): string {
  if (typeof window === 'undefined') return '';
  return window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0
    ? window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1]
    : window.location.origin;
}

export async function openGoogleSpreadsheetPicker(params: {
  accessToken: string;
  title?: string;
}): Promise<PickedSpreadsheet | null> {
  if (!params.accessToken) {
    throw new Error('Your Google session has expired. Please sign in again before selecting a spreadsheet.');
  }

  await loadGoogleApiScript();

  const win = window as GooglePickerWindow;
  const pickerApi = win.google?.picker;
  if (!pickerApi) {
    throw new Error('Google Picker is unavailable in this browser.');
  }

  const pickerOrigin = getPickerOrigin();

  return new Promise<PickedSpreadsheet | null>((resolve, reject) => {
    try {
      const sheetsView = new pickerApi.DocsView(pickerApi.ViewId.SPREADSHEETS);
      sheetsView.setMimeTypes(GOOGLE_SPREADSHEET_MIME);
      sheetsView.setIncludeFolders(true);
      sheetsView.setSelectFolderEnabled(false);

      const builder = new pickerApi.PickerBuilder()
        .addView(sheetsView)
        .setOAuthToken(params.accessToken)
        .setOrigin(pickerOrigin)
        .setTitle(params.title || 'Select your DentFlow PMS Google Spreadsheet')
        .setCallback((data: GooglePickerResponse) => {
          if (data.action === pickerApi.Action.PICKED) {
            const doc = data.docs?.[0];
            if (!doc?.id) {
              reject(new Error('No valid Google Spreadsheet ID was returned by Google Picker.'));
              return;
            }
            if (doc.mimeType && doc.mimeType !== GOOGLE_SPREADSHEET_MIME) {
              reject(new Error('Please select a Google Spreadsheet file.'));
              return;
            }
            resolve({
              id: doc.id,
              name: doc.name || 'Selected Google Spreadsheet',
              url: doc.url,
            });
          } else if (data.action === pickerApi.Action.CANCEL) {
            resolve(null);
          }
        });

      const picker = builder.build();
      picker.setVisible(true);
    } catch (err) {
      reject(
        err instanceof Error
          ? err
          : new Error('Unable to open Google Picker. Please verify popups are allowed and try again.')
      );
    }
  });
}
