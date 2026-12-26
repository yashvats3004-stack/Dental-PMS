import express, { type NextFunction, type Request, type Response } from 'express';
import zlib from 'zlib';
import {
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_TIME_SLOTS,
  DEFAULT_TREATMENT_CATALOG,
  SHEET_HEADERS,
  SHEET_TABS,
  parseDatasetFromValueRanges,
  parseSettingsRows,
  serializeRecord,
  settingsToRows,
} from '../src/lib/sheetSchema.ts';
import type {
  BulkImportBatchStatus,
  BulkImportHistoryRecord,
  ClinicSettings,
  PatientRecord,
  SheetTabName,
  WhatsAppMessageType,
  WhatsAppQuotaLogRecord,
  WhatsAppSendStatus,
} from '../src/types/pms.ts';
import {
  DAILY_WHATSAPP_QUOTA_LIMIT,
  getClinicDateISO,
} from '../src/lib/whatsappBulkQuota.ts';
import { normalizeIndianMobileNumber } from '../src/lib/bulkPatientImport.ts';
import { AiProviderError, getAiDentalProvider } from './aiDentalProvider.ts';

interface VerifiedUser {
  email: string;
  name: string;
  picture: string;
  scopes: string[];
  hasDriveAccess: boolean;
  hasSheetsAccess: boolean;
  accessToken: string;
}

interface AuthedRequest extends Request {
  authedUser?: VerifiedUser;
}

const tokenCache = new Map<string, { user: VerifiedUser; expiresAt: number }>();
const ownershipCache = new Map<string, { verifiedAt: number }>();
const ensuredTabsCache = new Map<string, number>();
const processedRequestIds = new Map<string, number>();

const ENSURED_TABS_TTL_MS = 15 * 60 * 1000;

function cleanupCaches() {
  const now = Date.now();
  for (const [k, v] of tokenCache.entries()) {
    if (v.expiresAt < now) tokenCache.delete(k);
  }
  for (const [k, v] of ownershipCache.entries()) {
    if (now - v.verifiedAt > 5 * 60 * 1000) ownershipCache.delete(k);
  }
  for (const [k, ts] of ensuredTabsCache.entries()) {
    if (now - ts > ENSURED_TABS_TTL_MS) ensuredTabsCache.delete(k);
  }
  for (const [k, ts] of processedRequestIds.entries()) {
    if (now - ts > 15 * 60 * 1000) processedRequestIds.delete(k);
  }
}

setInterval(cleanupCaches, 60 * 1000).unref?.();

async function googleFetch(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<any> {
  const headers = new Headers(init.headers || {});
  headers.set('Authorization', `Bearer ${accessToken}`);
  const signal =
    init.signal ??
    (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(25000)
      : undefined);
  const res = await fetch(url, { ...init, headers, signal });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    const message =
      json?.error?.message ||
      json?.error_description ||
      (typeof json?.error === 'string' ? json.error : null) ||
      `Google API error (${res.status})`;
    const err = new Error(message) as Error & { status?: number; details?: any };
    err.status = res.status;
    err.details = json;
    throw err;
  }
  return json;
}

export function evaluateWorkspaceScopes(scopes: string[]): {
  hasDriveAccess: boolean;
  hasSheetsAccess: boolean;
} {
  // Strictly allow only the non-sensitive per-file scope (drive.file).
  // Broad Drive and Sheets scopes are neither requested nor accepted.
  const hasDriveAccess = scopes.includes('https://www.googleapis.com/auth/drive.file');
  // Google Sheets API v4 operates natively on app-created and Picker-selected spreadsheets
  // under the non-sensitive drive.file scope — no broad spreadsheets scope is requested or required.
  return {
    hasDriveAccess,
    hasSheetsAccess: hasDriveAccess,
  };
}

async function verifyBearerToken(accessToken: string): Promise<VerifiedUser> {
  const cached = tokenCache.get(accessToken);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.user;
  }

  const tokenInfoRes = await fetch(
    `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(accessToken)}`,
    {
      signal:
        typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
          ? AbortSignal.timeout(15000)
          : undefined,
    }
  );
  if (!tokenInfoRes.ok) {
    const err = new Error('Google access token is invalid or expired. Please sign in again.') as Error & {
      status?: number;
    };
    err.status = 401;
    throw err;
  }
  const tokenInfo = (await tokenInfoRes.json()) as {
    email?: string;
    scope?: string;
    expires_in?: string | number;
  };

  const scopes = (tokenInfo.scope || '').split(/\s+/).filter(Boolean);
  const { hasDriveAccess, hasSheetsAccess } = evaluateWorkspaceScopes(scopes);

  let email = tokenInfo.email || '';
  let name = '';
  let picture = '';

  try {
    const userInfo = await googleFetch(
      'https://www.googleapis.com/oauth2/v3/userinfo',
      accessToken
    );
    email = userInfo.email || email;
    name = userInfo.name || '';
    picture = userInfo.picture || '';
  } catch {
    // Fallback to tokenInfo email if userinfo call fails
  }

  if (!email) {
    const err = new Error('Unable to verify authenticated Google account email.') as Error & {
      status?: number;
    };
    err.status = 401;
    throw err;
  }

  const user: VerifiedUser = {
    email,
    name,
    picture,
    scopes,
    hasDriveAccess,
    hasSheetsAccess,
    accessToken,
  };

  const expiresInSec = Number(tokenInfo.expires_in) || 300;
  const ttlMs = Math.min(Math.max(expiresInSec - 30, 30), 240) * 1000;
  tokenCache.set(accessToken, { user, expiresAt: Date.now() + ttlMs });

  return user;
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required. Missing Bearer token.', code: 'UNAUTHORIZED' });
      return;
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
      res.status(401).json({ error: 'Authentication required. Empty access token.', code: 'UNAUTHORIZED' });
      return;
    }
    req.authedUser = await verifyBearerToken(token);
    next();
  } catch (err: any) {
    res.status(err?.status || 401).json({
      error: err?.message || 'Google session expired. Please sign in again.',
      code: 'AUTH_INVALID',
    });
  }
}

function requireWorkspaceScopes(req: AuthedRequest, res: Response, next: NextFunction) {
  const user = req.authedUser;
  if (!user || !user.hasDriveAccess) {
    res.status(403).json({
      error:
        'Google Drive file access permission is required to open your clinic spreadsheet and folders. Please sign in again and allow file access.',
      code: 'MISSING_SCOPES',
    });
    return;
  }
  next();
}

async function verifySpreadsheetOwnership(user: VerifiedUser, spreadsheetId: string): Promise<void> {
  if (!spreadsheetId || !/^[a-zA-Z0-9_-]{10,}$/.test(spreadsheetId)) {
    const err = new Error('Invalid clinic spreadsheet identifier.') as Error & { status?: number };
    err.status = 400;
    throw err;
  }
  const cacheKey = `${user.email}::${spreadsheetId}`;
  const cached = ownershipCache.get(cacheKey);
  if (cached && Date.now() - cached.verifiedAt < 5 * 60 * 1000) {
    return;
  }

  let meta: any;
  try {
    meta = await googleFetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(spreadsheetId)}?fields=id,name,trashed,owners(me,emailAddress),appProperties`,
      user.accessToken
    );
  } catch (err: any) {
    const status = err?.status === 401 ? 401 : err?.status === 404 ? 404 : 403;
    const message =
      status === 401
        ? 'Your Google session expired. Please sign in again.'
        : 'Access denied: DentFlow PMS does not currently have access to this spreadsheet. Please select it using Google Picker to grant single-file access.';
    const wrapped = new Error(message) as Error & { status?: number };
    wrapped.status = status;
    throw wrapped;
  }

  if (meta.trashed) {
    const err = new Error('This clinic spreadsheet is in Google Drive Trash.') as Error & {
      status?: number;
    };
    err.status = 404;
    throw err;
  }

  const isOwner = Array.isArray(meta.owners) && meta.owners.some((o: any) => o.me === true);
  const isDentalPmsFile = meta.appProperties?.dentalPmsRole === 'clinic_spreadsheet';
  if (!isOwner || !isDentalPmsFile) {
    const err = new Error(
      'Ownership verification failed. One clinic account cannot access another clinic’s spreadsheet.'
    ) as Error & { status?: number };
    err.status = 403;
    throw err;
  }

  ownershipCache.set(cacheKey, { verifiedAt: Date.now() });
}

async function createDriveFolder(
  accessToken: string,
  name: string,
  parentId?: string,
  appProperties?: Record<string, string>
): Promise<{ id: string; name: string }> {
  const body: Record<string, unknown> = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) body.parents = [parentId];
  if (appProperties) body.appProperties = appProperties;

  return googleFetch('https://www.googleapis.com/drive/v3/files?fields=id,name', accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function findOrCreateFolder(
  accessToken: string,
  name: string,
  role: string,
  parentId?: string
): Promise<string> {
  const escapedName = name.replace(/'/g, "\\'");
  const clauses = [
    `mimeType = 'application/vnd.google-apps.folder'`,
    `trashed = false`,
    `appProperties has { key='dentalPmsRole' and value='${role}' }`,
  ];
  if (parentId) {
    clauses.push(`'${parentId}' in parents`);
  }
  const q = clauses.join(' and ');
  const existing = await googleFetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name)&orderBy=createdTime asc`,
    accessToken
  );
  if (existing?.files?.length > 0) {
    return existing.files[0].id;
  }

  if (parentId) {
    const byNameQ = `mimeType = 'application/vnd.google-apps.folder' and trashed = false and name = '${escapedName}' and '${parentId}' in parents`;
    const byName = await googleFetch(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(byNameQ)}&fields=files(id,name)`,
      accessToken
    );
    if (byName?.files?.length > 0) {
      return byName.files[0].id;
    }
  }

  const created = await createDriveFolder(accessToken, name, parentId, {
    dentalPmsRole: role,
  });
  return created.id;
}

async function uploadMultipartToDrive(params: {
  accessToken: string;
  name: string;
  mimeType: string;
  parentId: string;
  content: string | Buffer;
  appProperties?: Record<string, string>;
}): Promise<{ id: string; name: string; createdTime: string; size: string; webViewLink?: string }> {
  const boundary = `dentflow_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const metadata = JSON.stringify({
    name: params.name,
    parents: [params.parentId],
    mimeType: params.mimeType,
    ...(params.appProperties ? { appProperties: params.appProperties } : {}),
  });

  const head = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: ${params.mimeType}\r\n\r\n`,
    'utf-8'
  );
  const bodyBuf = Buffer.isBuffer(params.content)
    ? params.content
    : Buffer.from(params.content, 'utf-8');
  const tail = Buffer.from(`\r\n--${boundary}--`, 'utf-8');
  const multipartBody = Buffer.concat([head, bodyBuf, tail]);

  return googleFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime,size,webViewLink',
    params.accessToken,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
}

async function readAllTabs(
  accessToken: string,
  spreadsheetId: string
): Promise<Record<SheetTabName, string[][]>> {
  const queryParams = SHEET_TABS.map(
    (tab) => `ranges=${encodeURIComponent(`'${tab}'!A1:AZ5000`)}`
  ).join('&');

  const res = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchGet?${queryParams}`,
    accessToken
  );

  const result = {} as Record<SheetTabName, string[][]>;
  const valueRanges: Array<{ values?: string[][] }> = res.valueRanges || [];
  SHEET_TABS.forEach((tab, idx) => {
    result[tab] = valueRanges[idx]?.values || [];
  });
  return result;
}

