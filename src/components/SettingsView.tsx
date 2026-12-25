import React, { useEffect, useState } from 'react';
import {
  CloudUpload,
  ExternalLink,
  FolderOpen,
  FolderSearch,
  History,
  Loader2,
  PenTool,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Table2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ClinicLogo } from './ClinicLogo';
import { ConfirmDialog } from './ConfirmDialog';
import { FullHelpGuidePanel } from './HelpAndOnboarding';
import { PWAInstallButton } from './PWAInstallButton';
import { pmsApi } from '../lib/apiClient';
import { openGoogleSpreadsheetPicker, type PickedSpreadsheet } from '../lib/googlePicker';
import { DEFAULT_PAYMENT_METHODS, DEFAULT_TIME_SLOTS } from '../lib/sheetSchema';
import { getPendingQueueStorageKey, getQuotaStorageKey } from '../lib/whatsappBulkQuota';
import {
  compressImageToDataUrl,
  formatDisplayDate,
  getGoogleDriveFolderUrl,
  getGoogleSheetUrl,
} from '../lib/utils';
import type {
  ClinicDataset,
  ClinicSettings,
  DriveBackupFile,
  PaymentMode,
} from '../types/pms';

export type SettingsTab = 'clinic' | 'doctor' | 'billing' | 'appointments' | 'backups' | 'help';

interface SettingsViewProps {
  dataset: ClinicDataset;
  getAccessToken: () => string | null;
  onSwitchSpreadsheet: (spreadsheetId: string, spreadsheetName?: string) => Promise<void>;
  onUpdateSettings: (nextSettings: ClinicSettings, previousSummary: string) => Promise<void>;
  onRestoreCompleted: () => Promise<void>;
  onNotify: (kind: 'success' | 'error', text: string) => void;
  onRestartTour?: () => void;
  initialTab?: SettingsTab;
  onClearInitialTab?: () => void;
}

