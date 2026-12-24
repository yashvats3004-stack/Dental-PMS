import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import {
  type BulkPatientRawRow,
  type BulkPatientValidatedRow,
  downloadCsvTemplate,
  downloadErrorReportCsv,
  downloadExcelTemplate,
  mapValidatedRowToPatientRecord,
  parseUploadedPatientFile,
  validateBulkPatientRows,
} from '../lib/bulkPatientImport';
import { pmsApi } from '../lib/apiClient';
import { generateRequestId } from '../lib/utils';
import type {
  BulkImportBatchStatus,
  BulkImportHistoryRecord,
  PatientRecord,
} from '../types/pms';

interface BulkPatientImportModalProps {
  open: boolean;
  spreadsheetId: string;
  existingPatients: PatientRecord[];
  importHistory?: BulkImportHistoryRecord[];
  onClose: () => void;
  onImportComplete: () => Promise<void>;
}

interface ImportResultState {
  batchId: string;
  totalRowsInFile: number;
  importedCount: number;
  skippedDuplicates: number;
  invalidCount: number;
  failedCount: number;
  status: BulkImportBatchStatus;
  syncError?: string;
  failedPatients: Array<{ name: string; phone: string; reason: string }>;
  failedRecordsForRetry: PatientRecord[];
  previewRowsSnapshot: BulkPatientValidatedRow[];
}

