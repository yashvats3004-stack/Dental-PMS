// Per-account persistence helper for the selected Google Spreadsheet ID.
// Stores ONLY the non-secret spreadsheet ID and display name — NEVER stores OAuth tokens or patient data.

export interface SavedSpreadsheetSelection {
  spreadsheetId: string;
  spreadsheetName?: string;
  updatedAt: string;
}

const STORAGE_PREFIX = 'dentflow_selected_sheet_v1:';
const SPREADSHEET_ID_PATTERN = /^[a-zA-Z0-9_-]{10,}$/;

function buildStorageKey(email: string): string {
  return `${STORAGE_PREFIX}${email.trim().toLowerCase()}`;
}

export function isValidSpreadsheetId(id: string | null | undefined): id is string {
  return typeof id === 'string' && SPREADSHEET_ID_PATTERN.test(id.trim());
}

export function getSavedSpreadsheetSelection(email: string | null | undefined): SavedSpreadsheetSelection | null {
  if (!email || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(buildStorageKey(email));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedSpreadsheetSelection>;
    if (!isValidSpreadsheetId(parsed?.spreadsheetId)) return null;
    return {
      spreadsheetId: parsed.spreadsheetId.trim(),
      spreadsheetName: typeof parsed.spreadsheetName === 'string' ? parsed.spreadsheetName : undefined,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return null;
  }
}

export function saveSpreadsheetSelection(
  email: string | null | undefined,
  selection: { spreadsheetId: string; spreadsheetName?: string }
): void {
  if (!email || typeof window === 'undefined') return;
  if (!isValidSpreadsheetId(selection.spreadsheetId)) return;
  try {
    const payload: SavedSpreadsheetSelection = {
      spreadsheetId: selection.spreadsheetId.trim(),
      spreadsheetName: selection.spreadsheetName?.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(buildStorageKey(email), JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private browsing restrictions
  }
}

export function clearSpreadsheetSelection(email: string | null | undefined): void {
  if (!email || typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(buildStorageKey(email));
  } catch {
    // Ignore storage errors
  }
}
