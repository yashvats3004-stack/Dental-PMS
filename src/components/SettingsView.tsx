import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CloudUpload,
  ExternalLink,
  FolderOpen,
  History,
  PenTool,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Table2,
  Upload,
  X,
} from 'lucide-react';
import { ClinicLogo } from './ClinicLogo';
import { ConfirmDialog } from './ConfirmDialog';
import { PWAInstallButton } from './PWAInstallButton';
import { pmsApi } from '../lib/apiClient';
import { DEFAULT_PAYMENT_METHODS, DEFAULT_TIME_SLOTS } from '../lib/sheetSchema';
import {
  compressImageToDataUrl,
  formatDisplayDate,
  getGoogleDriveFolderUrl,
  getGoogleSheetUrl,
} from '../lib/utils';
import type {
  AiStatusResponse,
  ClinicDataset,
  ClinicSettings,
  DriveBackupFile,
  PaymentMode,
} from '../types/pms';

interface SettingsViewProps {
  dataset: ClinicDataset;
  onUpdateSettings: (nextSettings: ClinicSettings, previousSummary: string) => Promise<void>;
  onRestoreCompleted: () => Promise<void>;
  onNotify: (kind: 'success' | 'error', text: string) => void;
}

type SettingsTab = 'clinic' | 'doctor' | 'billing' | 'appointments' | 'ai' | 'backups';

