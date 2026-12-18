import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FolderTree,
  LogOut,
  PenTool,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { ClinicLogo } from './ClinicLogo';
import { compressImageToDataUrl, generateRequestId } from '../lib/utils';
import type { ClinicSetupInput } from '../lib/apiClient';
import type { UserProfile } from '../types/pms';

interface ClinicSetupWizardProps {
  user: UserProfile;
  onComplete: (input: ClinicSetupInput) => Promise<void>;
  onLogout: () => void;
}

export function ClinicSetupWizard({ user, onComplete, onLogout }: ClinicSetupWizardProps) {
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
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef<string>(generateRequestId());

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
      requestIdRef.current = generateRequestId();
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F8FA] py-6 sm:py-8 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-center justify-between gap-4 pb-5">
          <div className="flex items-center gap-3">
            <ClinicLogo size="sm" />
            <div>
              <p className="text-sm font-bold text-slate-900">DentFlow PMS</p>
              <p className="text-xs text-slate-500">Signed in as {user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            Switch account
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Setup Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 space-y-7"
          >
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Configure your dental clinic</h1>
              <p className="mt-1.5 text-sm text-slate-600">
                Complete your clinic and doctor profile once. Everything is saved in your own Google
                Spreadsheet and can be updated anytime in Clinic Settings.
              </p>
            </div>

            {error && (
              <div
                className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800"
                role="alert"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            {/* Section A: Clinic Information */}
            <div className="space-y-4">
              <div className="border-b border-slate-100 pb-2">
                <h2 className="text-sm font-bold text-slate-900">1. Clinic Information</h2>
                <p className="text-xs text-slate-500">
                  Used dynamically on prescriptions, invoices, WhatsApp messages, and dashboard.
                </p>
              </div>

              {/* Clinic Logo */}
              <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <ClinicLogo logoDataUrl={logoDataUrl} clinicName={clinicName} size="lg" />
                <div className="flex-1 min-w-[200px]">
                  <p className="text-sm font-semibold text-slate-900">Clinic Logo (Optional)</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    PNG or JPG. Appears on your A4 Prescriptions, Invoices, and Sidebar.
                  </p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors">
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
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-rose-600"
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Clinic Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={clinicName}
                    onChange={(e) => setClinicName(e.target.value)}
                    placeholder="e.g., Bright Smile Dental Studio"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Clinic Address <span className="text-rose-600">*</span>
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Building, street, landmark, city, postal code"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Clinic Phone Number
                  </label>
                  <input
                    type="tel"
                    value={clinicPhone}
                    onChange={(e) => setClinicPhone(e.target.value)}
                    placeholder="e.g., +91 98765 43210"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    WhatsApp Contact Number <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="e.g., +91 98765 43210"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Clinic Email
                  </label>
                  <input
                    type="email"
                    value={clinicEmail}
                    onChange={(e) => setClinicEmail(e.target.value)}
                    placeholder="clinic@example.com"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Currency Symbol
                  </label>
                  <select
                    value={currencySymbol}
                    onChange={(e) => setCurrencySymbol(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                  >
                    <option value="₹">INR (₹)</option>
                    <option value="$">USD ($)</option>
                    <option value="€">EUR (€)</option>
                    <option value="£">GBP (£)</option>
                    <option value="AED ">AED</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Google Maps Location Link <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="url"
                    required
                    value={mapsLink}
                    onChange={(e) => setMapsLink(e.target.value)}
                    placeholder="https://maps.google.com/..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Opening Time
                  </label>
                  <input
                    type="time"
                    value={openingTime}
                    onChange={(e) => setOpeningTime(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Closing Time
                  </label>
                  <input
                    type="time"
                    value={closingTime}
                    onChange={(e) => setClosingTime(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Working Days
                  </label>
                  <input
                    type="text"
                    value={workingDays}
                    onChange={(e) => setWorkingDays(e.target.value)}
                    placeholder="e.g., Mon - Sat (10 AM - 8 PM)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                  />
                </div>
              </div>
            </div>

            {/* Section B: Doctor Information */}
            <div className="space-y-4">
              <div className="border-b border-slate-100 pb-2">
                <h2 className="text-sm font-bold text-slate-900">2. Doctor Information</h2>
                <p className="text-xs text-slate-500">
                  Displayed on your generated dental prescriptions and invoices. Optional fields can
                  be added later in Clinic Settings.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Doctor / Dentist Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="e.g., Dr. Ananya Sharma"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Qualifications
                  </label>
                  <input
                    type="text"
                    value={qualifications}
                    onChange={(e) => setQualifications(e.target.value)}
                    placeholder="e.g., BDS, MDS (Endodontics)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Medical / Dental Registration Number (MRN)
                  </label>
                  <input
                    type="text"
                    value={mrn}
                    onChange={(e) => setMrn(e.target.value)}
                    placeholder="e.g., A-12345"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    State Dental Council / Registration Authority
                  </label>
                  <input
                    type="text"
                    value={registrationAuthority}
                    onChange={(e) => setRegistrationAuthority(e.target.value)}
                    placeholder="e.g., Maharashtra State Dental Council"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                  />
                </div>

                <div className="sm:col-span-2 flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  {doctorSignatureDataUrl ? (
                    <img
                      src={doctorSignatureDataUrl}
                      alt="Doctor signature preview"
                      className="h-14 max-w-[180px] object-contain rounded-lg border border-slate-200 bg-white p-1.5"
                    />
                  ) : (
                    <div className="h-14 w-36 rounded-lg border border-dashed border-slate-300 bg-white flex items-center justify-center text-xs text-slate-400">
                      <PenTool className="h-4 w-4 mr-1.5" />
                      No signature
                    </div>
                  )}
                  <div className="flex-1 min-w-[200px]">
                    <p className="text-xs font-semibold text-slate-900">
                      Doctor’s Signature Upload (Optional)
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      PNG or JPG with clean white/transparent background for prescriptions.
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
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
                          className="text-xs font-medium text-slate-500 hover:text-rose-600 px-2 py-1"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto min-h-[46px] rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-700 transition-colors disabled:opacity-60"
              >
                {submitting
                  ? 'Creating your Google Drive folders & Spreadsheet...'
                  : 'Create Clinic Workspace in Google Drive'}
              </button>
            </div>
          </form>

          {/* Right sidebar: Authorization Status & Drive Structure */}
          <aside className="lg:col-span-4 space-y-5">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-emerald-900">
                <ShieldCheck className="h-5 w-5 text-emerald-700 shrink-0" />
                <h2 className="text-sm font-bold">Google Drive & Sheets Connected</h2>
              </div>
              <p className="text-xs text-emerald-900/80 leading-relaxed">
                Authorized for <span className="font-semibold">{user.email}</span>. DentFlow PMS
                only creates and manages files inside your own clinic folders.
              </p>
              <div className="space-y-1 pt-1 text-xs text-emerald-900">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                  <span>Google Drive file creation granted</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                  <span>Google Sheets read/write granted</span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <FolderTree className="h-5 w-5 text-teal-600" />
                <h2 className="text-sm font-bold text-slate-900">Automatic Drive Provisioning</h2>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs text-slate-700 space-y-1">
                <div>Dental PMS/</div>
                <div className="pl-3 font-semibold text-teal-800">
                  {clinicName.trim() || 'Your Clinic Name'}/
                </div>
                <div className="pl-6">Patient Documents/</div>
                <div className="pl-6">Dental Images/</div>
                <div className="pl-6">Invoices/</div>
                <div className="pl-6">Backups/</div>
                <div className="pl-6 text-sky-700">
                  {clinicName.trim() || 'Your Clinic Name'} - Dental PMS.gsheet
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-800">12 Clinical Sheet Tabs</p>
                <div className="grid grid-cols-2 gap-1.5 text-xs text-slate-600">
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
                      <CheckCircle2 className="h-3.5 w-3.5 text-teal-600 shrink-0" />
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