function buildDefaultCatalogRows(): string[][] {
  const now = new Date().toISOString();
  return DEFAULT_TREATMENT_CATALOG.map((item) => [
    item.id,
    item.name,
    item.category,
    String(item.defaultCharge),
    item.description,
    'true',
    now,
    now,
  ]);
}

async function ensureAllTabsExist(
  accessToken: string,
  spreadsheetId: string,
  force = false
): Promise<void> {
  if (!force) {
    const verifiedAt = ensuredTabsCache.get(spreadsheetId);
    if (verifiedAt && Date.now() - verifiedAt < ENSURED_TABS_TTL_MS) {
      return;
    }
  }

  const meta = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=sheets(properties(title))`,
    accessToken
  );
  const existingTitles = new Set<string>(
    (meta.sheets || []).map((s: any) => s.properties?.title).filter(Boolean)
  );
  const missingTabs = SHEET_TABS.filter((tab) => !existingTitles.has(tab));
  if (missingTabs.length === 0) {
    ensuredTabsCache.set(spreadsheetId, Date.now());
    return;
  }

  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requests: missingTabs.map((title) => ({
          addSheet: {
            properties: {
              title,
              gridProperties: { frozenRowCount: 1 },
            },
          },
        })),
      }),
    }
  );

  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: missingTabs.map((tab) => {
          if (tab === 'TreatmentCatalog') {
            return {
              range: `'${tab}'!A1`,
              values: [SHEET_HEADERS.TreatmentCatalog, ...buildDefaultCatalogRows()],
            };
          }
          return {
            range: `'${tab}'!A1`,
            values: [SHEET_HEADERS[tab]],
          };
        }),
      }),
    }
  );

  ensuredTabsCache.set(spreadsheetId, Date.now());
}

async function appendRowToSheet(
  accessToken: string,
  spreadsheetId: string,
  tab: SheetTabName,
  row: string[]
): Promise<void> {
  await appendRowsBatchToSheet(accessToken, spreadsheetId, tab, [row]);
}

async function appendRowsBatchToSheet(
  accessToken: string,
  spreadsheetId: string,
  tab: SheetTabName,
  rows: string[][]
): Promise<void> {
  if (!rows.length) return;
  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`'${tab}'!A1`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: rows }),
    }
  );
}

function makeAuditRow(params: {
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  previousValue?: string;
  newValue?: string;
}): string[] {
  const id = `AUD-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
  return [
    id,
    new Date().toISOString(),
    params.actorEmail,
    params.action,
    params.entityType,
    params.entityId,
    params.summary,
    params.previousValue || '',
    params.newValue || '',
  ];
}

