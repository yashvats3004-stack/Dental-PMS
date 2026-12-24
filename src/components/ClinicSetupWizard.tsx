import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FolderSearch,
  FolderTree,
  Loader2,
  LogOut,
  PenTool,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { ClinicLogo } from './ClinicLogo';
import { openGoogleSpreadsheetPicker } from '../lib/googlePicker';
import { compressImageToDataUrl, generateRequestId } from '../lib/utils';
import type { ClinicSetupInput } from '../lib/apiClient';
import type { UserProfile } from '../types/pms';

interface ClinicSetupWizardProps {
  user: UserProfile;
  linkedSpreadsheet?: { id: string; name?: string } | null;
  onClearLinkedSpreadsheet?: () => void;
  onConnectExistingSpreadsheet: (spreadsheetId: string, spreadsheetName?: string) => Promise<void>;
  getAccessToken: () => string | null;
  onComplete: (input: ClinicSetupInput) => Promise<void>;
  onLogout: () => void;
}

export function ClinicSetupWizard({
  user,
  linkedSpreadsheet,
  onClearLinkedSpreadsheet,
  onConnectExistingSpreadsheet,
  getAccessToken,
  onComplete,
  onLogout,
}: ClinicSetupWizardProps) {
  // Clinic Information
  const [clinicName, setClinicName] = useState('');
  const [address, setAddress] = useState('');
  const [clinicPhone, setClinicPhone] = useState('');
  const [clinicEmail, setClinicEmail] = useState(user.email || '');
  const [mapsLink, setMapsLink] = useState('');
  const [openingTime, setOpeningTime] = useState('09:30');
  const [closingTime, setClosingTime] = useState('20:00');
  const [workingDays, setWorkingDays] = useState('Mon - Sat');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [currencySymbol, setCurrencySymbol] = useState('₹');
  const [logoDataUrl, setLogoDataUrl] = useState('');

  // Doctor Information
  const [ownerName, setOwnerName] = useState(user.displayName || '');
  const [qualifications, setQualifications] = useState('');
  const [mrn, setMrn] = useState('');
  const [registrationAuthority, setRegistrationAuthority] = useState('');
  const [doctorSignatureDataUrl, setDoctorSignatureDataUrl] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [pickingSheet, setPickingSheet] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const requestIdRef = useRef<string>(generateRequestId());

  const handlePickExistingSheet = async () => {
    setError(null);
    const token = getAccessToken();
    if (!token) {
      setError('Your Google session has expired. Please switch account or sign in again.');
      return;
    }

    setPickingSheet(true);
    try {
      const picked = await openGoogleSpreadsheetPicker({
        accessToken: token,
        title: 'Select your existing DentFlow PMS Google Spreadsheet',
      });
      if (!picked) return;
      await onConnectExistingSpreadsheet(picked.id, picked.name);
    } catch (err: any) {
      setError(
        err?.message || 'Unable to select a Google Spreadsheet right now. Please try again.'
      );
    } finally {
      setPickingSheet(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await compressImageToDataUrl(file, 160);
      setLogoDataUrl(dataUrl);
    } catch (err: any) {
      setError(err?.message || 'Could not process the selected logo image.');
    }
  };

  const handleSignatureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await compressImageToDataUrl(file, 260);
      setDoctorSignatureDataUrl(dataUrl);
    } catch (err: any) {
      setError(err?.message || 'Could not process the selected signature image.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || submittingRef.current) return;
    setError(null);

    if (
      !clinicName.trim() ||
      !ownerName.trim() ||
      !whatsappNumber.trim() ||
      !address.trim() ||
      !mapsLink.trim()
    ) {
      setError(
        'Please complete the required fields: Clinic Name, Clinic Address, Google Maps Link, WhatsApp Number, and Doctor Name.'
      );
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      await onComplete({
        clinicName: clinicName.trim(),
        address: address.trim(),
        clinicPhone: clinicPhone.trim() || whatsappNumber.trim(),
        clinicEmail: clinicEmail.trim() || user.email,
        mapsLink: mapsLink.trim(),
        openingTime,
        closingTime,
        workingDays: workingDays.trim() || 'Mon - Sat',
        ownerName: ownerName.trim(),
        qualifications: qualifications.trim(),
        mrn: mrn.trim(),
        registrationAuthority: registrationAuthority.trim(),
        doctorSignatureDataUrl,
        whatsappNumber: whatsappNumber.trim(),
        currencySymbol,
        logoDataUrl,
        requestId: requestIdRef.current,
      });
    } catch (err: any) {
      setError(err?.message || 'Clinic setup could not be completed. Please retry.');
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#F7F5F0] text-[#172B3A] py-6 sm:py-8 px-4 sm:px-6 lg:px-8 safe-pt footer-badge-safe">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-center justify-between gap-4 pb-5">
          <div className="flex items-center gap-3">
            <ClinicLogo size="sm" />
            <div>
              <p className="text-sm font-bold text-[#172B3A]">DentFlow PMS</p>
              <p className="text-xs text-[#68747C]">Signed in as {user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-3 py-2 text-xs font-medium text-[#68747C] hover:bg-[#EFECE4] transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            Switch account
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Setup Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-8 rounded-2xl border border-[#E5DFD3] bg-[#FFFEFB] p-5 sm:p-8 space-y-7"
          >
            <div>
              <h1 className="text-2xl font-bold text-[#172B3A]">Configure your dental clinic</h1>
              <p className="mt-1.5 text-sm text-[#68747C]">
                Complete your clinic and doctor profile once. Create a new Google Spreadsheet or
                link an existing one using Google Picker—everything stays in your own Drive.
              </p>
            </div>

            {linkedSpreadsheet && (
              <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#C6A46A]/30 bg-[#E8D6B3]/40 p-4 text-xs text-[#8F6F36]">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#9B7B42] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">
                      Linked Spreadsheet: {linkedSpreadsheet.name || linkedSpreadsheet.id}
                    </p>
                    <p className="mt-0.5 text-[#8F6F36]/90">
                      Completing setup will save your clinic profile to this spreadsheet without
                      overwriting any existing patient or clinical rows.
                    </p>
                  </div>
                </div>
                {onClearLinkedSpreadsheet && (
                  <button
                    type="button"
                    onClick={onClearLinkedSpreadsheet}
                    className="rounded-lg border border-[#C6A46A]/30 bg-[#FFFEFB] px-2.5 py-1 text-xs font-medium text-[#8F6F36] hover:bg-[#E8D6B3]/65"
                  >
                    Create new instead
                  </button>
                )}
              </div>
            )}

            {error && (
              <div
                className="flex items-start gap-2.5 rounded-lg border border-[#B94D4D]/30 bg-[#B94D4D]/12 p-3.5 text-xs text-[#9B3A3A]"
                role="alert"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#B94D4D]" />
                <span>{error}</span>
              </div>
            )}

            {/* Section A: Clinic Information */}
            <div className="space-y-4">
              <div className="border-b border-[#EFECE4] pb-2">
                <h2 className="text-sm font-bold text-[#172B3A]">1. Clinic Information</h2>
                <p className="text-xs text-[#68747C]">
                  Used dynamically on prescriptions, invoices, WhatsApp messages, and dashboard.
                </p>
              </div>

              {/* Clinic Logo */}
              <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#E5DFD3] bg-[#EFECE4] p-4">
                <ClinicLogo logoDataUrl={logoDataUrl} clinicName={clinicName} size="lg" />
                <div className="flex-1 min-w-[200px]">
                  <p className="text-sm font-semibold text-[#172B3A]">Clinic Logo (Optional)</p>
                  <p className="text-xs text-[#68747C] mt-0.5">
                    PNG or JPG. Appears on your A4 Prescriptions, Invoices, and Sidebar.
                  </p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-1.5 text-xs font-medium text-[#3C4D58] hover:bg-[#EFECE4] transition-colors">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{logoDataUrl ? 'Change logo' : 'Upload logo'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleLogoUpload}
                        className="sr-only"
                      />
                    </label>
                    {logoDataUrl && (
                      <button
                        type="button"
                        onClick={() => setLogoDataUrl('')}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#68747C] hover:text-[#B94D4D]"
                      >
                        <X className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1.5">
                    Clinic Name <span className="text-[#B94D4D]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={clinicName}
                    onChange={(e) => setClinicName(e.target.value)}
                    placeholder="e.g., Bright Smile Dental Studio"
                    className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-2.5 text-sm text-[#172B3A]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1.5">
                    Clinic Address <span className="text-[#B94D4D]">*</span>
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Building, street, landmark, city, postal code"
                    className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-2.5 text-sm text-[#172B3A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1.5">
                    Clinic Phone Number
                  </label>
                  <input
                    type="tel"
                    value={clinicPhone}
                    onChange={(e) => setClinicPhone(e.target.value)}
                    placeholder="e.g., +91 98765 43210"
                    className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-2.5 text-sm text-[#172B3A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1.5">
                    WhatsApp Contact Number <span className="text-[#B94D4D]">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="e.g., +91 98765 43210"
                    className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-2.5 text-sm text-[#172B3A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1.5">
                    Clinic Email
                  </label>
                  <input
                    type="email"
                    value={clinicEmail}
                    onChange={(e) => setClinicEmail(e.target.value)}
                    placeholder="clinic@example.com"
                    className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-2.5 text-sm text-[#172B3A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1.5">
                    Currency Symbol
                  </label>
                  <select
                    value={currencySymbol}
                    onChange={(e) => setCurrencySymbol(e.target.value)}
                    className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-2.5 text-sm text-[#172B3A]"
                  >
                    <option value="₹">INR (₹)</option>
                    <option value="$">USD ($)</option>
                    <option value="€">EUR (€)</option>
                    <option value="£">GBP (£)</option>
                    <option value="AED ">AED</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1.5">
                    Google Maps Location Link <span className="text-[#B94D4D]">*</span>
                  </label>
                  <input
                    type="url"
                    required
                    value={mapsLink}
                    onChange={(e) => setMapsLink(e.target.value)}
                    placeholder="https://maps.google.com/..."
                    className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-2.5 text-sm text-[#172B3A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1.5">
                    Opening Time
                  </label>
                  <input
                    type="time"
                    value={openingTime}
                    onChange={(e) => setOpeningTime(e.target.value)}
                    className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-2.5 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1.5">
                    Closing Time
                  </label>
                  <input
                    type="time"
                    value={closingTime}
                    onChange={(e) => setClosingTime(e.target.value)}
                    className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-2.5 text-sm font-mono"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1.5">
                    Working Days
                  </label>
                  <input
                    type="text"
                    value={workingDays}
                    onChange={(e) => setWorkingDays(e.target.value)}
                    placeholder="e.g., Mon - Sat (10 AM - 8 PM)"
                    className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-2.5 text-sm text-[#172B3A]"
                  />
                </div>
              </div>
            </div>

            {/* Section B: Doctor Information */}
            <div className="space-y-4">
              <div className="border-b border-[#EFECE4] pb-2">
                <h2 className="text-sm font-bold text-[#172B3A]">2. Doctor Information</h2>
                <p className="text-xs text-[#68747C]">
                  Displayed on your generated dental prescriptions and invoices. Optional fields can
                  be added later in Clinic Settings.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1.5">
                    Doctor / Dentist Name <span className="text-[#B94D4D]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="e.g., Dr. Ananya Sharma"
                    className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-2.5 text-sm text-[#172B3A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1.5">
                    Qualifications
                  </label>
                  <input
                    type="text"
                    value={qualifications}
                    onChange={(e) => setQualifications(e.target.value)}
                    placeholder="e.g., BDS, MDS (Endodontics)"
                    className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-2.5 text-sm text-[#172B3A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1.5">
                    Medical / Dental Registration Number (MRN)
                  </label>
                  <input
                    type="text"
                    value={mrn}
                    onChange={(e) => setMrn(e.target.value)}
                    placeholder="e.g., A-12345"
                    className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-2.5 text-sm text-[#172B3A] font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1.5">
                    State Dental Council / Registration Authority
                  </label>
                  <input
                    type="text"
                    value={registrationAuthority}
                    onChange={(e) => setRegistrationAuthority(e.target.value)}
                    placeholder="e.g., Maharashtra State Dental Council"
                    className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-2.5 text-sm text-[#172B3A]"
                  />
                </div>

                <div className="sm:col-span-2 flex flex-wrap items-center gap-4 rounded-xl border border-[#E5DFD3] bg-[#EFECE4] p-4">
                  {doctorSignatureDataUrl ? (
                    <img
                      src={doctorSignatureDataUrl}
                      alt="Doctor signature preview"
                      className="h-14 max-w-[180px] object-contain rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] p-1.5"
                    />
                  ) : (
                    <div className="h-14 w-36 rounded-lg border border-dashed border-[#DDD5C7] bg-[#FFFEFB] flex items-center justify-center text-xs text-[#68747C]">
                      <PenTool className="h-4 w-4 mr-1.5" />
                      No signature
                    </div>
                  )}
                  <div className="flex-1 min-w-[200px]">
                    <p className="text-xs font-semibold text-[#172B3A]">
                      Doctor’s Signature Upload (Optional)
                    </p>
                    <p className="text-[11px] text-[#68747C] mt-0.5">
                      PNG or JPG with clean white/transparent background for prescriptions.
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-1.5 text-xs font-medium text-[#3C4D58] hover:bg-[#EFECE4]">
                        <Upload className="h-3.5 w-3.5" />
                        <span>{doctorSignatureDataUrl ? 'Replace signature' : 'Upload signature'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleSignatureUpload}
                          className="sr-only"
                        />
                      </label>
                      {doctorSignatureDataUrl && (
                        <button
                          type="button"
                          onClick={() => setDoctorSignatureDataUrl('')}
                          className="text-xs font-medium text-[#68747C] hover:text-[#B94D4D] px-2 py-1"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
              <button
                type="submit"
                disabled={submitting || pickingSheet}
                className="w-full sm:w-auto min-h-[46px] rounded-[15px] bg-[#142B3C] shadow-[0_6px_18px_rgba(20,43,60,0.18)] border border-[#E8D6B3]/25 px-6 py-3 text-sm font-semibold text-[#FFFEFB] hover:bg-[#203D50] transition-colors disabled:opacity-60"
              >
                {submitting
                  ? linkedSpreadsheet
                    ? 'Connecting & saving clinic profile...'
                    : 'Creating your Google Drive folders & Spreadsheet...'
                  : linkedSpreadsheet
                    ? 'Save Profile to Selected Spreadsheet'
                    : 'Create Clinic Workspace in Google Drive'}
              </button>
            </div>
          </form>

          {/* Right sidebar: Existing Spreadsheet Picker, Authorization Status & Drive Structure */}
          <aside className="lg:col-span-4 space-y-5">
            <div className="rounded-2xl border border-[#E5DFD3] bg-[#FFFEFB] p-5 space-y-3">
              <div className="flex items-center gap-2 text-[#172B3A]">
                <FolderSearch className="h-5 w-5 text-[#9B7B42] shrink-0" />
                <h2 className="text-sm font-bold">Already have a spreadsheet?</h2>
              </div>
              <p className="text-xs text-[#68747C] leading-relaxed">
                Select an existing Google Spreadsheet using Google Picker. DentFlow PMS only
                receives access to the single file you choose.
              </p>
              <button
                type="button"
                onClick={handlePickExistingSheet}
                disabled={submitting || pickingSheet}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#C6A46A]/30 bg-[#E8D6B3]/40 px-4 py-2.5 text-xs font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/65 transition-colors disabled:opacity-60"
              >
                {pickingSheet ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Opening Google Picker...
                  </>
                ) : (
                  <>
                    <FolderSearch className="h-3.5 w-3.5" />
                    Select Existing Google Spreadsheet
                  </>
                )}
              </button>
            </div>

            <div className="rounded-2xl border border-[#247A63]/30 bg-[#247A63]/12 p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-[#1D6350]">
                <ShieldCheck className="h-5 w-5 text-[#247A63] shrink-0" />
                <h2 className="text-sm font-bold">Google Drive Connected</h2>
              </div>
              <p className="text-xs text-[#1D6350]/85 leading-relaxed">
                Authorized for <span className="font-semibold">{user.email}</span>. DentFlow only
                accesses your clinic folders and the spreadsheet you create or select—never
                unrelated personal files.
              </p>
              <div className="space-y-1 pt-1 text-xs text-[#1D6350]">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#247A63] shrink-0" />
                  <span>App-created clinic files &amp; folders only</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#247A63] shrink-0" />
                  <span>Private access to your chosen spreadsheet</span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E5DFD3] bg-[#FFFEFB] p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <FolderTree className="h-5 w-5 text-[#9B7B42]" />
                <h2 className="text-sm font-bold text-[#172B3A]">Automatic Drive Provisioning</h2>
              </div>
              <div className="rounded-lg border border-[#E5DFD3] bg-[#EFECE4] p-3.5 font-mono text-xs text-[#3C4D58] space-y-1">
                <div>Dental PMS/</div>
                <div className="pl-3 font-semibold text-[#8F6F36]">
                  {clinicName.trim() || 'Your Clinic Name'}/
                </div>
                <div className="pl-6">Patient Documents/</div>
                <div className="pl-6">Dental Images/</div>
                <div className="pl-6">Invoices/</div>
                <div className="pl-6">Backups/</div>
                <div className="pl-6 text-[#2A7D75]">
                  {clinicName.trim() || 'Your Clinic Name'} - Dental PMS.gsheet
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#253A4A]">12 Clinical Sheet Tabs</p>
                <div className="grid grid-cols-2 gap-1.5 text-xs text-[#68747C]">
                  {[
                    'Patients',
                    'Appointments',
                    'TreatmentCatalog',
                    'Prescriptions',
                    'FollowUps',
                    'DentalChart',
                    'Treatments',
                    'Billing',
                    'Payments',
                    'Expenses',
                    'Settings',
                    'AuditLog',
                  ].map((tab) => (
                    <div key={tab} className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#9B7B42] shrink-0" />
                      <span className="truncate">{tab}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