export function BulkPatientImportModal({
  open,
  spreadsheetId,
  existingPatients,
  importHistory = [],
  onClose,
  onImportComplete,
}: BulkPatientImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [step, setStep] = useState<'upload' | 'preview' | 'result'>('upload');
  const [rawRows, setRawRows] = useState<BulkPatientRawRow[]>([]);
  const [manualSkipKeys, setManualSkipKeys] = useState<Record<string, boolean>>({});
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResultState | null>(null);
  const [batchId, setBatchId] = useState<string>(() => `IMP-${Date.now().toString(36).toUpperCase()}`);
  const requestIdRef = useRef<string>(generateRequestId());

  const validated = useMemo(() => {
    const base = validateBulkPatientRows(rawRows, existingPatients);
    const mergedRows = base.rows.map((r) => ({
      ...r,
      skipImport:
        r.status !== 'valid' ? true : Boolean(manualSkipKeys[r.rowKey]),
    }));
    const importableCount = mergedRows.filter((r) => r.status === 'valid' && !r.skipImport).length;
    return {
      rows: mergedRows,
      summary: { ...base.summary, importableCount },
    };
  }, [rawRows, existingPatients, manualSkipKeys]);

  if (!open) return null;

  const resetAll = () => {
    setStep('upload');
    setRawRows([]);
    setManualSkipKeys({});
    setUploadedFileName('');
    setError(null);
    setResult(null);
    setBatchId(`IMP-${Date.now().toString(36).toUpperCase()}`);
    requestIdRef.current = generateRequestId();
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const parsed = await parseUploadedPatientFile(file);
      if (parsed.missingHeaders.length > 0) {
        setError(
          `Missing required column heading(s): ${parsed.missingHeaders.join(', ')}. Please use the official DentFlow PMS Excel template.`
        );
        return;
      }
      if (parsed.rows.length === 0) {
        setError('No patient rows found in the uploaded file.');
        return;
      }
      setUploadedFileName(file.name);
      setRawRows(parsed.rows);
      setManualSkipKeys({});
      setBatchId(`IMP-${Date.now().toString(36).toUpperCase()}`);
      requestIdRef.current = generateRequestId();
      setStep('preview');
    } catch (err: any) {
      setError(err?.message || 'Failed to read uploaded file.');
    } finally {
      setUploading(false);
    }
  };

  const updateRawCell = (rowIndex: number, field: keyof BulkPatientRawRow, value: string) => {
    setRawRows((prev) =>
      prev.map((row, idx) => (idx === rowIndex ? { ...row, [field]: value } : row))
    );
  };

  const handleConfirmImport = async (retryPatients?: PatientRecord[]) => {
    if (importing) return;
    setError(null);

    const usedIds = new Set<string>(existingPatients.map((p) => p.id.toUpperCase()));
    const nowIso = new Date().toISOString();

    const patientsToImport: PatientRecord[] = retryPatients
      ? retryPatients
      : validated.rows
          .filter((r) => r.status === 'valid' && !r.skipImport)
          .map((r) => mapValidatedRowToPatientRecord(r, usedIds, nowIso));

    if (patientsToImport.length === 0) {
      setError('No valid non-duplicate patients selected to import.');
      return;
    }

    setImporting(true);
    const activeBatchId = retryPatients ? `${batchId}-R` : batchId;
    const activeRequestId = retryPatients ? generateRequestId() : requestIdRef.current;

    try {
      const response = await pmsApi.bulkImportPatients({
        spreadsheetId,
        batchId: activeBatchId,
        requestId: activeRequestId,
        totalRowsInFile: validated.summary.totalDetected,
        invalidCount: validated.summary.invalidCount,
        skippedDuplicatesFromPreview: validated.summary.duplicateCount,
        patients: patientsToImport,
      });

      const failedNamesSet = new Set(
        (response.failedPatients || []).map((f) => `${f.name.toLowerCase()}::${f.phone}`)
      );
      const retryQueue = patientsToImport.filter((p) =>
        failedNamesSet.has(`${p.name.toLowerCase()}::${p.phone}`)
      );

      setResult({
        batchId: response.batchId,
        totalRowsInFile: validated.summary.totalDetected,
        importedCount: response.importedCount,
        skippedDuplicates: response.skippedDuplicates,
        invalidCount: validated.summary.invalidCount,
        failedCount: response.failedCount,
        status: response.status,
        syncError: response.syncError,
        failedPatients: response.failedPatients || [],
        failedRecordsForRetry: retryQueue,
        previewRowsSnapshot: validated.rows,
      });
      setStep('result');
      await onImportComplete();
    } catch (err: any) {
      const msg =
        err?.message ||
        'Google Sheets synchronization failed. No patients were falsely marked imported—please retry safely.';
      setError(msg);
      setResult({
        batchId: activeBatchId,
        totalRowsInFile: validated.summary.totalDetected,
        importedCount: 0,
        skippedDuplicates: validated.summary.duplicateCount,
        invalidCount: validated.summary.invalidCount,
        failedCount: patientsToImport.length,
        status: 'Failed',
        syncError: msg,
        failedPatients: patientsToImport.map((p) => ({
          name: p.name,
          phone: p.phone,
          reason: msg,
        })),
        failedRecordsForRetry: patientsToImport,
        previewRowsSnapshot: validated.rows,
      });
      setStep('result');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B3C]/45 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Bulk Add Patients"
    >
      <div className="w-full max-w-6xl max-h-[92vh] flex flex-col rounded-2xl border border-[#E5DFD3] bg-[#FFFEFB] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E5DFD3] bg-[#EFECE4] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8D6B3]/40 text-[#8F6F36]">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#172B3A]">Bulk Add Patients</h2>
              <p className="text-xs text-[#68747C]">
                Download template, preview & validate Indian mobile numbers, and import safely into Google Sheets
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              resetAll();
              onClose();
            }}
            aria-label="Close bulk import modal"
            className="rounded-lg p-1.5 text-[#68747C] hover:bg-[#EAE4D6] hover:text-[#3C4D58]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-[#B94D4D]/30 bg-[#B94D4D]/12 px-3.5 py-2.5 text-xs text-[#9B3A3A]">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: Download Template & Upload File */}
          {step === 'upload' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-[#C6A46A]/30 bg-[#E8D6B3]/40 p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#172B3A]">
                    1. Download Standardized Template
                  </h3>
                  <p className="text-xs text-[#68747C] leading-relaxed">
                    Includes all 13 columns (A–M), bold frozen header row, filters, Text-formatted
                    phone columns, sample rows, and an Instructions worksheet.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        downloadExcelTemplate().catch((err) =>
                          setError(err?.message || 'Could not generate Excel template.')
                        );
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[40px] rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-4 py-2 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download Excel Template (.xlsx)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadCsvTemplate()}
                      className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-4 py-2 text-xs font-semibold text-[#3C4D58] hover:bg-[#EFECE4]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download CSV Template</span>
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-dashed border-[#DDD5C7] bg-[#EFECE4] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#172B3A]">
                    2. Upload Completed File
                  </h3>
                  <p className="text-xs text-[#68747C] leading-relaxed">
                    Supports <strong>.xlsx</strong> and <strong>.csv</strong> files up to 5 MB
                    (max 1,000 rows). Uploading only opens a preview — nothing is saved until you
                    confirm.
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.csv"
                    className="hidden"
                    onChange={(e) => handleFileSelected(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg border border-[#C6A46A]/65 bg-[#FFFEFB] px-4 py-2 text-xs font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/65 disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploading ? 'Reading file...' : 'Upload Completed Excel File'}</span>
                  </button>
                </div>
              </div>

              {importHistory.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-[#68747C]">
                    Recent Bulk Import History
                  </h3>
                  <div className="overflow-x-auto rounded-xl border border-[#E5DFD3]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#EFECE4] border-b border-[#E5DFD3] text-[#68747C]">
                        <tr>
                          <th className="px-3 py-2">Batch ID</th>
                          <th className="px-3 py-2">Date</th>
                          <th className="px-3 py-2">Total</th>
                          <th className="px-3 py-2">Imported</th>
                          <th className="px-3 py-2">Duplicates</th>
                          <th className="px-3 py-2">Invalid</th>
                          <th className="px-3 py-2">Failed</th>
                          <th className="px-3 py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFECE4]">
                        {importHistory.slice(0, 8).map((h) => (
                          <tr key={h.batchId}>
                            <td className="px-3 py-2 font-mono font-semibold text-[#253A4A]">{h.batchId}</td>
                            <td className="px-3 py-2 font-mono text-[11px] text-[#68747C]">
                              {h.importedAt ? new Date(h.importedAt).toLocaleString() : '—'}
                            </td>
                            <td className="px-3 py-2 font-mono">{h.totalRows}</td>
                            <td className="px-3 py-2 font-mono text-[#247A63] font-semibold">{h.importedCount}</td>
                            <td className="px-3 py-2 font-mono text-[#B98742]">{h.skippedDuplicates}</td>
                            <td className="px-3 py-2 font-mono text-[#B94D4D]">{h.invalidCount}</td>
                            <td className="px-3 py-2 font-mono text-[#B94D4D]">{h.failedCount}</td>
                            <td className="px-3 py-2">
                              <span
                                className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                  h.status === 'Completed'
                                    ? 'bg-[#247A63]/18 text-[#1D6350]'
                                    : h.status === 'Partial'
                                      ? 'bg-[#B98742]/18 text-[#8C6328]'
                                      : 'bg-[#B94D4D]/18 text-[#9B3A3A]'
                                }`}
                              >
                                {h.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 2: Preview & Validate */}
          {step === 'preview' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#172B3A]">
                    Preview: {uploadedFileName}
                  </p>
                  <p className="text-xs text-[#68747C]">
                    Fix any invalid entries inline below or download the error report. Duplicates are skipped safely by default.
                  </p>
                </div>
                {(validated.summary.invalidCount > 0 || validated.summary.duplicateCount > 0) && (
                  <button
                    type="button"
                    onClick={() => downloadErrorReportCsv(validated.rows)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#B98742]/30 bg-[#B98742]/12 px-3 py-1.5 text-xs font-semibold text-[#8C6328] hover:bg-[#B98742]/18"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download Error Report</span>
                  </button>
                )}
              </div>

              {/* Summary Counters */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center text-xs">
                <div className="rounded-lg border border-[#E5DFD3] bg-[#EFECE4] p-2.5">
                  <p className="text-[10px] font-semibold uppercase text-[#68747C]">Detected</p>
                  <p className="font-mono text-base font-bold text-[#172B3A]">{validated.summary.totalDetected}</p>
                </div>
                <div className="rounded-lg border border-[#247A63]/30 bg-[#247A63]/12 p-2.5">
                  <p className="text-[10px] font-semibold uppercase text-[#247A63]">Valid</p>
                  <p className="font-mono text-base font-bold text-[#1D6350]">{validated.summary.validCount}</p>
                </div>
                <div className="rounded-lg border border-[#B98742]/30 bg-[#B98742]/12 p-2.5">
                  <p className="text-[10px] font-semibold uppercase text-[#B98742]">Duplicates</p>
                  <p className="font-mono text-base font-bold text-[#8C6328]">{validated.summary.duplicateCount}</p>
                </div>
                <div className="rounded-lg border border-[#B94D4D]/30 bg-[#B94D4D]/12 p-2.5">
                  <p className="text-[10px] font-semibold uppercase text-[#B94D4D]">Invalid</p>
                  <p className="font-mono text-base font-bold text-[#9B3A3A]">{validated.summary.invalidCount}</p>
                </div>
                <div className="rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] p-2.5">
                  <p className="text-[10px] font-semibold uppercase text-[#68747C]">Samples Excluded</p>
                  <p className="font-mono text-base font-bold text-[#68747C]">{validated.summary.sampleCount}</p>
                </div>
              </div>

              {/* Editable Preview Table */}
              <div className="overflow-x-auto rounded-xl border border-[#E5DFD3] max-h-[42vh]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 z-10 bg-[#F4F0E7] border-b border-[#E5DFD3] text-[#3C4D58]">
                    <tr>
                      <th className="px-2.5 py-2 whitespace-nowrap">Row</th>
                      <th className="px-2.5 py-2 whitespace-nowrap">Status</th>
                      <th className="px-2.5 py-2 min-w-[160px]">Patient Name *</th>
                      <th className="px-2.5 py-2 min-w-[140px]">Contact Number *</th>
                      <th className="px-2.5 py-2 whitespace-nowrap">Normalized</th>
                      <th className="px-2.5 py-2 w-[70px]">Age</th>
                      <th className="px-2.5 py-2 w-[96px]">Gender</th>
                      <th className="px-2.5 py-2 min-w-[130px]">Alt Phone</th>
                      <th className="px-2.5 py-2 min-w-[200px]">Validation / Notes</th>
                      <th className="px-2.5 py-2 text-center">Skip</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE4]">
                    {validated.rows.map((r, idx) => (
                      <tr
                        key={r.rowKey}
                        className={
                          r.status === 'invalid'
                            ? 'bg-[#B94D4D]/12'
                            : r.status === 'duplicate'
                              ? 'bg-[#B98742]/12'
                              : r.status === 'sample'
                                ? 'bg-[#EFECE4] text-[#68747C]'
                                : 'bg-[#FFFEFB]'
                        }
                      >
                        <td className="px-2.5 py-2 font-mono">{r.raw.rowNumber}</td>
                        <td className="px-2.5 py-2 whitespace-nowrap">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              r.status === 'valid'
                                ? 'bg-[#247A63]/18 text-[#1D6350]'
                                : r.status === 'duplicate'
                                  ? 'bg-amber-200 text-[#8C6328]'
                                  : r.status === 'sample'
                                    ? 'bg-[#EAE4D6] text-[#68747C]'
                                    : 'bg-rose-200 text-[#9B3A3A]'
                            }`}
                          >
                            {r.status === 'sample'
                              ? 'Sample'
                              : r.status === 'duplicate'
                                ? 'Duplicate'
                                : r.status === 'invalid'
                                  ? 'Invalid'
                                  : 'Valid'}
                          </span>
                        </td>
                        <td className="px-2.5 py-1.5">
                          <input
                            type="text"
                            disabled={r.isSample}
                            value={r.raw.patientName}
                            onChange={(e) => updateRawCell(idx, 'patientName', e.target.value)}
                            className="w-full rounded border border-[#E5DFD3] bg-[#FFFEFB] px-2 py-1 text-xs disabled:bg-transparent"
                          />
                        </td>
                        <td className="px-2.5 py-1.5">
                          <input
                            type="text"
                            disabled={r.isSample}
                            value={r.raw.contactNumber}
                            onChange={(e) => updateRawCell(idx, 'contactNumber', e.target.value)}
                            className="w-full rounded border border-[#E5DFD3] bg-[#FFFEFB] px-2 py-1 text-xs font-mono disabled:bg-transparent"
                          />
                        </td>
                        <td className="px-2.5 py-2 font-mono text-[11px] text-[#8F6F36] whitespace-nowrap">
                          {r.normalizedPhone || '—'}
                        </td>
                        <td className="px-2.5 py-1.5">
                          <input
                            type="text"
                            disabled={r.isSample}
                            value={r.raw.age}
                            onChange={(e) => updateRawCell(idx, 'age', e.target.value)}
                            className="w-full rounded border border-[#E5DFD3] bg-[#FFFEFB] px-2 py-1 text-xs font-mono disabled:bg-transparent"
                          />
                        </td>
                        <td className="px-2.5 py-1.5">
                          <input
                            type="text"
                            disabled={r.isSample}
                            value={r.raw.gender}
                            onChange={(e) => updateRawCell(idx, 'gender', e.target.value)}
                            className="w-full rounded border border-[#E5DFD3] bg-[#FFFEFB] px-2 py-1 text-xs disabled:bg-transparent"
                          />
                        </td>
                        <td className="px-2.5 py-1.5">
                          <input
                            type="text"
                            disabled={r.isSample}
                            value={r.raw.alternateContactNumber}
                            onChange={(e) => updateRawCell(idx, 'alternateContactNumber', e.target.value)}
                            className="w-full rounded border border-[#E5DFD3] bg-[#FFFEFB] px-2 py-1 text-xs font-mono disabled:bg-transparent"
                          />
                        </td>
                        <td className="px-2.5 py-2 text-[11px]">
                          {r.isSample ? (
                            'Sample row — automatically excluded'
                          ) : r.errors.length > 0 ? (
                            <span className="text-[#9B3A3A] font-medium">{r.errors.join(' ')}</span>
                          ) : r.duplicateReason ? (
                            <span className="text-[#8C6328] font-medium">{r.duplicateReason}</span>
                          ) : (
                            <span className="text-[#247A63]">Ready to import</span>
                          )}
                        </td>
                        <td className="px-2.5 py-2 text-center">
                          {r.status === 'valid' ? (
                            <input
                              type="checkbox"
                              checked={r.skipImport}
                              onChange={(e) =>
                                setManualSkipKeys((prev) => ({
                                  ...prev,
                                  [r.rowKey]: e.target.checked,
                                }))
                              }
                              className="h-4 w-4 rounded border-[#DDD5C7] text-[#9B7B42]"
                            />
                          ) : (
                            <span className="text-[10px] font-semibold text-[#68747C]">Yes</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={resetAll}
                  className="min-h-[40px] rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-4 py-2 text-xs font-semibold text-[#3C4D58] hover:bg-[#EFECE4]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={importing || validated.summary.importableCount === 0}
                  onClick={() => handleConfirmImport()}
                  className="inline-flex items-center gap-1.5 min-h-[40px] rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-5 py-2 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50] disabled:opacity-45"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {importing
                      ? 'Importing to Google Sheets...'
                      : `Confirm & Import Patients (${validated.summary.importableCount})`}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Completion Summary */}
          {step === 'result' && result && (
            <div className="space-y-5">
              <div
                className={`rounded-xl border p-5 flex items-start gap-3 ${
                  result.status === 'Failed'
                    ? 'border-[#B94D4D]/30 bg-[#B94D4D]/12'
                    : result.status === 'Partial'
                      ? 'border-[#B98742]/30 bg-[#B98742]/12'
                      : 'border-[#247A63]/30 bg-[#247A63]/12'
                }`}
              >
                {result.status === 'Failed' ? (
                  <AlertTriangle className="h-6 w-6 text-[#B94D4D] shrink-0" />
                ) : (
                  <CheckCircle2 className="h-6 w-6 text-[#247A63] shrink-0" />
                )}
                <div>
                  <h3 className="text-base font-bold text-[#172B3A]">
                    {result.status === 'Failed'
                      ? 'Bulk Patient Import Failed'
                      : 'Bulk Patient Import Completed'}
                  </h3>
                  <p className="text-xs text-[#3C4D58] mt-0.5 font-mono">
                    Batch ID: {result.batchId} · Status: {result.status}
                  </p>
                  {result.syncError && (
                    <p className="text-xs text-[#9B3A3A] mt-2 font-medium">{result.syncError}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center text-xs">
                <div className="rounded-lg border border-[#E5DFD3] bg-[#EFECE4] p-3">
                  <p className="text-[10px] font-semibold uppercase text-[#68747C]">Total Records in Excel</p>
                  <p className="font-mono text-lg font-bold text-[#172B3A]">{result.totalRowsInFile}</p>
                </div>
                <div className="rounded-lg border border-[#247A63]/30 bg-[#247A63]/12 p-3">
                  <p className="text-[10px] font-semibold uppercase text-[#247A63]">Successfully Imported</p>
                  <p className="font-mono text-lg font-bold text-[#1D6350]">{result.importedCount}</p>
                </div>
                <div className="rounded-lg border border-[#B98742]/30 bg-[#B98742]/12 p-3">
                  <p className="text-[10px] font-semibold uppercase text-[#B98742]">Duplicate Records Skipped</p>
                  <p className="font-mono text-lg font-bold text-[#8C6328]">{result.skippedDuplicates}</p>
                </div>
                <div className="rounded-lg border border-[#B94D4D]/30 bg-[#B94D4D]/12 p-3">
                  <p className="text-[10px] font-semibold uppercase text-[#B94D4D]">Invalid Records</p>
                  <p className="font-mono text-lg font-bold text-[#9B3A3A]">{result.invalidCount}</p>
                </div>
                <div className="rounded-lg border border-[#B94D4D]/30 bg-[#B94D4D]/12 p-3">
                  <p className="text-[10px] font-semibold uppercase text-[#B94D4D]">Failed Records</p>
                  <p className="font-mono text-lg font-bold text-[#9B3A3A]">{result.failedCount}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <div className="flex flex-wrap items-center gap-2">
                  {(result.invalidCount > 0 || result.skippedDuplicates > 0) && (
                    <button
                      type="button"
                      onClick={() => downloadErrorReportCsv(result.previewRowsSnapshot)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg border border-[#B98742]/30 bg-[#B98742]/12 px-4 py-2 text-xs font-semibold text-[#8C6328] hover:bg-[#B98742]/18"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download Error Report</span>
                    </button>
                  )}
                  {result.failedRecordsForRetry.length > 0 && (
                    <button
                      type="button"
                      disabled={importing}
                      onClick={() => handleConfirmImport(result.failedRecordsForRetry)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg border border-[#B94D4D]/30 bg-[#B94D4D]/12 px-4 py-2 text-xs font-semibold text-[#9B3A3A] hover:bg-[#B94D4D]/18 disabled:opacity-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Retry Failed Rows ({result.failedRecordsForRetry.length})</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={resetAll}
                    className="min-h-[40px] rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-4 py-2 text-xs font-semibold text-[#3C4D58] hover:bg-[#EFECE4]"
                  >
                    Import Another File
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetAll();
                      onClose();
                    }}
                    className="min-h-[40px] rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-5 py-2 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
                  >
                    View Patients
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetAll();
                      onClose();
                    }}
                    className="min-h-[40px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-4 py-2 text-xs font-semibold text-[#3C4D58] hover:bg-[#EFECE4]"
                  >
                    Back to Patients
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