function columnIndexToLetter(colCount: number): string {
  let col = colCount;
  let letter = '';
  while (col > 0) {
    const rem = (col - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    col = Math.floor((col - 1) / 26);
  }
  return letter || 'A';
}

export function createApiRouter(): express.Router {
  const router = express.Router();

  router.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  // 1. Verify authenticated Google identity + Drive/Sheets scopes
  router.get('/auth/verify', requireAuth, (req: AuthedRequest, res) => {
    const u = req.authedUser!;
    res.json({
      email: u.email,
      name: u.name,
      picture: u.picture,
      hasDriveAccess: u.hasDriveAccess,
      hasSheetsAccess: u.hasSheetsAccess,
      scopes: u.scopes,
    });
  });

  // 2. Discover existing clinic spreadsheet & Drive folders
  router.get('/clinic/discover', requireAuth, requireWorkspaceScopes, async (req: AuthedRequest, res) => {
    try {
      const user = req.authedUser!;
      const q = `mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false and appProperties has { key='dentalPmsRole' and value='clinic_spreadsheet' }`;
      const found = await googleFetch(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name,owners(me),appProperties,parents)&orderBy=createdTime asc`,
        user.accessToken
      );

      const ownedSheet = (found.files || []).find(
        (f: any) => Array.isArray(f.owners) && f.owners.some((o: any) => o.me === true)
      );

      if (!ownedSheet) {
        res.json({ needsSetup: true });
        return;
      }

      await ensureAllTabsExist(user.accessToken, ownedSheet.id);

      const settingsRes = await googleFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(ownedSheet.id)}/values/${encodeURIComponent("'Settings'!A1:C80")}`,
        user.accessToken
      );
      const settings = parseSettingsRows(settingsRes.values || []);
      if (!settings.spreadsheetId) settings.spreadsheetId = ownedSheet.id;
      if (!settings.ownerEmail) settings.ownerEmail = user.email;

      ownershipCache.set(`${user.email}::${ownedSheet.id}`, { verifiedAt: Date.now() });

      res.json({
        needsSetup: !settings.clinicName,
        spreadsheetId: ownedSheet.id,
        spreadsheetName: ownedSheet.name || '',
        clinicFolderId: settings.clinicFolderId || ownedSheet.appProperties?.clinicFolderId || '',
        settings,
      });
    } catch (err: any) {
      res.status(err?.status || 500).json({
        error: err?.message || 'Failed to check your Google Drive for existing clinic records.',
      });
    }
  });

  // 2b. Connect an existing Google Spreadsheet selected via Google Picker (drive.file compliant)
  router.post(
    '/clinic/connect-spreadsheet',
    requireAuth,
    requireWorkspaceScopes,
    async (req: AuthedRequest, res) => {
      try {
        const user = req.authedUser!;
        const spreadsheetId = String(req.body?.spreadsheetId || '').trim();
        if (!spreadsheetId || !/^[a-zA-Z0-9_-]{10,}$/.test(spreadsheetId)) {
          res.status(400).json({ error: 'Invalid Google Spreadsheet ID.' });
          return;
        }

        let meta: any;
        try {
          meta = await googleFetch(
            `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(spreadsheetId)}?fields=id,name,mimeType,trashed,owners(me,emailAddress),appProperties,parents`,
            user.accessToken
          );
        } catch (err: any) {
          const status = err?.status === 401 ? 401 : err?.status === 404 ? 404 : 403;
          res.status(status).json({
            error:
              status === 401
                ? 'Your Google session expired. Please sign in again.'
                : 'DentFlow PMS cannot access this spreadsheet yet. Please choose it using "Select Existing Google Spreadsheet" (Google Picker) to grant access to this file.',
            code: status === 401 ? 'AUTH_INVALID' : 'FILE_ACCESS_REQUIRED',
          });
          return;
        }

        if (meta.trashed) {
          res.status(404).json({
            error: 'The selected Google Spreadsheet is in Trash. Please restore it or pick another spreadsheet.',
          });
          return;
        }

        if (meta.mimeType !== 'application/vnd.google-apps.spreadsheet') {
          res.status(400).json({
            error: 'Please select a Google Spreadsheet file (not a document, PDF, or folder).',
          });
          return;
        }

        const isOwner = Array.isArray(meta.owners) && meta.owners.some((o: any) => o.me === true);
        if (!isOwner) {
          res.status(403).json({
            error:
              'Ownership verification failed. Please select a Google Spreadsheet owned by your signed-in Google account.',
          });
          return;
        }

        // Tag the explicitly selected spreadsheet so subsequent ownership checks pass under drive.file.
        if (meta.appProperties?.dentalPmsRole !== 'clinic_spreadsheet') {
          await googleFetch(
            `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(spreadsheetId)}?fields=id,appProperties`,
            user.accessToken,
            {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                appProperties: {
                  ...(meta.appProperties || {}),
                  dentalPmsRole: 'clinic_spreadsheet',
                  dentalPmsOwner: user.email,
                },
              }),
            }
          );
        }

        // Non-destructive: only adds missing DentFlow tabs/headers, never overwrites existing rows.
        await ensureAllTabsExist(user.accessToken, spreadsheetId);

        const settingsRes = await googleFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent("'Settings'!A1:C80")}`,
          user.accessToken
        );
        const settings = parseSettingsRows(settingsRes.values || []);
        if (!settings.spreadsheetId) settings.spreadsheetId = spreadsheetId;
        if (!settings.ownerEmail) settings.ownerEmail = user.email;

        ownershipCache.set(`${user.email}::${spreadsheetId}`, { verifiedAt: Date.now() });

        res.json({
          needsSetup: !settings.clinicName,
          spreadsheetId,
          spreadsheetName: meta.name || '',
          clinicFolderId: settings.clinicFolderId || meta.appProperties?.clinicFolderId || '',
          settings,
        });
      } catch (err: any) {
        res.status(err?.status || 500).json({
          error:
            err?.message || 'Unable to connect to the selected Google Spreadsheet. Please retry.',
        });
      }
    }
  );

  // 3. First-Time Clinic Setup
  router.post('/clinic/setup', requireAuth, requireWorkspaceScopes, async (req: AuthedRequest, res) => {
    try {
      const user = req.authedUser!;
      const {
        spreadsheetId: requestedSpreadsheetId = '',
        clinicName,
        address,
        clinicPhone = '',
        clinicEmail = '',
        mapsLink,
        openingTime = '09:30',
        closingTime = '20:00',
        workingDays = 'Mon - Sat',
        ownerName,
        qualifications = '',
        mrn = '',
        registrationAuthority = '',
        doctorSignatureDataUrl = '',
        whatsappNumber,
        logoDataUrl = '',
        currencySymbol = '₹',
        gstEnabled = false,
        gstNumber = '',
        defaultTaxRate = 0,
        invoicePrefix = 'INV',
        enabledPaymentMethods = DEFAULT_PAYMENT_METHODS,
        invoiceFooterText = 'Thank you for choosing our dental care center.',
        defaultDurationMinutes = 30,
        timeSlots = DEFAULT_TIME_SLOTS,
        requestId,
      } = req.body || {};

      if (!clinicName?.trim() || !address?.trim() || !mapsLink?.trim() || !ownerName?.trim() || !whatsappNumber?.trim()) {
        res.status(400).json({
          error: 'Please fill in all required clinic and doctor details (Clinic Name, Address, Google Maps Link, Doctor Name, and WhatsApp Number).',
        });
        return;
      }

      if (logoDataUrl && String(logoDataUrl).length > 48000) {
        res.status(400).json({
          error: 'Clinic logo image is too large after processing. Please choose a smaller logo image.',
        });
        return;
      }

      if (doctorSignatureDataUrl && String(doctorSignatureDataUrl).length > 48000) {
        res.status(400).json({
          error: 'Doctor signature image is too large after processing. Please choose a smaller image.',
        });
        return;
      }

      const linkedSpreadsheetId =
        typeof requestedSpreadsheetId === 'string' && requestedSpreadsheetId.trim()
          ? requestedSpreadsheetId.trim()
          : '';

      if (linkedSpreadsheetId) {
        await verifySpreadsheetOwnership(user, linkedSpreadsheetId);
      } else {
        const existingQ = `mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false and appProperties has { key='dentalPmsRole' and value='clinic_spreadsheet' }`;
        const existingCheck = await googleFetch(
          `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(existingQ)}&fields=files(id,owners(me))`,
          user.accessToken
        );
        const alreadyOwned = (existingCheck.files || []).find(
          (f: any) => Array.isArray(f.owners) && f.owners.some((o: any) => o.me === true)
        );
        if (alreadyOwned) {
          await ensureAllTabsExist(user.accessToken, alreadyOwned.id);
          const ranges = await readAllTabs(user.accessToken, alreadyOwned.id);
          const dataset = parseDatasetFromValueRanges(ranges);
          res.json({ dataset });
          return;
        }
      }

      const cleanClinicName = clinicName.trim();

      const rootFolderId = await findOrCreateFolder(user.accessToken, 'Dental PMS', 'root_folder');
      const clinicFolderId = await findOrCreateFolder(
        user.accessToken,
        cleanClinicName,
        'clinic_folder',
        rootFolderId
      );
      const [patientDocsFolderId, dentalImagesFolderId, invoicesFolderId, backupsFolderId] =
        await Promise.all([
          findOrCreateFolder(user.accessToken, 'Patient Documents', 'patient_docs_folder', clinicFolderId),
          findOrCreateFolder(user.accessToken, 'Dental Images', 'dental_images_folder', clinicFolderId),
          findOrCreateFolder(user.accessToken, 'Invoices', 'invoices_folder', clinicFolderId),
          findOrCreateFolder(user.accessToken, 'Backups', 'backups_folder', clinicFolderId),
        ]);

      let spreadsheetId: string;
      if (linkedSpreadsheetId) {
        spreadsheetId = linkedSpreadsheetId;
        await ensureAllTabsExist(user.accessToken, spreadsheetId, true);
        await googleFetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(spreadsheetId)}?fields=id,appProperties`,
          user.accessToken,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              appProperties: {
                dentalPmsRole: 'clinic_spreadsheet',
                dentalPmsOwner: user.email,
                clinicFolderId,
              },
            }),
          }
        );
      } else {
        const sheetCreated = await googleFetch('https://sheets.googleapis.com/v4/spreadsheets', user.accessToken, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            properties: {
              title: `${cleanClinicName} - Dental PMS`,
            },
            sheets: SHEET_TABS.map((title) => ({
              properties: {
                title,
                gridProperties: { frozenRowCount: 1 },
              },
            })),
          }),
        });

        spreadsheetId = sheetCreated.spreadsheetId;

        const fileMeta = await googleFetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(spreadsheetId)}?fields=parents`,
          user.accessToken
        );
        const prevParents = Array.isArray(fileMeta.parents) ? fileMeta.parents.join(',') : '';
        const moveQuery = new URLSearchParams({
          addParents: clinicFolderId,
          ...(prevParents ? { removeParents: prevParents } : {}),
          fields: 'id,parents,appProperties',
        });

        await googleFetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(spreadsheetId)}?${moveQuery.toString()}`,
          user.accessToken,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              appProperties: {
                dentalPmsRole: 'clinic_spreadsheet',
                dentalPmsOwner: user.email,
                clinicFolderId,
              },
            }),
          }
        );
      }

      if (logoDataUrl && typeof logoDataUrl === 'string' && logoDataUrl.startsWith('data:image/')) {
        try {
          const base64Part = logoDataUrl.split(',')[1];
          if (base64Part) {
            await uploadMultipartToDrive({
              accessToken: user.accessToken,
              name: 'clinic-logo.png',
              mimeType: 'image/png',
              parentId: clinicFolderId,
              content: Buffer.from(base64Part, 'base64'),
              appProperties: { dentalPmsRole: 'clinic_logo' },
            });
          }
        } catch {
          // Non-blocking
        }
      }

      const now = new Date().toISOString();
      const settings: ClinicSettings = {
        clinicId: `CLN-${Date.now().toString(36).toUpperCase()}`,
        clinicName: cleanClinicName,
        address: address.trim(),
        clinicPhone: clinicPhone.trim() || whatsappNumber.trim(),
        clinicEmail: clinicEmail.trim() || user.email,
        mapsLink: mapsLink.trim(),
        openingTime: openingTime || '09:30',
        closingTime: closingTime || '20:00',
        workingDays: workingDays || 'Mon - Sat',
        ownerName: ownerName.trim(),
        qualifications: qualifications.trim(),
        mrn: mrn.trim(),
        registrationAuthority: registrationAuthority.trim(),
        doctorSignatureDataUrl: doctorSignatureDataUrl || '',
        whatsappNumber: whatsappNumber.trim(),
        ownerEmail: user.email,
        logoDataUrl: logoDataUrl || '',
        rootFolderId,
        clinicFolderId,
        patientDocsFolderId,
        dentalImagesFolderId,
        invoicesFolderId,
        backupsFolderId,
        spreadsheetId,
        currencySymbol: currencySymbol || '₹',
        gstEnabled: Boolean(gstEnabled),
        gstNumber: gstNumber.trim(),
        defaultTaxRate: Number(defaultTaxRate) || 0,
        invoicePrefix: invoicePrefix.trim() || 'INV',
        enabledPaymentMethods:
          Array.isArray(enabledPaymentMethods) && enabledPaymentMethods.length > 0
            ? enabledPaymentMethods
            : DEFAULT_PAYMENT_METHODS,
        invoiceFooterText: invoiceFooterText.trim(),
        defaultDurationMinutes: Number(defaultDurationMinutes) || 30,
        timeSlots: Array.isArray(timeSlots) && timeSlots.length > 0 ? timeSlots : DEFAULT_TIME_SLOTS,
        createdAt: now,
        updatedAt: now,
      };

      const initAuditRow = makeAuditRow({
        actorEmail: user.email,
        action: 'CLINIC_SETUP',
        entityType: 'Clinic',
        entityId: settings.clinicId,
        summary: `Initialized clinic "${settings.clinicName}" and Google Drive folder hierarchy`,
      });

      if (linkedSpreadsheetId) {
        // Non-destructive setup on a user-selected spreadsheet: only write Settings and append AuditLog.
        const settingsRows = settingsToRows(settings);
        await googleFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`'Settings'!A1:C${settingsRows.length}`)}?valueInputOption=RAW`,
          user.accessToken,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ values: settingsRows }),
          }
        );
        await appendRowToSheet(user.accessToken, spreadsheetId, 'AuditLog', initAuditRow);
      } else {
        const batchData = SHEET_TABS.map((tab) => {
          if (tab === 'Settings') {
            return { range: `'Settings'!A1`, values: settingsToRows(settings) };
          }
          if (tab === 'AuditLog') {
            return { range: `'AuditLog'!A1`, values: [SHEET_HEADERS.AuditLog, initAuditRow] };
          }
          if (tab === 'TreatmentCatalog') {
            return {
              range: `'TreatmentCatalog'!A1`,
              values: [SHEET_HEADERS.TreatmentCatalog, ...buildDefaultCatalogRows()],
            };
          }
          return { range: `'${tab}'!A1`, values: [SHEET_HEADERS[tab]] };
        });

        await googleFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
          user.accessToken,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              valueInputOption: 'RAW',
              data: batchData,
            }),
          }
        );
      }

      if (requestId) processedRequestIds.set(`${user.email}::${requestId}`, Date.now());
      ownershipCache.set(`${user.email}::${spreadsheetId}`, { verifiedAt: Date.now() });
      ensuredTabsCache.set(spreadsheetId, Date.now());

      const ranges = await readAllTabs(user.accessToken, spreadsheetId);
      const dataset = parseDatasetFromValueRanges(ranges);
      res.json({ dataset });
    } catch (err: any) {
      res.status(err?.status || 500).json({
        error: err?.message || 'Could not create your clinic Google Drive folders and spreadsheet.',
      });
    }
  });

  // 4. Load complete clinic dataset
  router.get('/clinic/data', requireAuth, requireWorkspaceScopes, async (req: AuthedRequest, res) => {
    const startedAt = Date.now();
    try {
      const user = req.authedUser!;
      const spreadsheetId = String(req.query.spreadsheetId || '');
      await verifySpreadsheetOwnership(user, spreadsheetId);
      await ensureAllTabsExist(user.accessToken, spreadsheetId);

      let ranges: Record<SheetTabName, string[][]>;
      try {
        ranges = await readAllTabs(user.accessToken, spreadsheetId);
      } catch (readErr: any) {
        if (
          readErr?.status === 400 &&
          String(readErr?.message || '').toLowerCase().includes('unable to parse range')
        ) {
          ensuredTabsCache.delete(spreadsheetId);
          await ensureAllTabsExist(user.accessToken, spreadsheetId, true);
          ranges = await readAllTabs(user.accessToken, spreadsheetId);
        } else {
          throw readErr;
        }
      }
      const dataset = parseDatasetFromValueRanges(ranges);
      if (!dataset.settings.spreadsheetId) dataset.settings.spreadsheetId = spreadsheetId;
      if (!dataset.settings.ownerEmail) dataset.settings.ownerEmail = user.email;

      res.setHeader('Server-Timing', `sheets-load;dur=${Date.now() - startedAt}`);
      res.json({ dataset });
    } catch (err: any) {
      res.status(err?.status || 500).json({
        error: err?.message || 'Failed to load data from your clinic Google Spreadsheet.',
      });
    }
  });

  // 5. Append-only record creation (parallelized across distinct sheet tabs)
  router.post('/clinic/append', requireAuth, requireWorkspaceScopes, async (req: AuthedRequest, res) => {
    const startedAt = Date.now();
    try {
      const user = req.authedUser!;
      const { spreadsheetId, requestId, operations, audit } = req.body || {};

      await verifySpreadsheetOwnership(user, spreadsheetId);

      if (!Array.isArray(operations) || operations.length === 0) {
        res.status(400).json({ error: 'No records provided to save.' });
        return;
      }

      const idempKey = requestId ? `${user.email}::${requestId}` : '';
      if (idempKey && processedRequestIds.has(idempKey)) {
        res.json({ ok: true, duplicateSkipped: true, durationMs: Date.now() - startedAt });
        return;
      }

      // Validate all target tabs and group rows by tab so same-tab writes batch into one HTTP call
      const rowsByTab = new Map<SheetTabName, string[][]>();
      for (const op of operations) {
        const tab = op.tab as SheetTabName;
        if (!SHEET_TABS.includes(tab) || tab === 'Settings') {
          res.status(400).json({ error: `Invalid target sheet tab: ${tab}` });
          return;
        }
        const row = serializeRecord(tab, op.record || {});
        const bucket = rowsByTab.get(tab);
        if (bucket) {
          bucket.push(row);
        } else {
          rowsByTab.set(tab, [row]);
        }
      }

      if (audit) {
        const auditRow = makeAuditRow({
          actorEmail: user.email,
          action: audit.action || 'CREATE',
          entityType: audit.entityType || operations[0].tab,
          entityId: audit.entityId || String(operations[0].record?.id || ''),
          summary: audit.summary || 'Created record',
          newValue: JSON.stringify(operations[0].record || {}).slice(0, 1500),
        });
        const auditBucket = rowsByTab.get('AuditLog');
        if (auditBucket) {
          auditBucket.push(auditRow);
        } else {
          rowsByTab.set('AuditLog', [auditRow]);
        }
      }

      // Execute independent tab batch appends concurrently (single Google RTT instead of N sequential RTTs)
      await Promise.all(
        Array.from(rowsByTab.entries()).map(([tab, rows]) =>
          appendRowsBatchToSheet(user.accessToken, spreadsheetId, tab, rows)
        )
      );

      if (idempKey) processedRequestIds.set(idempKey, Date.now());
      const durationMs = Date.now() - startedAt;
      res.setHeader('Server-Timing', `sheets-append;dur=${durationMs}`);
      res.json({ ok: true, durationMs });
    } catch (err: any) {
      res.status(err?.status || 500).json({
        error:
          err?.message ||
          'Google Sheets did not confirm the save. Your data was not lost—please retry.',
      });
    }
  });

  // 6. Controlled single-row update
  router.post('/clinic/update', requireAuth, requireWorkspaceScopes, async (req: AuthedRequest, res) => {
    try {
      const user = req.authedUser!;
      const { spreadsheetId, tab, recordId, updatedRecord, auditSummary, previousSnapshot } =
        req.body || {};

      await verifySpreadsheetOwnership(user, spreadsheetId);

      if (
        !SHEET_TABS.includes(tab) ||
        tab === 'Payments' ||
        tab === 'AuditLog' ||
        tab === 'Settings'
      ) {
        res.status(400).json({
          error: `Direct updates are not permitted on ${tab}. Payments and AuditLog are strictly append-only.`,
        });
        return;
      }

      if (!recordId || !updatedRecord) {
        res.status(400).json({ error: 'Missing record ID or update fields.' });
        return;
      }

      const colARes = await googleFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`'${tab}'!A1:A10000`)}`,
        user.accessToken
      );
      const idRows: string[][] = colARes.values || [];
      let foundRowNumber = -1;
      for (let i = 1; i < idRows.length; i++) {
        if (idRows[i]?.[0] === recordId) {
          foundRowNumber = i + 1;
          break;
        }
      }

      if (foundRowNumber === -1) {
        res.status(404).json({ error: `Record ${recordId} was not found in ${tab}.` });
        return;
      }

      const serialized = serializeRecord(tab as SheetTabName, {
        ...updatedRecord,
        id: recordId,
        updatedAt: new Date().toISOString(),
      });
      const lastCol = columnIndexToLetter(SHEET_HEADERS[tab as SheetTabName].length);
      const targetRange = `'${tab}'!A${foundRowNumber}:${lastCol}${foundRowNumber}`;

      await googleFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(targetRange)}?valueInputOption=RAW`,
        user.accessToken,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ values: [serialized] }),
        }
      );

      const auditRow = makeAuditRow({
        actorEmail: user.email,
        action: 'UPDATE',
        entityType: tab,
        entityId: recordId,
        summary: auditSummary || `Updated ${tab} record ${recordId}`,
        previousValue: JSON.stringify(previousSnapshot || {}).slice(0, 1200),
        newValue: JSON.stringify(updatedRecord || {}).slice(0, 1200),
      });
      await appendRowToSheet(user.accessToken, spreadsheetId, 'AuditLog', auditRow);

      res.json({ ok: true });
    } catch (err: any) {
      res.status(err?.status || 500).json({
        error: err?.message || 'Failed to update record in Google Sheets.',
      });
    }
  });

  // 6b. Controlled single-row delete ONLY for TreatmentCatalog entries
  router.post('/clinic/delete-catalog', requireAuth, requireWorkspaceScopes, async (req: AuthedRequest, res) => {
    try {
      const user = req.authedUser!;
      const { spreadsheetId, recordId, auditSummary, previousSnapshot } = req.body || {};
      await verifySpreadsheetOwnership(user, spreadsheetId);

      if (!recordId) {
        res.status(400).json({ error: 'Missing treatment catalog record ID.' });
        return;
      }

      const meta = await googleFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=sheets(properties(sheetId,title))`,
        user.accessToken
      );
      const catalogSheet = (meta.sheets || []).find(
        (s: any) => s.properties?.title === 'TreatmentCatalog'
      );
      if (!catalogSheet) {
        res.status(404).json({ error: 'TreatmentCatalog sheet not found.' });
        return;
      }

      const colARes = await googleFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent("'TreatmentCatalog'!A1:A5000")}`,
        user.accessToken
      );
      const idRows: string[][] = colARes.values || [];
      let foundIndex = -1;
      for (let i = 1; i < idRows.length; i++) {
        if (idRows[i]?.[0] === recordId) {
          foundIndex = i;
          break;
        }
      }

      if (foundIndex === -1) {
        res.status(404).json({ error: `Treatment entry ${recordId} not found.` });
        return;
      }

      await googleFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
        user.accessToken,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            requests: [
              {
                deleteDimension: {
                  range: {
                    sheetId: catalogSheet.properties.sheetId,
                    dimension: 'ROWS',
                    startIndex: foundIndex,
                    endIndex: foundIndex + 1,
                  },
                },
              },
            ],
          }),
        }
      );

      const auditRow = makeAuditRow({
        actorEmail: user.email,
        action: 'CATALOG_DELETED',
        entityType: 'TreatmentCatalog',
        entityId: recordId,
        summary: auditSummary || `Deleted treatment catalog item ${recordId}`,
        previousValue: JSON.stringify(previousSnapshot || {}).slice(0, 1200),
      });
      await appendRowToSheet(user.accessToken, spreadsheetId, 'AuditLog', auditRow);

      res.json({ ok: true });
    } catch (err: any) {
      res.status(err?.status || 500).json({
        error: err?.message || 'Failed to delete treatment catalog entry.',
      });
    }
  });

  // 7. Update clinic Settings tab safely + AuditLog
  router.post('/clinic/settings', requireAuth, requireWorkspaceScopes, async (req: AuthedRequest, res) => {
    try {
      const user = req.authedUser!;
      const { spreadsheetId, settings, previousSummary } = req.body || {};

      await verifySpreadsheetOwnership(user, spreadsheetId);

      if (
        !settings?.clinicName?.trim() ||
        !settings?.address?.trim() ||
        !settings?.mapsLink?.trim() ||
        !settings?.ownerName?.trim() ||
        !settings?.whatsappNumber?.trim()
      ) {
        res.status(400).json({ error: 'All required clinic and doctor fields must be completed.' });
        return;
      }

      if (settings.logoDataUrl && String(settings.logoDataUrl).length > 48000) {
        res.status(400).json({ error: 'Clinic logo image is too large. Please upload a smaller image.' });
        return;
      }

      if (settings.doctorSignatureDataUrl && String(settings.doctorSignatureDataUrl).length > 48000) {
        res.status(400).json({ error: 'Doctor signature image is too large. Please upload a smaller image.' });
        return;
      }

      const mergedSettings: ClinicSettings = {
        ...settings,
        spreadsheetId,
        ownerEmail: user.email,
        updatedAt: new Date().toISOString(),
      };

      const rows = settingsToRows(mergedSettings);
      await googleFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`'Settings'!A1:C${rows.length}`)}?valueInputOption=RAW`,
        user.accessToken,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ values: rows }),
        }
      );

      const auditRow = makeAuditRow({
        actorEmail: user.email,
        action: 'SETTINGS_UPDATED',
        entityType: 'Settings',
        entityId: mergedSettings.clinicId || spreadsheetId,
        summary: `Updated clinic & doctor settings for "${mergedSettings.clinicName}"`,
        previousValue: String(previousSummary || '').slice(0, 800),
        newValue: JSON.stringify({
          clinicName: mergedSettings.clinicName,
          ownerName: mergedSettings.ownerName,
          whatsappNumber: mergedSettings.whatsappNumber,
          address: mergedSettings.address,
        }),
      });
      await appendRowToSheet(user.accessToken, spreadsheetId, 'AuditLog', auditRow);

      res.json({ ok: true, settings: mergedSettings });
    } catch (err: any) {
      res.status(err?.status || 500).json({
        error: err?.message || 'Could not update clinic settings in Google Sheets.',
      });
    }
  });

  // 8. List backups
  router.get('/clinic/backups', requireAuth, requireWorkspaceScopes, async (req: AuthedRequest, res) => {
    try {
      const user = req.authedUser!;
      const spreadsheetId = String(req.query.spreadsheetId || '');
      const backupsFolderId = String(req.query.backupsFolderId || '');
      await verifySpreadsheetOwnership(user, spreadsheetId);

      if (!backupsFolderId) {
        res.json({ backups: [] });
        return;
      }

      if (!/^[a-zA-Z0-9_-]{10,}$/.test(backupsFolderId)) {
        res.status(400).json({ error: 'Invalid Backups folder identifier.' });
        return;
      }

      const q = `'${backupsFolderId}' in parents and trashed = false and mimeType = 'application/json'`;
      const result = await googleFetch(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name,createdTime,size,webViewLink)&orderBy=createdTime desc&pageSize=30`,
        user.accessToken
      );

      res.json({ backups: result.files || [] });
    } catch (err: any) {
      res.status(err?.status || 500).json({
        error: err?.message || 'Failed to load Drive backups.',
      });
    }
  });

  // 9. Create backup
  router.post('/clinic/backup', requireAuth, requireWorkspaceScopes, async (req: AuthedRequest, res) => {
    try {
      const user = req.authedUser!;
      const { spreadsheetId, backupsFolderId } = req.body || {};
      await verifySpreadsheetOwnership(user, spreadsheetId);

      if (!backupsFolderId || !/^[a-zA-Z0-9_-]{10,}$/.test(String(backupsFolderId))) {
        res.status(400).json({ error: 'Clinic Backups folder ID is missing or invalid.' });
        return;
      }

      const ranges = await readAllTabs(user.accessToken, spreadsheetId);
      const settings = parseSettingsRows(ranges.Settings || []);
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const slug = (settings.clinicName || 'Clinic').replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 28);
      const fileName = `DentalPMS_Backup_${slug}_${stamp}.json`;

      const snapshot = {
        format: 'dentflow-pms-backup-v1',
        createdAt: new Date().toISOString(),
        createdBy: user.email,
        clinicName: settings.clinicName,
        spreadsheetId,
        tabs: ranges,
      };

      const uploaded = await uploadMultipartToDrive({
        accessToken: user.accessToken,
        name: fileName,
        mimeType: 'application/json',
        parentId: backupsFolderId,
        content: JSON.stringify(snapshot, null, 2),
        appProperties: {
          dentalPmsRole: 'backup_file',
          spreadsheetId,
        },
      });

      const auditRow = makeAuditRow({
        actorEmail: user.email,
        action: 'BACKUP_CREATED',
        entityType: 'Backup',
        entityId: uploaded.id,
        summary: `Saved Google Drive backup "${fileName}"`,
      });
      await appendRowToSheet(user.accessToken, spreadsheetId, 'AuditLog', auditRow);

      res.json({ backup: uploaded });
    } catch (err: any) {
      res.status(err?.status || 500).json({
        error: err?.message || 'Could not save backup to Google Drive.',
      });
    }
  });

  // 10. Restore backup (with automatic safety snapshot)
  router.post('/clinic/restore', requireAuth, requireWorkspaceScopes, async (req: AuthedRequest, res) => {
    try {
      const user = req.authedUser!;
      const { spreadsheetId, backupsFolderId, backupFileId } = req.body || {};
      await verifySpreadsheetOwnership(user, spreadsheetId);

      if (
        !backupsFolderId ||
        !backupFileId ||
        !/^[a-zA-Z0-9_-]{10,}$/.test(String(backupsFolderId)) ||
        !/^[a-zA-Z0-9_-]{10,}$/.test(String(backupFileId))
      ) {
        res.status(400).json({ error: 'Missing or invalid backup file or folder identifier.' });
        return;
      }

      const backupMeta = await googleFetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(backupFileId)}?fields=id,name,owners(me),trashed`,
        user.accessToken
      );
      const ownsBackup =
        Array.isArray(backupMeta.owners) && backupMeta.owners.some((o: any) => o.me === true);
      if (!ownsBackup || backupMeta.trashed) {
        res.status(403).json({ error: 'Backup file ownership verification failed.' });
        return;
      }

      const backupJson = await googleFetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(backupFileId)}?alt=media`,
        user.accessToken
      );
      if (!backupJson || backupJson.format !== 'dentflow-pms-backup-v1' || !backupJson.tabs) {
        res.status(400).json({ error: 'Selected file is not a valid Dental PMS backup snapshot.' });
        return;
      }

      const currentRanges = await readAllTabs(user.accessToken, spreadsheetId);
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const safetyName = `PreRestore_SafetyBackup_${stamp}.json`;
      await uploadMultipartToDrive({
        accessToken: user.accessToken,
        name: safetyName,
        mimeType: 'application/json',
        parentId: backupsFolderId,
        content: JSON.stringify(
          {
            format: 'dentflow-pms-backup-v1',
            createdAt: new Date().toISOString(),
            createdBy: user.email,
            reason: `Automatic safety snapshot before restoring ${backupMeta.name}`,
            spreadsheetId,
            tabs: currentRanges,
          },
          null,
          2
        ),
        appProperties: {
          dentalPmsRole: 'backup_file',
          spreadsheetId,
        },
      });

      const restorableTabs: SheetTabName[] = [
        'Patients',
        'Appointments',
        'FollowUps',
        'DentalChart',
        'Treatments',
        'Billing',
        'Payments',
        'Expenses',
        'TreatmentCatalog',
        'Prescriptions',
      ];

      await googleFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
        user.accessToken,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            // Clear through column AZ so wide tabs like Prescriptions (29 cols) leave no stale data.
            ranges: restorableTabs.map((tab) => `'${tab}'!A1:AZ5000`),
          }),
        }
      );

      await googleFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
        user.accessToken,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            valueInputOption: 'RAW',
            data: restorableTabs.map((tab) => {
              const rows =
                Array.isArray(backupJson.tabs[tab]) && backupJson.tabs[tab].length > 0
                  ? backupJson.tabs[tab]
                  : [SHEET_HEADERS[tab]];
              return { range: `'${tab}'!A1`, values: rows };
            }),
          }),
        }
      );

      const auditRow = makeAuditRow({
        actorEmail: user.email,
        action: 'BACKUP_RESTORED',
        entityType: 'Backup',
        entityId: backupFileId,
        summary: `Restored backup "${backupMeta.name}" (safety snapshot saved as "${safetyName}")`,
      });
      await appendRowToSheet(user.accessToken, spreadsheetId, 'AuditLog', auditRow);

      ensuredTabsCache.delete(spreadsheetId);
      res.json({
        ok: true,
        safetyBackupName: safetyName,
        restoredBackupName: backupMeta.name,
      });
    } catch (err: any) {
      res.status(err?.status || 500).json({
        error: err?.message || 'Backup restoration failed.',
      });
    }
  });

  // 10a. Delete single patient record (preserves audit trail & all other patients/tabs)
  router.post(
    '/clinic/delete-patient',
    requireAuth,
    requireWorkspaceScopes,
    async (req: AuthedRequest, res) => {
      try {
        const user = req.authedUser!;
        const { spreadsheetId, patientId, auditSummary, previousSnapshot } = req.body || {};
        await verifySpreadsheetOwnership(user, spreadsheetId);

        const cleanId = String(patientId || '').trim();
        if (!cleanId) {
          res.status(400).json({ error: 'Missing patient ID.' });
          return;
        }

        const meta = await googleFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=sheets(properties(sheetId,title))`,
          user.accessToken
        );
        const patientsSheet = (meta.sheets || []).find(
          (s: any) => s.properties?.title === 'Patients'
        );
        if (!patientsSheet) {
          res.status(404).json({ error: 'Patients tab not found in this spreadsheet.' });
          return;
        }

        const colARes = await googleFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent("'Patients'!A1:A10000")}`,
          user.accessToken
        );
        const idRows: string[][] = colARes.values || [];
        let foundIndex = -1;
        for (let i = 1; i < idRows.length; i++) {
          if (String(idRows[i]?.[0] || '').trim() === cleanId) {
            foundIndex = i;
            break;
          }
        }

        if (foundIndex === -1) {
          res.status(404).json({ error: `Patient ${cleanId} was not found.` });
          return;
        }

        await googleFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
          user.accessToken,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              requests: [
                {
                  deleteDimension: {
                    range: {
                      sheetId: patientsSheet.properties.sheetId,
                      dimension: 'ROWS',
                      startIndex: foundIndex,
                      endIndex: foundIndex + 1,
                    },
                  },
                },
              ],
            }),
          }
        );

        const auditRow = makeAuditRow({
          actorEmail: user.email,
          action: 'PATIENT_DELETED',
          entityType: 'Patients',
          entityId: cleanId,
          summary: String(auditSummary || `Deleted patient ${cleanId}`).slice(0, 500),
          previousValue: JSON.stringify(previousSnapshot || {}).slice(0, 1200),
        });
        await appendRowToSheet(user.accessToken, spreadsheetId, 'AuditLog', auditRow);

        res.json({ ok: true });
      } catch (err: any) {
        res.status(err?.status || 500).json({
          error: err?.message || 'Failed to delete patient record.',
        });
      }
    }
  );

  // 10a-2. Safe authorized test-data reset (preserves headers, schema, Settings, TreatmentCatalog & Drive files)
  router.post(
    '/clinic/reset-test-data',
    requireAuth,
    requireWorkspaceScopes,
    async (req: AuthedRequest, res) => {
      try {
        const user = req.authedUser!;
        const { spreadsheetId, backupsFolderId = '', confirmationText = '' } = req.body || {};
        await verifySpreadsheetOwnership(user, spreadsheetId);

        if (String(confirmationText || '').trim().toUpperCase() !== 'RESET TEST DATA') {
          res.status(400).json({
            error: 'Confirmation text mismatch. Please type RESET TEST DATA exactly to proceed.',
          });
          return;
        }

        await ensureAllTabsExist(user.accessToken, spreadsheetId);

        // Save automatic pre-reset safety backup snapshot in the clinic's Backups folder when available.
        let safetyBackupName = '';
        if (backupsFolderId && /^[a-zA-Z0-9_-]{10,}$/.test(String(backupsFolderId))) {
          try {
            const currentRanges = await readAllTabs(user.accessToken, spreadsheetId);
            const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
            safetyBackupName = `PreReset_SafetyBackup_${stamp}.json`;
            await uploadMultipartToDrive({
              accessToken: user.accessToken,
              name: safetyBackupName,
              mimeType: 'application/json',
              parentId: String(backupsFolderId),
              content: JSON.stringify(
                {
                  format: 'dentflow-pms-backup-v1',
                  createdAt: new Date().toISOString(),
                  createdBy: user.email,
                  reason: 'Automatic safety snapshot before test patient & clinical data reset',
                  spreadsheetId,
                  tabs: currentRanges,
                },
                null,
                2
              ),
              appProperties: {
                dentalPmsRole: 'backup_file',
                spreadsheetId,
              },
            });
          } catch {
            safetyBackupName = '';
          }
        }

        // Clear ONLY row 2+ of patient/clinical data tabs. Strictly preserve row 1 headers,
        // Settings, TreatmentCatalog, AuditLog, and spreadsheet/folder structure.
        const clearableTabs: SheetTabName[] = [
          'Patients',
          'Appointments',
          'FollowUps',
          'DentalChart',
          'Treatments',
          'Billing',
          'Payments',
          'Expenses',
          'Prescriptions',
          'Bulk Import History',
          'WhatsAppQuotaLog',
        ];

        await googleFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
          user.accessToken,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ranges: clearableTabs.map((tab) => `'${tab}'!A2:AZ5000`),
            }),
          }
        );

        const auditRow = makeAuditRow({
          actorEmail: user.email,
          action: 'TEST_DATA_RESET',
          entityType: 'Clinic',
          entityId: spreadsheetId,
          summary: `Cleared test records from ${clearableTabs.length} patient/clinical tabs (preserved Settings, TreatmentCatalog & headers)${safetyBackupName ? `; backup: ${safetyBackupName}` : ''}`,
        });
        await appendRowToSheet(user.accessToken, spreadsheetId, 'AuditLog', auditRow);

        ensuredTabsCache.delete(spreadsheetId);
        res.json({
          ok: true,
          clearedTabs: clearableTabs,
          safetyBackupName: safetyBackupName || undefined,
        });
      } catch (err: any) {
        res.status(err?.status || 500).json({
          error: err?.message || 'Could not reset test data safely. No clinic settings were changed.',
        });
      }
    }
  );

  // 10b. Append audit trail entry
  router.post('/clinic/audit', requireAuth, requireWorkspaceScopes, async (req: AuthedRequest, res) => {
    try {
      const user = req.authedUser!;
      const { spreadsheetId, action, entityType, entityId, summary } = req.body || {};
      await verifySpreadsheetOwnership(user, spreadsheetId);

      if (!action || !entityType || !summary) {
        res.status(400).json({ error: 'Missing required audit fields.' });
        return;
      }

      const auditRow = makeAuditRow({
        actorEmail: user.email,
        action: String(action).slice(0, 64),
        entityType: String(entityType).slice(0, 64),
        entityId: String(entityId || '').slice(0, 80),
        summary: String(summary).slice(0, 500),
      });
      await appendRowToSheet(user.accessToken, spreadsheetId, 'AuditLog', auditRow);
      res.json({ ok: true });
    } catch (err: any) {
      res.status(err?.status || 500).json({
        error: err?.message || 'Failed to record audit entry.',
      });
    }
  });

  // 10c. Bulk Patient Import (batch append to existing Patients tab + Bulk Import History)
  router.post(
    '/clinic/patients/bulk-import',
    requireAuth,
    requireWorkspaceScopes,
    async (req: AuthedRequest, res) => {
      try {
        const user = req.authedUser!;
        const {
          spreadsheetId,
          batchId: rawBatchId,
          requestId,
          totalRowsInFile = 0,
          invalidCount = 0,
          skippedDuplicatesFromPreview = 0,
          patients: rawPatients,
        } = req.body || {};

        await verifySpreadsheetOwnership(user, spreadsheetId);
        await ensureAllTabsExist(user.accessToken, spreadsheetId);

        if (!Array.isArray(rawPatients)) {
          res.status(400).json({ error: 'Invalid patients array provided.' });
          return;
        }
        if (rawPatients.length > 1000) {
          res.status(400).json({ error: 'Maximum 1,000 patients allowed per import batch.' });
          return;
        }

        const batchId =
          typeof rawBatchId === 'string' && rawBatchId.trim()
            ? rawBatchId.trim().slice(0, 64)
            : `IMP-${Date.now().toString(36).toUpperCase()}`;

        const idempKey = requestId ? `${user.email}::bulk::${requestId}` : '';
        if (idempKey && processedRequestIds.has(idempKey)) {
          res.json({
            ok: true,
            duplicateBatchSkipped: true,
            batchId,
            importedCount: 0,
            importedPatients: [],
            skippedDuplicates: Number(skippedDuplicatesFromPreview) || 0,
            failedCount: 0,
            failedPatients: [],
            status: 'Completed' as BulkImportBatchStatus,
          });
          return;
        }

        // Read existing Patients rows from Google Sheets to prevent duplicates even across concurrent imports or retries
        const existingRes = await googleFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent("'Patients'!A1:N10000")}`,
          user.accessToken
        );
        const existingRows: string[][] = existingRes.values || [];
        const existingIds = new Set<string>();
        const existingPhones = new Set<string>();

        for (let i = 1; i < existingRows.length; i++) {
          const r = existingRows[i] || [];
          const id = String(r[0] || '').trim().toUpperCase();
          if (id) existingIds.add(id);
          const rawPhone = String(r[4] || '').trim();
          const norm = normalizeIndianMobileNumber(rawPhone, { required: false });
          if (norm.valid && norm.normalized) {
            existingPhones.add(norm.normalized);
          } else {
            const digits = rawPhone.replace(/[^\d]/g, '').slice(-10);
            if (digits.length === 10) existingPhones.add(`+91${digits}`);
          }
        }

        const nowIso = new Date().toISOString();
        const toInsert: PatientRecord[] = [];
        let skippedDuplicatesServer = 0;
        const failedPatients: Array<{ name: string; phone: string; reason: string }> = [];

        for (const item of rawPatients) {
          const name = String(item?.name || '').trim();
          const rawPhone = String(item?.phone || '').trim();
          if (!name) {
            failedPatients.push({ name: '(Unnamed)', phone: rawPhone, reason: 'Patient Name is required.' });
            continue;
          }
          const phoneCheck = normalizeIndianMobileNumber(rawPhone, { required: true });
          if (!phoneCheck.valid || !phoneCheck.normalized) {
            failedPatients.push({
              name,
              phone: rawPhone,
              reason: phoneCheck.error || 'Invalid Indian mobile number.',
            });
            continue;
          }
          const normPhone = phoneCheck.normalized;

          // Guarantee no duplicate phone or ID
          let candidateId = String(item?.id || '').trim();
          if (!candidateId || existingIds.has(candidateId.toUpperCase())) {
            // If exact ID already exists in Sheet, treat as duplicate (safe retry!)
            if (candidateId && existingIds.has(candidateId.toUpperCase())) {
              skippedDuplicatesServer += 1;
              continue;
            }
            const datePart = `${nowIso.slice(2, 4)}${nowIso.slice(5, 7)}${nowIso.slice(8, 10)}`;
            do {
              candidateId = `PAT-${datePart}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
            } while (existingIds.has(candidateId.toUpperCase()));
          }

          if (existingPhones.has(normPhone)) {
            skippedDuplicatesServer += 1;
            continue;
          }

          const rawAge = String(item?.age || '').trim();
          const ageNum = Number(rawAge);
          const safeAge =
            rawAge && Number.isFinite(ageNum) && ageNum >= 1 && ageNum <= 120
              ? String(Math.round(ageNum))
              : '';

          const rawGender = String(item?.gender || '').trim();
          const safeGender =
            rawGender === 'Male' || rawGender === 'Female' || rawGender === 'Other'
              ? rawGender
              : '';

          const record: PatientRecord = {
            id: candidateId,
            name: name.slice(0, 160),
            age: safeAge,
            gender: safeGender,
            phone: normPhone,
            chiefComplaint: String(item?.chiefComplaint || '').trim().slice(0, 300),
            medicalHistory: String(item?.medicalHistory || '').trim().slice(0, 600),
            referralSource: String(item?.referralSource || 'Bulk Import').trim().slice(0, 80),
            patientType: item?.patientType === 'Existing' ? 'Existing' : 'New',
            address: String(item?.address || '').trim().slice(0, 300),
            email: String(item?.email || '').trim().slice(0, 160),
            notes: String(item?.notes || '').trim().slice(0, 600),
            createdAt: nowIso,
            updatedAt: nowIso,
          };

          existingIds.add(record.id.toUpperCase());
          existingPhones.add(normPhone);
          toInsert.push(record);
        }

        // Write to Google Sheets in safe chunks of 100 rows
        const importedPatients: PatientRecord[] = [];
        const CHUNK_SIZE = 100;
        let syncError: string | null = null;

        for (let i = 0; i < toInsert.length; i += CHUNK_SIZE) {
          const chunk = toInsert.slice(i, i + CHUNK_SIZE);
          const serializedChunk = chunk.map((p) =>
            serializeRecord('Patients', p as unknown as Record<string, unknown>)
          );
          try {
            await appendRowsBatchToSheet(user.accessToken, spreadsheetId, 'Patients', serializedChunk);
            importedPatients.push(...chunk);
          } catch (err: any) {
            syncError = err?.message || 'Google Sheets sync failed while writing batch.';
            for (const p of chunk) {
              failedPatients.push({ name: p.name, phone: p.phone, reason: syncError! });
            }
          }
        }

        const totalSkipped = (Number(skippedDuplicatesFromPreview) || 0) + skippedDuplicatesServer;
        const totalFailed = failedPatients.length;
        const totalInvalid = Number(invalidCount) || 0;

        let status: BulkImportBatchStatus = 'Completed';
        if (importedPatients.length === 0 && (totalFailed > 0 || syncError)) {
          status = 'Failed';
        } else if (totalFailed > 0 || totalInvalid > 0) {
          status = 'Partial';
        }

        const historyRecord: BulkImportHistoryRecord = {
          batchId,
          importedAt: nowIso,
          totalRows: Number(totalRowsInFile) || rawPatients.length,
          importedCount: importedPatients.length,
          skippedDuplicates: totalSkipped,
          invalidCount: totalInvalid,
          failedCount: totalFailed,
          status,
        };

        try {
          await appendRowToSheet(
            user.accessToken,
            spreadsheetId,
            'Bulk Import History',
            serializeRecord('Bulk Import History', historyRecord as unknown as Record<string, unknown>)
          );
          const auditRow = makeAuditRow({
            actorEmail: user.email,
            action: 'BULK_PATIENTS_IMPORTED',
            entityType: 'Patients',
            entityId: batchId,
            summary: `Bulk import ${batchId}: ${importedPatients.length} imported, ${totalSkipped} duplicates skipped, ${totalInvalid} invalid, ${totalFailed} failed (${status})`,
          });
          await appendRowToSheet(user.accessToken, spreadsheetId, 'AuditLog', auditRow);
        } catch {
          // Do not falsely fail already-committed patient rows; surface status accurately below
        }

        if (idempKey && !syncError) {
          processedRequestIds.set(idempKey, Date.now());
        }

        if (syncError && importedPatients.length === 0) {
          res.status(502).json({
            ok: false,
            error: `Google Sheets synchronization failed: ${syncError}. No patients were marked imported. You can safely retry.`,
            batchId,
            importedCount: 0,
            importedPatients: [],
            skippedDuplicates: totalSkipped,
            failedCount: totalFailed,
            failedPatients,
            status: 'Failed',
            historyRecord,
          });
          return;
        }

        res.json({
          ok: true,
          batchId,
          importedCount: importedPatients.length,
          importedPatients,
          skippedDuplicates: totalSkipped,
          failedCount: totalFailed,
          failedPatients,
          status,
          syncError: syncError || undefined,
          historyRecord,
        });
      } catch (err: any) {
        res.status(err?.status || 500).json({
          error:
            err?.message ||
            'Bulk import failed while synchronizing with Google Sheets. No duplicate patients were created—please retry.',
        });
      }
    }
  );

  // 10d. Server-persisted & enforced daily WhatsApp bulk messaging quota log
  router.post(
    '/clinic/whatsapp/quota-log',
    requireAuth,
    requireWorkspaceScopes,
    async (req: AuthedRequest, res) => {
      try {
        const user = req.authedUser!;
        const {
          spreadsheetId,
          clinicId = '',
          patientId,
          patientName = '',
          patientPhone = '',
          messageType,
          status,
          attemptKey,
          timeZone = 'Asia/Kolkata',
        } = req.body || {};

        await verifySpreadsheetOwnership(user, spreadsheetId);
        await ensureAllTabsExist(user.accessToken, spreadsheetId);

        const validType: WhatsAppMessageType | null =
          messageType === 'Greetings' || messageType === 'Updates' ? messageType : null;
        const validStatus: WhatsAppSendStatus | null =
          status === 'Initiated' || status === 'Pending Confirmation' || status === 'Skipped'
            ? status
            : null;

        if (!patientId || !validType || !validStatus || !attemptKey) {
          res.status(400).json({
            error: 'Missing required WhatsApp quota tracking fields (patientId, messageType, status, attemptKey).',
          });
          return;
        }

        const date = getClinicDateISO(String(timeZone || 'Asia/Kolkata'));
        const existingRes = await googleFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent("'WhatsAppQuotaLog'!A1:N5000")}`,
          user.accessToken
        );
        const rows: string[][] = existingRes.values || [];

        const countedAttemptKeys = new Set<string>();
        let usedToday = 0;

        for (let i = 1; i < rows.length; i++) {
          const r = rows[i] || [];
          const rowDate = String(r[3] || '').trim();
          const rowStatus = String(r[11] || '').trim();
          const rowAttemptKey = String(r[12] || r[0] || '').trim();
          if (rowDate === date && rowStatus === 'Initiated' && rowAttemptKey) {
            if (!countedAttemptKeys.has(rowAttemptKey)) {
              countedAttemptKeys.add(rowAttemptKey);
              usedToday += 1;
            }
          }
        }

        const cleanAttemptKey = String(attemptKey).trim().slice(0, 160);

        // Prevent duplicate-click double counting for the same patient/message attempt
        if (validStatus === 'Initiated' && countedAttemptKeys.has(cleanAttemptKey)) {
          res.json({
            ok: true,
            duplicateSkipped: true,
            usedToday,
            remaining: Math.max(0, DAILY_WHATSAPP_QUOTA_LIMIT - usedToday),
            date,
          });
          return;
        }

        // Strict server-side cap enforcement at 50 Initiated messages per calendar day
        if (validStatus === 'Initiated' && usedToday >= DAILY_WHATSAPP_QUOTA_LIMIT) {
          res.status(429).json({
            error:
              'You have used all 50 bulk messages allowed for today. Your bulk messaging quota will reset at 12:00 AM.',
            code: 'QUOTA_EXCEEDED',
            usedToday,
            remaining: 0,
            date,
          });
          return;
        }

        const nextUsed = validStatus === 'Initiated' ? usedToday + 1 : usedToday;
        const nextRemaining = Math.max(0, DAILY_WHATSAPP_QUOTA_LIMIT - nextUsed);
        const nowIso = new Date().toISOString();

        const entry: WhatsAppQuotaLogRecord = {
          id: `WAQ-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
          clinicId: String(clinicId || spreadsheetId).slice(0, 80),
          userEmail: user.email,
          date,
          dailyLimit: DAILY_WHATSAPP_QUOTA_LIMIT,
          usedCountAfter: nextUsed,
          remainingAfter: nextRemaining,
          patientId: String(patientId).slice(0, 80),
          patientName: String(patientName).slice(0, 160),
          patientPhone: String(patientPhone).slice(0, 40),
          messageType: validType,
          status: validStatus,
          attemptKey: cleanAttemptKey,
          timestamp: nowIso,
        };

        await appendRowToSheet(
          user.accessToken,
          spreadsheetId,
          'WhatsAppQuotaLog',
          serializeRecord('WhatsAppQuotaLog', entry as unknown as Record<string, unknown>)
        );

        res.json({
          ok: true,
          entry,
          usedToday: nextUsed,
          remaining: nextRemaining,
          date,
        });
      } catch (err: any) {
        res.status(err?.status || 500).json({
          error: err?.message || 'Failed to record WhatsApp quota log.',
        });
      }
    }
  );

  // 11. AI Dental Assistant status & clinical suggestions (server-side only, de-identified)
  router.get('/ai/status', requireAuth, (_req: AuthedRequest, res) => {
    const provider = getAiDentalProvider('gemini');
    res.json(provider.getStatus());
  });

  router.post('/ai/dental-assist', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const body = req.body || {};
      if (body.privacyConsentConfirmed !== true) {
        res.status(400).json({
          error:
            'Clinic-level AI privacy consent must be enabled in Settings > AI Assistant (or confirmed in the AI panel) before sending de-identified clinical context.',
          code: 'AI_CONSENT_REQUIRED',
        });
        return;
      }

      if (body.aiEnabled === false || body.aiProvider === 'disabled') {
        res.status(400).json({
          error:
            'AI Dental Assistant is disabled in Clinic Settings. You can re-enable it anytime in Settings > AI Assistant.',
          code: 'AI_DISABLED',
        });
        return;
      }

      const provider = getAiDentalProvider(
        typeof body.aiProvider === 'string' ? body.aiProvider : 'gemini'
      );

      if (body.mode === 'organize_notes') {
        const result = await provider.organizeClinicalNotes({
          naturalLanguageNotes: String(body.naturalLanguageNotes || ''),
          age: body.age ? String(body.age) : '',
          gender: body.gender ? String(body.gender) : '',
          medicalHistory: body.medicalHistory ? String(body.medicalHistory) : '',
          knownAllergies: body.knownAllergies ? String(body.knownAllergies) : '',
          preferredModel: body.preferredModel ? String(body.preferredModel) : undefined,
        });
        res.json(result);
        return;
      }

      if (body.mode === 'post_op_instructions') {
        const result = await provider.personalizePostOpInstructions({
          treatments: Array.isArray(body.treatments) ? body.treatments : [],
          age: body.age ? String(body.age) : '',
          gender: body.gender ? String(body.gender) : '',
          medicalHistory: body.medicalHistory ? String(body.medicalHistory) : '',
          knownAllergies: body.knownAllergies ? String(body.knownAllergies) : '',
          diagnosis: body.diagnosis ? String(body.diagnosis) : '',
          preferredModel: body.preferredModel ? String(body.preferredModel) : undefined,
        });
        res.json(result);
        return;
      }

      const hasClinicalInput = Boolean(
        String(body.chiefComplaint || '').trim() ||
          String(body.clinicalFindings || '').trim() ||
          String(body.diagnosis || '').trim() ||
          String(body.plannedTreatment || '').trim()
      );
      if (!hasClinicalInput) {
        res.status(400).json({
          error:
            'Please enter at least a Chief Complaint, Clinical Findings, Working Diagnosis, or Planned Treatment before requesting AI suggestions.',
          code: 'MISSING_CLINICAL_CONTEXT',
        });
        return;
      }

      const result = await provider.suggestClinicalCare({
        age: body.age ? String(body.age) : '',
        gender: body.gender ? String(body.gender) : '',
        medicalHistory: body.medicalHistory ? String(body.medicalHistory) : '',
        knownAllergies: body.knownAllergies ? String(body.knownAllergies) : '',
        chiefComplaint: body.chiefComplaint ? String(body.chiefComplaint) : '',
        clinicalFindings: body.clinicalFindings ? String(body.clinicalFindings) : '',
        diagnosis: body.diagnosis ? String(body.diagnosis) : '',
        plannedTreatment: body.plannedTreatment ? String(body.plannedTreatment) : '',
        currentMedicines: Array.isArray(body.currentMedicines) ? body.currentMedicines : [],
        preferredModel: body.preferredModel ? String(body.preferredModel) : undefined,
      });
      res.json(result);
    } catch (err: any) {
      if (err instanceof AiProviderError) {
        res.status(err.status).json({ error: err.message, code: err.code });
        return;
      }
      res.status(502).json({
        error: err?.message || 'Unable to reach AI Dental Assistant service right now.',
        code: 'AI_UPSTREAM_ERROR',
      });
    }
  });

  return router;
}

export function createApiApp(options?: {
  enableCompression?: boolean;
  mountAtRootForServerless?: boolean;
}): express.Express {
  const app = express();
  const enableCompression = options?.enableCompression ?? true;
  const mountAtRootForServerless = options?.mountAtRootForServerless ?? false;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '6mb' }));

  app.use((req, res, next) => {
    if (req.path.startsWith('/api') || mountAtRootForServerless) {
      res.setHeader('Cache-Control', 'no-store');
    }
    next();
  });

  if (enableCompression) {
    app.use('/api', (req, res, next) => {
      const acceptEncoding = String(req.headers['accept-encoding'] || '');
      if (!/\bgzip\b/i.test(acceptEncoding)) {
        next();
        return;
      }

      const origJson = res.json.bind(res);
      res.json = ((body: unknown) => {
        if (res.headersSent) return res;
        const serialized = Buffer.from(JSON.stringify(body), 'utf8');
        if (serialized.length < 512) {
          return origJson(body);
        }
        zlib.gzip(serialized, { level: 6 }, (err, compressed) => {
          if (err || res.headersSent) {
            if (!res.headersSent) origJson(body);
            return;
          }
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Vary', 'Accept-Encoding');
          res.setHeader('Content-Length', String(compressed.length));
          res.end(compressed);
        });
        return res;
      }) as typeof res.json;

      next();
    });
  }

  const router = createApiRouter();
  app.use('/api', router);
  if (mountAtRootForServerless) {
    app.use('/.netlify/functions/api', router);
    app.use('/', router);
  }

  return app;
}