export function SettingsView({
  dataset,
  getAccessToken,
  onSwitchSpreadsheet,
  onUpdateSettings,
  onRestoreCompleted,
  onNotify,
  onRestartTour,
  initialTab,
  onClearInitialTab,
}: SettingsViewProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab || 'clinic');

  useEffect(() => {
    if (!initialTab) return;
    setActiveTab(initialTab);
    onClearInitialTab?.();
  }, [initialTab, onClearInitialTab]);
  const [form, setForm] = useState<ClinicSettings>(dataset.settings);
  const [timeSlotsText, setTimeSlotsText] = useState(
    (dataset.settings.timeSlots || DEFAULT_TIME_SLOTS).join(', ')
  );
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  // Switch spreadsheet via Google Picker state
  const [pickingSheet, setPickingSheet] = useState(false);
  const [pendingSwitchSheet, setPendingSwitchSheet] = useState<PickedSpreadsheet | null>(null);
  const [switchingSheet, setSwitchingSheet] = useState(false);

  // Backups state
  const [backups, setBackups] = useState<DriveBackupFile[]>([]);
  const [loadingBackups, setLoadingBackups] = useState(false);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState<DriveBackupFile | null>(null);
  const [restoring, setRestoring] = useState(false);

  // Authorized test-data reset state
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resettingTestData, setResettingTestData] = useState(false);

  useEffect(() => {
    setForm(dataset.settings);
    setTimeSlotsText((dataset.settings.timeSlots || DEFAULT_TIME_SLOTS).join(', '));
  }, [dataset.settings]);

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

  const handleConfirmResetTestData = async () => {
    setResettingTestData(true);
    try {
      const res = await pmsApi.resetTestData({
        spreadsheetId: dataset.settings.spreadsheetId,
        backupsFolderId: dataset.settings.backupsFolderId,
        confirmationText: resetConfirmText,
      });
      setConfirmResetOpen(false);
      setResetConfirmText('');
      // Clear local cached WhatsApp quota/pending queue only for this clinic account after server confirms reset.
      const clinicKey = dataset.settings.clinicId || dataset.settings.spreadsheetId || 'default';
      try {
        window.localStorage.removeItem(getQuotaStorageKey(clinicKey));
        window.localStorage.removeItem(getPendingQueueStorageKey(clinicKey));
      } catch {
        // Ignore storage errors
      }
      onNotify(
        'success',
        `Cleared ${res.clearedTabs.length} test patient/clinical tabs. Settings, headers, and TreatmentCatalog were preserved.${
          res.safetyBackupName ? ` Safety backup saved as "${res.safetyBackupName}".` : ''
        }`
      );
      await onRestoreCompleted();
      await fetchBackups();
    } catch (err: any) {
      onNotify('error', err?.message || 'Test data reset failed. Your spreadsheet was not modified.');
    } finally {
      setResettingTestData(false);
    }
  };

  const handleOpenPickerForSwitch = async () => {
    const token = getAccessToken();
    if (!token) {
      onNotify('error', 'Your Google session expired. Please sign in again to pick a spreadsheet.');
      return;
    }
    setPickingSheet(true);
    try {
      const picked = await openGoogleSpreadsheetPicker({
        accessToken: token,
        title: 'Switch active DentFlow PMS Google Spreadsheet',
      });
      if (!picked) return;
      if (picked.id === dataset.settings.spreadsheetId) {
        onNotify('success', 'That spreadsheet is already connected as your active clinic file.');
        return;
      }
      setPendingSwitchSheet(picked);
    } catch (err: any) {
      onNotify('error', err?.message || 'Unable to open Google Picker.');
    } finally {
      setPickingSheet(false);
    }
  };

  const handleConfirmSwitchSpreadsheet = async () => {
    if (!pendingSwitchSheet) return;
    setSwitchingSheet(true);
    try {
      await onSwitchSpreadsheet(pendingSwitchSheet.id, pendingSwitchSheet.name);
      setPendingSwitchSheet(null);
    } catch {
      // Error notification already handled by parent handler
    } finally {
      setSwitchingSheet(false);
    }
  };

  const recentAudit = [...dataset.auditLog]
    .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''))
    .slice(0, 25);

  return (
    <div className="space-y-6">
      {/* Google Drive & Picker Connection Status Banner */}
      <section className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-[#9B7B42] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-bold text-[#172B3A]">
              Google Drive Connected
            </h2>
            <p className="text-xs text-[#68747C] mt-0.5">
              Authorized for{' '}
              <span className="font-semibold text-[#253A4A]">{dataset.settings.ownerEmail}</span> ·
              DentFlow only accesses clinic files created by this app or selected by you.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleOpenPickerForSwitch}
            disabled={pickingSheet}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C6A46A]/30 bg-[#E8D6B3]/40 px-3.5 py-2 text-xs font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/65 disabled:opacity-60"
          >
            {pickingSheet ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FolderSearch className="h-3.5 w-3.5" />
            )}
            Switch Spreadsheet
          </button>
          <a
            href={getGoogleSheetUrl(dataset.settings.spreadsheetId)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-3.5 py-2 text-xs font-semibold text-[#3C4D58] hover:bg-[#EFECE4]"
          >
            <Table2 className="h-3.5 w-3.5 text-[#247A63]" />
            View My Google Sheet
            <ExternalLink className="h-3 w-3 text-[#68747C]" />
          </a>
          <a
            href={getGoogleDriveFolderUrl(dataset.settings.clinicFolderId)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-3.5 py-2 text-xs font-semibold text-[#3C4D58] hover:bg-[#EFECE4]"
          >
            <FolderOpen className="h-3.5 w-3.5 text-[#2A7D75]" />
            Open My Google Drive
            <ExternalLink className="h-3 w-3 text-[#68747C]" />
          </a>
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(pendingSwitchSheet)}
        title="Switch Connected Google Spreadsheet?"
        description={
          pendingSwitchSheet
            ? `Switch DentFlow PMS to "${pendingSwitchSheet.name}"? Your previous spreadsheet will remain untouched in your Google Drive, and no existing rows in either spreadsheet will be overwritten.`
            : ''
        }
        confirmLabel="Switch Spreadsheet"
        tone="primary"
        busy={switchingSheet}
        onCancel={() => setPendingSwitchSheet(null)}
        onConfirm={handleConfirmSwitchSpreadsheet}
      />

      {/* Install App (PWA) Card */}
      <PWAInstallButton variant="card" />

      {/* Settings Sub-navigation Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-[#F4F0E7] p-1">
        {(
          [
            ['clinic', 'Clinic Profile'],
            ['doctor', 'Doctor & Signature'],
            ['billing', 'Billing & Tax (GST)'],
            ['appointments', 'Appointment Slots'],
            ['backups', 'Backup, Restore & Audit'],
            ['help', 'Help & Guide'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === id
                ? 'bg-[#FFFEFB] text-[#8F6F36] shadow-xs'
                : 'text-[#68747C] hover:text-[#172B3A]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Clinic Profile Tab */}
      {activeTab === 'clinic' && (
        <section className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-5 sm:p-6 space-y-5">
          <div className="border-b border-[#EFECE4] pb-3">
            <h3 className="text-base font-bold text-[#172B3A]">Clinic Profile & Hours</h3>
            <p className="text-xs text-[#68747C]">
              Used dynamically across Dashboard, WhatsApp messages, Prescriptions, and Invoices.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#E5DFD3] bg-[#EFECE4] p-4">
            <ClinicLogo logoDataUrl={form.logoDataUrl} clinicName={form.clinicName} size="lg" />
            <div className="flex-1 min-w-[180px]">
              <p className="text-xs font-semibold text-[#172B3A]">Clinic Logo</p>
              <div className="mt-2 flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-1.5 text-xs font-medium text-[#3C4D58] hover:bg-[#EFECE4]">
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
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#68747C] hover:text-[#B94D4D] px-2 py-1"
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
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Clinic Name <span className="text-[#B94D4D]">*</span>
              </label>
              <input
                type="text"
                required
                value={form.clinicName}
                onChange={(e) => setForm({ ...form, clinicName: e.target.value })}
                className="w-full rounded-lg border border-[#DDD5C7] px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Clinic Phone Number
              </label>
              <input
                type="tel"
                value={form.clinicPhone}
                onChange={(e) => setForm({ ...form, clinicPhone: e.target.value })}
                className="w-full rounded-lg border border-[#DDD5C7] px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Clinic WhatsApp Number <span className="text-[#B94D4D]">*</span>
              </label>
              <input
                type="tel"
                required
                value={form.whatsappNumber}
                onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                className="w-full rounded-lg border border-[#DDD5C7] px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Clinic Email
              </label>
              <input
                type="email"
                value={form.clinicEmail}
                onChange={(e) => setForm({ ...form, clinicEmail: e.target.value })}
                className="w-full rounded-lg border border-[#DDD5C7] px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Working Days
              </label>
              <input
                type="text"
                value={form.workingDays}
                onChange={(e) => setForm({ ...form, workingDays: e.target.value })}
                placeholder="Mon - Sat"
                className="w-full rounded-lg border border-[#DDD5C7] px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Opening Time
              </label>
              <input
                type="time"
                value={form.openingTime}
                onChange={(e) => setForm({ ...form, openingTime: e.target.value })}
                className="w-full rounded-lg border border-[#DDD5C7] px-3.5 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Closing Time
              </label>
              <input
                type="time"
                value={form.closingTime}
                onChange={(e) => setForm({ ...form, closingTime: e.target.value })}
                className="w-full rounded-lg border border-[#DDD5C7] px-3.5 py-2 text-sm font-mono"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Full Clinic Address <span className="text-[#B94D4D]">*</span>
              </label>
              <textarea
                rows={2}
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full rounded-lg border border-[#DDD5C7] px-3.5 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Google Maps Location Link <span className="text-[#B94D4D]">*</span>
              </label>
              <input
                type="url"
                required
                value={form.mapsLink}
                onChange={(e) => setForm({ ...form, mapsLink: e.target.value })}
                className="w-full rounded-lg border border-[#DDD5C7] px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setConfirmSaveOpen(true)}
              className="rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-5 py-2.5 text-sm font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
            >
              Review & Save Settings
            </button>
          </div>
        </section>
      )}

      {/* Doctor & Signature Tab */}
      {activeTab === 'doctor' && (
        <section className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-5 sm:p-6 space-y-5">
          <div className="border-b border-[#EFECE4] pb-3">
            <h3 className="text-base font-bold text-[#172B3A]">
              Doctor Credentials & Digital Signature
            </h3>
            <p className="text-xs text-[#68747C]">
              Appears on generated A4 Prescriptions and Invoices.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Doctor / Dentist Name <span className="text-[#B94D4D]">*</span>
              </label>
              <input
                type="text"
                required
                value={form.ownerName}
                onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                className="w-full rounded-lg border border-[#DDD5C7] px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Qualifications
              </label>
              <input
                type="text"
                value={form.qualifications}
                onChange={(e) => setForm({ ...form, qualifications: e.target.value })}
                placeholder="e.g., BDS, MDS (Prosthodontics)"
                className="w-full rounded-lg border border-[#DDD5C7] px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Medical / Dental Registration Number (MRN)
              </label>
              <input
                type="text"
                value={form.mrn}
                onChange={(e) => setForm({ ...form, mrn: e.target.value })}
                placeholder="e.g., A-12345"
                className="w-full rounded-lg border border-[#DDD5C7] px-3.5 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                State Dental Council / Registration Authority
              </label>
              <input
                type="text"
                value={form.registrationAuthority}
                onChange={(e) => setForm({ ...form, registrationAuthority: e.target.value })}
                placeholder="e.g., State Dental Council"
                className="w-full rounded-lg border border-[#DDD5C7] px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#E5DFD3] bg-[#EFECE4] p-4">
            {form.doctorSignatureDataUrl ? (
              <img
                src={form.doctorSignatureDataUrl}
                alt="Doctor signature preview"
                className="h-16 max-w-[200px] object-contain rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] p-2"
              />
            ) : (
              <div className="h-16 w-44 rounded-lg border border-dashed border-[#DDD5C7] bg-[#FFFEFB] flex items-center justify-center text-xs text-[#68747C]">
                <PenTool className="h-4 w-4 mr-1.5" />
                No signature uploaded
              </div>
            )}
            <div className="flex-1 min-w-[200px]">
              <p className="text-xs font-semibold text-[#172B3A]">Doctor’s Signature (PNG / JPG)</p>
              <p className="text-[11px] text-[#68747C] mt-0.5">
                Stored securely in your clinic’s own Google Spreadsheet and embedded in Prescription
                A4 PDFs.
              </p>
              <div className="mt-2 flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-1.5 text-xs font-medium text-[#3C4D58] hover:bg-[#EFECE4]">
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
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#68747C] hover:text-[#B94D4D] px-2 py-1"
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
              className="rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-5 py-2.5 text-sm font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
            >
              Review & Save Settings
            </button>
          </div>
        </section>
      )}

      {/* Billing & Tax Configuration Tab */}
      {activeTab === 'billing' && (
        <section className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-5 sm:p-6 space-y-5">
          <div className="border-b border-[#EFECE4] pb-3">
            <h3 className="text-base font-bold text-[#172B3A]">Billing, Currency & Tax Settings</h3>
            <p className="text-xs text-[#68747C]">
              Tax / GST is never applied automatically unless explicitly enabled and configured here.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">Currency</label>
              <select
                value={form.currencySymbol || '₹'}
                onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
                className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-2 text-sm"
              >
                <option value="₹">INR (₹)</option>
                <option value="$">USD ($)</option>
                <option value="€">EUR (€)</option>
                <option value="£">GBP (£)</option>
                <option value="AED ">AED</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Invoice Number Prefix
              </label>
              <input
                type="text"
                value={form.invoicePrefix || 'INV'}
                onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value.toUpperCase() })}
                placeholder="INV"
                className="w-full rounded-lg border border-[#DDD5C7] px-3.5 py-2 text-sm font-mono"
              />
            </div>

            <div className="sm:col-span-2 rounded-xl border border-[#E5DFD3] bg-[#EFECE4] p-4 space-y-3">
              <label className="flex items-center gap-2.5 text-sm font-semibold text-[#172B3A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.gstEnabled)}
                  onChange={(e) => setForm({ ...form, gstEnabled: e.target.checked })}
                  className="rounded border-[#DDD5C7] text-[#9B7B42] focus:ring-[#C6A46A]/25"
                />
                <span>Enable GST / Tax on Invoices (only if your clinic is tax-registered)</span>
              </label>

              {form.gstEnabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                      GSTIN / Tax Registration Number
                    </label>
                    <input
                      type="text"
                      value={form.gstNumber}
                      onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
                      placeholder="e.g., 27AABCU9603R1ZM"
                      className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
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
                      className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-2 text-sm font-mono"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#3C4D58] mb-2">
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
                          ? 'border-[#C6A46A]/65 bg-[#E8D6B3]/40 text-[#8F6F36]'
                          : 'border-[#E5DFD3] bg-[#FFFEFB] text-[#68747C]'
                      }`}
                    >
                      {mode}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Invoice Footer Text
              </label>
              <input
                type="text"
                value={form.invoiceFooterText}
                onChange={(e) => setForm({ ...form, invoiceFooterText: e.target.value })}
                placeholder="Thank you for choosing our clinic."
                className="w-full rounded-lg border border-[#DDD5C7] px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setConfirmSaveOpen(true)}
              className="rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-5 py-2.5 text-sm font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
            >
              Review & Save Settings
            </button>
          </div>
        </section>
      )}

      {/* Appointments Configuration Tab */}
      {activeTab === 'appointments' && (
        <section className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-5 sm:p-6 space-y-5">
          <div className="border-b border-[#EFECE4] pb-3">
            <h3 className="text-base font-bold text-[#172B3A]">Appointment Preferences</h3>
            <p className="text-xs text-[#68747C]">
              Configure default appointment duration and quick time slot chips shown during booking.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Default Appointment Duration (minutes)
              </label>
              <select
                value={form.defaultDurationMinutes || 30}
                onChange={(e) =>
                  setForm({ ...form, defaultDurationMinutes: Number(e.target.value) || 30 })
                }
                className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-2 text-sm"
              >
                <option value={15}>15 minutes</option>
                <option value={20}>20 minutes</option>
                <option value={30}>30 minutes</option>
                <option value={45}>45 minutes</option>
                <option value={60}>60 minutes</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Supported Appointment Statuses
              </label>
              <p className="text-xs text-[#68747C] rounded-lg border border-[#E5DFD3] bg-[#EFECE4] px-3 py-2">
                Scheduled · Confirmed · Checked In · Completed · Cancelled · No Show
              </p>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Quick Time Slots (24-hour HH:MM separated by commas)
              </label>
              <textarea
                rows={2}
                value={timeSlotsText}
                onChange={(e) => setTimeSlotsText(e.target.value)}
                placeholder="09:30, 10:00, 10:30, 11:00, 16:00, 16:30, 17:00"
                className="w-full rounded-lg border border-[#DDD5C7] px-3.5 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setConfirmSaveOpen(true)}
              className="rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-5 py-2.5 text-sm font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
            >
              Review & Save Settings
            </button>
          </div>
        </section>
      )}

      {/* Backup, Restore & Audit Tab */}
      {activeTab === 'backups' && (
        <div className="space-y-6">
          <section className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-[#EFECE4] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#172B3A]">
                  Google Drive Backup & Restore
                </h3>
                <p className="text-xs text-[#68747C] mt-0.5">
                  Snapshots are stored inside your clinic’s{' '}
                  <span className="font-mono">Backups/</span> Drive folder.
                </p>
              </div>
              <button
                type="button"
                onClick={fetchBackups}
                disabled={loadingBackups}
                className="rounded-lg p-1.5 text-[#68747C] hover:bg-[#F4F0E7]"
                title="Refresh backups list"
              >
                <RefreshCw className={`h-4 w-4 ${loadingBackups ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <button
              type="button"
              onClick={handleCreateBackup}
              disabled={creatingBackup}
              className="inline-flex items-center justify-center gap-2 rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-4 py-2.5 text-sm font-semibold text-[#FFFEFB] hover:bg-[#203D50] disabled:opacity-60"
            >
              <CloudUpload className="h-4 w-4" />
              <span>
                {creatingBackup ? 'Saving Backup to Google Drive...' : 'Create Backup Now'}
              </span>
            </button>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#3C4D58]">
                Saved Snapshots ({backups.length})
              </p>
              {loadingBackups ? (
                <p className="text-xs text-[#68747C] py-4">Checking your Backups folder...</p>
              ) : backups.length === 0 ? (
                <p className="text-xs text-[#68747C] py-4">
                  No Drive backups created yet. Create a regular backup to protect your clinic data.
                </p>
              ) : (
                <div className="divide-y divide-[#EFECE4] max-h-72 overflow-y-auto border border-[#E5DFD3] rounded-lg">
                  {backups.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-mono font-medium text-[#253A4A] truncate">{b.name}</p>
                        <p className="text-[11px] text-[#68747C]">
                          {formatDisplayDate(b.createdTime)} ·{' '}
                          {b.size
                            ? `${Math.max(1, Math.round(Number(b.size) / 1024))} KB`
                            : 'JSON'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRestoreTarget(b)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#B98742]/30 bg-[#B98742]/12 px-2.5 py-1 text-xs font-semibold text-[#8C6328] hover:bg-[#B98742]/18 shrink-0"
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

          {/* Authorized Test Patient & Clinical Data Reset */}
          <section className="rounded-xl border border-[#B94D4D]/30 bg-[#B94D4D]/12 p-5 sm:p-6 space-y-4">
            <div className="border-b border-[#B94D4D]/30/70 pb-3">
              <h3 className="text-base font-bold text-[#9B3A3A]">
                Reset Test Patient &amp; Clinical Data
              </h3>
              <p className="text-xs text-[#9B3A3A]/80 mt-0.5 leading-relaxed">
                For testing phase cleanup only. Clears rows 2+ from Patients, Appointments,
                FollowUps, DentalChart, Treatments, Billing, Payments, Expenses, Prescriptions,
                Bulk Import History, and WhatsAppQuotaLog on the currently connected spreadsheet.
              </p>
            </div>
            <ul className="text-xs text-[#9B3A3A]/90 space-y-1 list-disc list-inside">
              <li>Automatically saves a Pre-Reset JSON Safety Snapshot to your Backups folder first.</li>
              <li>Preserves your Google Spreadsheet file, all tab headers, Settings, TreatmentCatalog, and Drive folders.</li>
              <li>Does not touch Firebase user accounts or any other dentist’s Google Drive.</li>
            </ul>
            <div className="flex flex-col sm:flex-row sm:items-end gap-3 pt-1">
              <div className="flex-1">
                <label className="block text-xs font-semibold text-[#9B3A3A] mb-1">
                  Type <span className="font-mono">RESET TEST DATA</span> to unlock reset
                </label>
                <input
                  type="text"
                  value={resetConfirmText}
                  onChange={(e) => setResetConfirmText(e.target.value)}
                  placeholder="RESET TEST DATA"
                  className="w-full rounded-lg border border-[#B94D4D]/30 bg-[#FFFEFB] px-3.5 py-2 text-sm font-mono text-[#172B3A]"
                />
              </div>
              <button
                type="button"
                disabled={resetConfirmText.trim().toUpperCase() !== 'RESET TEST DATA' || resettingTestData}
                onClick={() => setConfirmResetOpen(true)}
                className="inline-flex items-center justify-center gap-2 min-h-[40px] rounded-lg bg-[#B94D4D] px-4 py-2 text-xs font-semibold text-[#FFFEFB] hover:bg-[#B94D4D] disabled:opacity-50 shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Test Records
              </button>
            </div>
          </section>

          <section className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DFD3] px-4 sm:px-5 py-3.5">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-[#9B7B42] shrink-0" />
                <h3 className="text-sm font-bold text-[#172B3A]">
                  Recent Audit Log (Read-Only Accountability Trail)
                </h3>
              </div>
              <span className="font-mono text-xs text-[#68747C] tabular-nums">
                Showing latest {recentAudit.length} of {dataset.auditLog.length}
              </span>
            </div>

            {/* Mobile Audit Cards (< md) */}
            <div className="md:hidden divide-y divide-[#EFECE4]">
              {recentAudit.map((entry) => (
                <div key={entry.id} className="p-4 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-[#8F6F36]">{entry.action}</span>
                    <span className="font-mono text-[11px] text-[#68747C]">
                      {entry.timestamp ? new Date(entry.timestamp).toLocaleString() : '—'}
                    </span>
                  </div>
                  <p className="text-[#253A4A] font-medium">{entry.summary}</p>
                  <p className="font-mono text-[11px] text-[#68747C] truncate">
                    {entry.entityType} · {entry.entityId} · {entry.actorEmail}
                  </p>
                </div>
              ))}
            </div>

            {/* Desktop Audit Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E5DFD3] bg-[#EFECE4] font-semibold text-[#68747C]">
                  <tr>
                    <th className="px-4 py-2.5">Timestamp</th>
                    <th className="px-4 py-2.5">Action</th>
                    <th className="px-4 py-2.5">Entity</th>
                    <th className="px-4 py-2.5">Summary</th>
                    <th className="px-4 py-2.5">User</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {recentAudit.map((entry) => (
                    <tr key={entry.id}>
                      <td className="px-4 py-2.5 font-mono text-[#68747C] whitespace-nowrap">
                        {entry.timestamp ? new Date(entry.timestamp).toLocaleString() : '—'}
                      </td>
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#8F6F36] whitespace-nowrap">
                        {entry.action}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[#3C4D58] whitespace-nowrap">
                        {entry.entityType} · {entry.entityId}
                      </td>
                      <td className="px-4 py-2.5 text-[#253A4A]">{entry.summary}</td>
                      <td className="px-4 py-2.5 text-[#68747C] whitespace-nowrap">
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

      {/* Help & Guide Tab */}
      {activeTab === 'help' && (
        <FullHelpGuidePanel onRestartTour={onRestartTour} />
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

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset test patient & clinical data?"
        description="DentFlow PMS will automatically save a Pre-Reset Safety Snapshot into your Backups folder, then clear rows 2+ in patient and clinical tabs on this connected spreadsheet only. Your clinic Settings, TreatmentCatalog, headers, spreadsheet file, and other accounts will remain completely untouched."
        details={[
          `Connected Clinic: ${dataset.settings.clinicName}`,
          `Records to clear: ${dataset.patients.length} patients, ${dataset.appointments.length} appointments, ${dataset.prescriptions.length} prescriptions, ${dataset.billing.length} invoices, ${dataset.payments.length} payments`,
          'Preserved: Row 1 headers, Settings, TreatmentCatalog, AuditLog, Drive folders',
        ]}
        confirmLabel="Create Safety Backup & Reset"
        tone="danger"
        busy={resettingTestData}
        onConfirm={handleConfirmResetTestData}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
}