export function SettingsView({
  dataset,
  onUpdateSettings,
  onRestoreCompleted,
  onNotify,
}: SettingsViewProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('clinic');
  const [form, setForm] = useState<ClinicSettings>(dataset.settings);
  const [timeSlotsText, setTimeSlotsText] = useState(
    (dataset.settings.timeSlots || DEFAULT_TIME_SLOTS).join(', ')
  );
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  // Backups state
  const [backups, setBackups] = useState<DriveBackupFile[]>([]);
  const [loadingBackups, setLoadingBackups] = useState(false);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState<DriveBackupFile | null>(null);
  const [restoring, setRestoring] = useState(false);

  // AI status state (read-only server status)
  const [aiStatus, setAiStatus] = useState<AiStatusResponse | null>(null);

  useEffect(() => {
    setForm(dataset.settings);
    setTimeSlotsText((dataset.settings.timeSlots || DEFAULT_TIME_SLOTS).join(', '));
  }, [dataset.settings]);

  useEffect(() => {
    pmsApi
      .getAiStatus()
      .then((res) => setAiStatus(res))
      .catch(() => setAiStatus(null));
  }, []);

  const fetchBackups = async () => {
    if (!dataset.settings.spreadsheetId || !dataset.settings.backupsFolderId) return;
    setLoadingBackups(true);
    try {
      const res = await pmsApi.listBackups(
        dataset.settings.spreadsheetId,
        dataset.settings.backupsFolderId
      );
      setBackups(res.backups || []);
    } catch (err: any) {
      onNotify('error', err?.message || 'Could not load Drive backups list.');
    } finally {
      setLoadingBackups(false);
    }
  };

  useEffect(() => {
    fetchBackups();
  }, [dataset.settings.spreadsheetId, dataset.settings.backupsFolderId]);

  const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 160);
      setForm((prev) => ({ ...prev, logoDataUrl: dataUrl }));
    } catch (err: any) {
      onNotify('error', err?.message || 'Failed to process selected logo image.');
    }
  };

  const handleSignatureFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 260);
      setForm((prev) => ({ ...prev, doctorSignatureDataUrl: dataUrl }));
    } catch (err: any) {
      onNotify('error', err?.message || 'Failed to process selected signature image.');
    }
  };

  const togglePaymentMethod = (mode: PaymentMode) => {
    setForm((prev) => {
      const current = prev.enabledPaymentMethods || DEFAULT_PAYMENT_METHODS;
      const exists = current.includes(mode);
      const next = exists ? current.filter((m) => m !== mode) : [...current, mode];
      return {
        ...prev,
        enabledPaymentMethods: next.length > 0 ? next : [mode],
      };
    });
  };

  const handleConfirmSaveSettings = async () => {
    setSavingSettings(true);
    try {
      const parsedSlots = timeSlotsText
        .split(',')
        .map((s) => s.trim())
        .filter((s) => /^\d{2}:\d{2}$/.test(s));
      const payload: ClinicSettings = {
        ...form,
        timeSlots: parsedSlots.length > 0 ? parsedSlots : DEFAULT_TIME_SLOTS,
      };
      const prevSummary = `${dataset.settings.clinicName} | ${dataset.settings.ownerName} | ${dataset.settings.whatsappNumber}`;
      await onUpdateSettings(payload, prevSummary);
      setConfirmSaveOpen(false);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreateBackup = async () => {
    setCreatingBackup(true);
    try {
      const res = await pmsApi.createBackup(
        dataset.settings.spreadsheetId,
        dataset.settings.backupsFolderId
      );
      onNotify(
        'success',
        `Backup "${res.backup.name}" saved safely in your Google Drive Backups folder.`
      );
      await fetchBackups();
    } catch (err: any) {
      onNotify('error', err?.message || 'Backup creation failed.');
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!restoreTarget) return;
    setRestoring(true);
    try {
      const res = await pmsApi.restoreBackup(
        dataset.settings.spreadsheetId,
        dataset.settings.backupsFolderId,
        restoreTarget.id
      );
      setRestoreTarget(null);
      onNotify(
        'success',
        `Restored "${res.restoredBackupName}". A pre-restore safety snapshot ("${res.safetyBackupName}") was saved automatically.`
      );
      await onRestoreCompleted();
      await fetchBackups();
    } catch (err: any) {
      onNotify('error', err?.message || 'Restore failed. Your original spreadsheet was not altered.');
    } finally {
      setRestoring(false);
    }
  };

  const recentAudit = [...dataset.auditLog]
    .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''))
    .slice(0, 25);

  return (
    <div className="space-y-6">
      {/* Google Drive & Sheets Connection Status Banner */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-teal-600 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Google Drive & Google Sheets Connected
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Authorized for{' '}
              <span className="font-semibold text-slate-800">{dataset.settings.ownerEmail}</span> ·
              All clinic records, prescriptions, and invoices are stored in your isolated clinic
              folder.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            href={getGoogleSheetUrl(dataset.settings.spreadsheetId)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Table2 className="h-3.5 w-3.5 text-emerald-700" />
            View My Google Sheet
            <ExternalLink className="h-3 w-3 text-slate-400" />
          </a>
          <a
            href={getGoogleDriveFolderUrl(dataset.settings.clinicFolderId)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FolderOpen className="h-3.5 w-3.5 text-sky-700" />
            Open My Google Drive
            <ExternalLink className="h-3 w-3 text-slate-400" />
          </a>
        </div>
      </section>

      {/* Install App (PWA) Card */}
      <PWAInstallButton variant="card" />

      {/* Settings Sub-navigation Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
        {(
          [
            ['clinic', 'Clinic Profile'],
            ['doctor', 'Doctor & Signature'],
            ['billing', 'Billing & Tax (GST)'],
            ['appointments', 'Appointment Slots'],
            ['ai', 'AI Assistant'],
            ['backups', 'Backup, Restore & Audit'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === id
                ? 'bg-white text-teal-800 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Clinic Profile Tab */}
      {activeTab === 'clinic' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-slate-900">Clinic Profile & Hours</h3>
            <p className="text-xs text-slate-500">
              Used dynamically across Dashboard, WhatsApp messages, Prescriptions, and Invoices.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <ClinicLogo logoDataUrl={form.logoDataUrl} clinicName={form.clinicName} size="lg" />
            <div className="flex-1 min-w-[180px]">
              <p className="text-xs font-semibold text-slate-900">Clinic Logo</p>
              <div className="mt-2 flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{form.logoDataUrl ? 'Replace logo' : 'Upload logo'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleLogoFile}
                    className="sr-only"
                  />
                </label>
                {form.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, logoDataUrl: '' }))}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-rose-600 px-2 py-1"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reset to default
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Clinic Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={form.clinicName}
                onChange={(e) => setForm({ ...form, clinicName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Clinic Phone Number
              </label>
              <input
                type="tel"
                value={form.clinicPhone}
                onChange={(e) => setForm({ ...form, clinicPhone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Clinic WhatsApp Number <span className="text-rose-600">*</span>
              </label>
              <input
                type="tel"
                required
                value={form.whatsappNumber}
                onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Clinic Email
              </label>
              <input
                type="email"
                value={form.clinicEmail}
                onChange={(e) => setForm({ ...form, clinicEmail: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Working Days
              </label>
              <input
                type="text"
                value={form.workingDays}
                onChange={(e) => setForm({ ...form, workingDays: e.target.value })}
                placeholder="Mon - Sat"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Opening Time
              </label>
              <input
                type="time"
                value={form.openingTime}
                onChange={(e) => setForm({ ...form, openingTime: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Closing Time
              </label>
              <input
                type="time"
                value={form.closingTime}
                onChange={(e) => setForm({ ...form, closingTime: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Clinic Address <span className="text-rose-600">*</span>
              </label>
              <textarea
                rows={2}
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Google Maps Location Link <span className="text-rose-600">*</span>
              </label>
              <input
                type="url"
                required
                value={form.mapsLink}
                onChange={(e) => setForm({ ...form, mapsLink: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setConfirmSaveOpen(true)}
              className="rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
            >
              Review & Save Settings
            </button>
          </div>
        </section>
      )}

      {/* Doctor & Signature Tab */}
      {activeTab === 'doctor' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-slate-900">
              Doctor Credentials & Digital Signature
            </h3>
            <p className="text-xs text-slate-500">
              Appears on generated A4 Prescriptions and Invoices.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Doctor / Dentist Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={form.ownerName}
                onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Qualifications
              </label>
              <input
                type="text"
                value={form.qualifications}
                onChange={(e) => setForm({ ...form, qualifications: e.target.value })}
                placeholder="e.g., BDS, MDS (Prosthodontics)"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Medical / Dental Registration Number (MRN)
              </label>
              <input
                type="text"
                value={form.mrn}
                onChange={(e) => setForm({ ...form, mrn: e.target.value })}
                placeholder="e.g., A-12345"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                State Dental Council / Registration Authority
              </label>
              <input
                type="text"
                value={form.registrationAuthority}
                onChange={(e) => setForm({ ...form, registrationAuthority: e.target.value })}
                placeholder="e.g., State Dental Council"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            {form.doctorSignatureDataUrl ? (
              <img
                src={form.doctorSignatureDataUrl}
                alt="Doctor signature preview"
                className="h-16 max-w-[200px] object-contain rounded-lg border border-slate-200 bg-white p-2"
              />
            ) : (
              <div className="h-16 w-44 rounded-lg border border-dashed border-slate-300 bg-white flex items-center justify-center text-xs text-slate-400">
                <PenTool className="h-4 w-4 mr-1.5" />
                No signature uploaded
              </div>
            )}
            <div className="flex-1 min-w-[200px]">
              <p className="text-xs font-semibold text-slate-900">Doctor’s Signature (PNG / JPG)</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Stored securely in your clinic’s own Google Spreadsheet and embedded in Prescription
                A4 PDFs.
              </p>
              <div className="mt-2 flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5" />
                  <span>
                    {form.doctorSignatureDataUrl ? 'Replace signature' : 'Upload signature'}
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleSignatureFile}
                    className="sr-only"
                  />
                </label>
                {form.doctorSignatureDataUrl && (
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, doctorSignatureDataUrl: '' }))}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-rose-600 px-2 py-1"
                  >
                    <X className="h-3.5 w-3.5" />
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setConfirmSaveOpen(true)}
              className="rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
            >
              Review & Save Settings
            </button>
          </div>
        </section>
      )}

      {/* Billing & Tax Configuration Tab */}
      {activeTab === 'billing' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-slate-900">Billing, Currency & Tax Settings</h3>
            <p className="text-xs text-slate-500">
              Tax / GST is never applied automatically unless explicitly enabled and configured here.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Currency</label>
              <select
                value={form.currencySymbol || '₹'}
                onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
              >
                <option value="₹">INR (₹)</option>
                <option value="$">USD ($)</option>
                <option value="€">EUR (€)</option>
                <option value="£">GBP (£)</option>
                <option value="AED ">AED</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Invoice Number Prefix
              </label>
              <input
                type="text"
                value={form.invoicePrefix || 'INV'}
                onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value.toUpperCase() })}
                placeholder="INV"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono"
              />
            </div>

            <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.gstEnabled)}
                  onChange={(e) => setForm({ ...form, gstEnabled: e.target.checked })}
                  className="rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                />
                <span>Enable GST / Tax on Invoices (only if your clinic is tax-registered)</span>
              </label>

              {form.gstEnabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      GSTIN / Tax Registration Number
                    </label>
                    <input
                      type="text"
                      value={form.gstNumber}
                      onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
                      placeholder="e.g., 27AABCU9603R1ZM"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Default Tax Rate (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      value={form.defaultTaxRate}
                      onChange={(e) =>
                        setForm({ ...form, defaultTaxRate: Number(e.target.value) || 0 })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Accepted Payment Methods
              </label>
              <div className="flex flex-wrap gap-2">
                {DEFAULT_PAYMENT_METHODS.map((mode) => {
                  const enabled = (form.enabledPaymentMethods || DEFAULT_PAYMENT_METHODS).includes(
                    mode
                  );
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => togglePaymentMethod(mode)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        enabled
                          ? 'border-teal-600 bg-teal-50 text-teal-800'
                          : 'border-slate-200 bg-white text-slate-500'
                      }`}
                    >
                      {mode}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Invoice Footer Text
              </label>
              <input
                type="text"
                value={form.invoiceFooterText}
                onChange={(e) => setForm({ ...form, invoiceFooterText: e.target.value })}
                placeholder="Thank you for choosing our clinic."
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setConfirmSaveOpen(true)}
              className="rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
            >
              Review & Save Settings
            </button>
          </div>
        </section>
      )}

      {/* Appointments Configuration Tab */}
      {activeTab === 'appointments' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-slate-900">Appointment Preferences</h3>
            <p className="text-xs text-slate-500">
              Configure default appointment duration and quick time slot chips shown during booking.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Appointment Duration (minutes)
              </label>
              <select
                value={form.defaultDurationMinutes || 30}
                onChange={(e) =>
                  setForm({ ...form, defaultDurationMinutes: Number(e.target.value) || 30 })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
              >
                <option value={15}>15 minutes</option>
                <option value={20}>20 minutes</option>
                <option value={30}>30 minutes</option>
                <option value={45}>45 minutes</option>
                <option value={60}>60 minutes</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Supported Appointment Statuses
              </label>
              <p className="text-xs text-slate-600 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                Scheduled · Confirmed · Waiting · In Progress · Completed · Cancelled · No Show
              </p>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Quick Time Slots (24-hour HH:MM separated by commas)
              </label>
              <textarea
                rows={2}
                value={timeSlotsText}
                onChange={(e) => setTimeSlotsText(e.target.value)}
                placeholder="09:30, 10:00, 10:30, 11:00, 16:00, 16:30, 17:00"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setConfirmSaveOpen(true)}
              className="rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
            >
              Review & Save Settings
            </button>
          </div>
        </section>
      )}

      {/* AI Dental Assistant Tab */}
      {activeTab === 'ai' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-slate-900">
              Free AI Dental Assistant Settings
            </h3>
            <p className="text-xs text-slate-500">
              Configure clinical decision-support suggestions, de-identification, and clinic privacy
              consent. DentFlow PMS works 100% normally even if AI is disabled or rate-limited.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Bot className="h-5 w-5 text-teal-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Server-Side AI Provider Status:{' '}
                  {aiStatus?.configured ? (
                    <span className="text-emerald-700">Connected (Server Environment)</span>
                  ) : aiStatus === null ? (
                    <span className="text-slate-600">Checking server status...</span>
                  ) : (
                    <span className="text-amber-700">Server Secret Not Configured</span>
                  )}
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  AI requests run exclusively on the backend server via the platform environment
                  secret — API keys are never stored in browser code or Google Sheets. Free-tier
                  provider rate limits and daily quotas apply.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 p-4 space-y-3">
              <label className="flex items-start gap-2.5 text-sm font-semibold text-slate-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.aiEnabled !== false && form.aiProvider !== 'disabled'}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      aiEnabled: e.target.checked,
                      aiProvider: e.target.checked ? 'gemini' : 'disabled',
                    })
                  }
                  className="mt-0.5 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                />
                <span>
                  Enable Free AI Dental Assistant
                  <span className="block text-xs font-normal text-slate-500 mt-0.5">
                    When disabled, AI panels stay hidden and all prescriptions, manual formulary
                    search, and local medication safety checks remain available.
                  </span>
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Free-Tier AI Model
                </label>
                <select
                  value={form.aiModel || 'gemini-4-hydrogen'}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      aiModel: e.target.value as 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite',
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
                >
                  {(
                    aiStatus?.availableModels || [
                      {
                        id: 'gemini-4-hydrogen',
                        label: 'Gemini 4 Hydrogen (Free-tier balanced)',
                        note: '',
                      },
                      {
                        id: 'gemini-3.5-flash-lite',
                        label: 'Gemini 3.5 Flash-Lite (Free-tier fast)',
                        note: '',
                      },
                    ]
                  ).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex items-start gap-2">
                <Sparkles className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Modular provider interface allows switching free-tier models or providers in the
                  backend without changing your clinic spreadsheet or prescription records.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-800 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-amber-950">
                    De-Identification & Clinic Privacy Consent
                  </p>
                  <p className="text-[11px] text-amber-900 mt-0.5">
                    Before sending any prompt, DentFlow PMS strips patient name, ID, phone, email,
                    and address so only de-identified clinical details (age, gender, allergies,
                    history, complaint, findings, diagnosis) leave your clinic workspace.
                  </p>
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs font-medium text-slate-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.aiDeidentifyPatientData !== false}
                  onChange={(e) =>
                    setForm({ ...form, aiDeidentifyPatientData: e.target.checked })
                  }
                  className="mt-0.5 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                />
                <span>
                  Enforce automatic de-identification before AI requests (Recommended)
                </span>
              </label>

              <label className="flex items-start gap-2.5 text-xs font-medium text-slate-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.aiPrivacyConsentConfirmed)}
                  onChange={(e) =>
                    setForm({ ...form, aiPrivacyConsentConfirmed: e.target.checked })
                  }
                  className="mt-0.5 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                />
                <span>
                  I confirm clinic consent to use de-identified clinical text with the AI Dental
                  Assistant for decision support only (dentist remains solely responsible for
                  verifying prescriptions, doses, allergies, and clinical decisions).
                </span>
              </label>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setConfirmSaveOpen(true)}
              className="rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
            >
              Review & Save Settings
            </button>
          </div>
        </section>
      )}

      {/* Backup, Restore & Audit Tab */}
      {activeTab === 'backups' && (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Google Drive Backup & Restore
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Snapshots are stored inside your clinic’s{' '}
                  <span className="font-mono">Backups/</span> Drive folder.
                </p>
              </div>
              <button
                type="button"
                onClick={fetchBackups}
                disabled={loadingBackups}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                title="Refresh backups list"
              >
                <RefreshCw className={`h-4 w-4 ${loadingBackups ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <button
              type="button"
              onClick={handleCreateBackup}
              disabled={creatingBackup}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              <CloudUpload className="h-4 w-4" />
              <span>
                {creatingBackup ? 'Saving Backup to Google Drive...' : 'Create Backup Now'}
              </span>
            </button>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                Saved Snapshots ({backups.length})
              </p>
              {loadingBackups ? (
                <p className="text-xs text-slate-500 py-4">Checking your Backups folder...</p>
              ) : backups.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">
                  No Drive backups created yet. Create a regular backup to protect your clinic data.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto border border-slate-200 rounded-lg">
                  {backups.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-mono font-medium text-slate-800 truncate">{b.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {formatDisplayDate(b.createdTime)} ·{' '}
                          {b.size
                            ? `${Math.max(1, Math.round(Number(b.size) / 1024))} KB`
                            : 'JSON'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRestoreTarget(b)}
                        className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100 shrink-0"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Restore
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 sm:px-5 py-3.5">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-teal-600 shrink-0" />
                <h3 className="text-sm font-bold text-slate-900">
                  Recent Audit Log (Read-Only Accountability Trail)
                </h3>
              </div>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                Showing latest {recentAudit.length} of {dataset.auditLog.length}
              </span>
            </div>

            {/* Mobile Audit Cards (< md) */}
            <div className="md:hidden divide-y divide-slate-100">
              {recentAudit.map((entry) => (
                <div key={entry.id} className="p-4 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-teal-800">{entry.action}</span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {entry.timestamp ? new Date(entry.timestamp).toLocaleString('en-IN') : '—'}
                    </span>
                  </div>
                  <p className="text-slate-800 font-medium">{entry.summary}</p>
                  <p className="font-mono text-[11px] text-slate-500 truncate">
                    {entry.entityType} · {entry.entityId} · {entry.actorEmail}
                  </p>
                </div>
              ))}
            </div>

            {/* Desktop Audit Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/70 font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Timestamp</th>
                    <th className="px-4 py-2.5">Action</th>
                    <th className="px-4 py-2.5">Entity</th>
                    <th className="px-4 py-2.5">Summary</th>
                    <th className="px-4 py-2.5">User</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentAudit.map((entry) => (
                    <tr key={entry.id}>
                      <td className="px-4 py-2.5 font-mono text-slate-500 whitespace-nowrap">
                        {entry.timestamp ? new Date(entry.timestamp).toLocaleString('en-IN') : '—'}
                      </td>
                      <td className="px-4 py-2.5 font-mono font-semibold text-teal-800 whitespace-nowrap">
                        {entry.action}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                        {entry.entityType} · {entry.entityId}
                      </td>
                      <td className="px-4 py-2.5 text-slate-800">{entry.summary}</td>
                      <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">
                        {entry.actorEmail}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      <ConfirmDialog
        open={confirmSaveOpen}
        title="Save updated clinic settings to Google Sheets?"
        description="This updates your clinic's Settings tab and records the change in AuditLog."
        details={[
          `Clinic: ${form.clinicName}`,
          `Doctor: ${form.ownerName}${form.qualifications ? ` (${form.qualifications})` : ''}`,
          `GST / Tax: ${form.gstEnabled ? `Enabled (${form.defaultTaxRate}%)` : 'Disabled'}`,
        ]}
        confirmLabel="Confirm & Save"
        busy={savingSettings}
        onConfirm={handleConfirmSaveSettings}
        onCancel={() => setConfirmSaveOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(restoreTarget)}
        title="Restore clinic spreadsheet from this backup?"
        description="Before restoring, DentFlow PMS will automatically save a Pre-Restore Safety Snapshot of your current spreadsheet into your Backups folder so nothing is ever lost."
        details={
          restoreTarget
            ? [
                `Selected Backup: ${restoreTarget.name}`,
                `Created: ${formatDisplayDate(restoreTarget.createdTime)}`,
              ]
            : undefined
        }
        confirmLabel="Create Safety Backup & Restore"
        tone="danger"
        busy={restoring}
        onConfirm={handleConfirmRestore}
        onCancel={() => setRestoreTarget(null)}
      />
    </div>
  );
}
