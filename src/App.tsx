import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react';
import { AppAccessChoiceModal } from './components/AppAccessChoiceModal';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { LoginScreen } from './components/LoginScreen';
import { ApiError, pmsApi, type ClinicSetupInput } from './lib/apiClient';
import {
  clearAccessToken,
  formatFirebaseAuthError,
  googleSignIn,
  initAuth,
  logoutGoogle,
} from './lib/googleAuth';

const AppointmentBookingModal = lazy(() =>
  import('./components/AppointmentBookingModal').then((m) => ({
    default: m.AppointmentBookingModal,
  }))
);
const AiAssistantView = lazy(() =>
  import('./components/AiAssistantView').then((m) => ({ default: m.AiAssistantView }))
);
const AppointmentsView = lazy(() =>
  import('./components/AppointmentsView').then((m) => ({ default: m.AppointmentsView }))
);
const BillingView = lazy(() =>
  import('./components/BillingView').then((m) => ({ default: m.BillingView }))
);
const ClinicSetupWizard = lazy(() =>
  import('./components/ClinicSetupWizard').then((m) => ({ default: m.ClinicSetupWizard }))
);
const DashboardView = lazy(() =>
  import('./components/DashboardView').then((m) => ({ default: m.DashboardView }))
);
const DentalChartView = lazy(() =>
  import('./components/DentalChartView').then((m) => ({ default: m.DentalChartView }))
);
const ExpensesView = lazy(() =>
  import('./components/ExpensesView').then((m) => ({ default: m.ExpensesView }))
);
const FollowUpsView = lazy(() =>
  import('./components/FollowUpsView').then((m) => ({ default: m.FollowUpsView }))
);
const PatientsView = lazy(() =>
  import('./components/PatientsView').then((m) => ({ default: m.PatientsView }))
);
const PrescriptionsView = lazy(() =>
  import('./components/PrescriptionsView').then((m) => ({ default: m.PrescriptionsView }))
);
const ReportsView = lazy(() =>
  import('./components/ReportsView').then((m) => ({ default: m.ReportsView }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const TreatmentsView = lazy(() =>
  import('./components/TreatmentsView').then((m) => ({ default: m.TreatmentsView }))
);
import type {
  AppointmentRecord,
  BillingRecord,
  ClinicDataset,
  ClinicSettings,
  DentalChartRecord,
  ExpenseRecord,
  FollowUpRecord,
  NavSection,
  PatientRecord,
  PaymentRecord,
  PrescriptionDraftContext,
  PrescriptionRecord,
  TreatmentCatalogItem,
  TreatmentRecord,
  UserProfile,
} from './types/pms';

type AppStage = 'initializing' | 'login' | 'discovering' | 'setup' | 'ready';
type RoutePath = '/' | '/login' | '/app' | '/privacy-policy' | '/terms';

function normalizeRoutePath(pathname: string): RoutePath {
  const cleaned = pathname.replace(/\/+$/, '') || '/';
  if (cleaned === '/login') return '/login';
  if (cleaned === '/app' || cleaned.startsWith('/app/')) return '/app';
  if (cleaned === '/privacy-policy' || cleaned === '/privacy-policy.html') {
    return '/privacy-policy';
  }
  if (cleaned === '/terms' || cleaned === '/terms.html') return '/terms';
  return '/';
}

export default function App() {
  const [routePath, setRoutePath] = useState<RoutePath>(() =>
    typeof window !== 'undefined' ? normalizeRoutePath(window.location.pathname) : '/'
  );
  const [stage, setStage] = useState<AppStage>('initializing');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [signedInEmailHint, setSignedInEmailHint] = useState<string | null>(null);
  const [dataset, setDataset] = useState<ClinicDataset | null>(null);
  const authUnsubRef = useRef<(() => void) | null>(null);
  const authInitializedRef = useRef(false);

  const navigate = useCallback((path: string, options?: { replace?: boolean }) => {
    if (typeof window === 'undefined') return;
    if (path === '/privacy-policy' || path === '/terms') {
      window.location.assign(path);
      return;
    }
    const next = normalizeRoutePath(path);
    if (window.location.pathname !== next) {
      if (options?.replace) {
        window.history.replaceState(null, '', next);
      } else {
        window.history.pushState(null, '', next);
      }
      window.scrollTo(0, 0);
    }
    setRoutePath(next);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      setRoutePath(normalizeRoutePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Fallback redirect if SPA shell ever serves legal routes directly
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (routePath === '/privacy-policy') {
      window.location.replace('/privacy-policy.html');
    } else if (routePath === '/terms') {
      window.location.replace('/terms.html');
    }
  }, [routePath]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (routePath === '/') {
      document.title = 'DentFlow PMS — Dental Practice Management Software';
    } else if (routePath === '/login') {
      document.title = 'Sign In — DentFlow PMS';
    } else if (routePath === '/app') {
      document.title = 'DentFlow PMS';
    }
  }, [routePath]);

  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [needsDriveRetry, setNeedsDriveRetry] = useState(false);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Unified Appointment Booking Modal state across all entry points
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookForPatientId, setBookForPatientId] = useState<string | null>(null);
  const [recentlyBookedAppt, setRecentlyBookedAppt] = useState<AppointmentRecord | null>(null);

  // Cross-section navigation context
  const [chartPatientId, setChartPatientId] = useState<string | null>(null);
  const [rxContext, setRxContext] = useState<PrescriptionDraftContext | null>(null);
  const [invoiceContext, setInvoiceContext] = useState<{
    patientId?: string;
    appointmentId?: string;
    treatmentId?: string;
  } | null>(null);

  // Toast feedback (shown ONLY after confirmed Google Sheets responses)
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const notify = useCallback((kind: 'success' | 'error', text: string) => {
    setToast({ kind, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5500);
    return () => clearTimeout(t);
  }, [toast]);

  const openBookingModal = useCallback((patientId?: string) => {
    setBookForPatientId(patientId || null);
    setBookingModalOpen(true);
  }, []);

  const openPrescriptionFor = useCallback((patientId: string, appointmentId?: string) => {
    setRxContext({ patientId, appointmentId });
    setActiveSection('prescriptions');
  }, []);

  const openInvoiceFor = useCallback(
    (patientId: string, appointmentId?: string, treatmentId?: string) => {
      setInvoiceContext({ patientId, appointmentId, treatmentId });
      setActiveSection('billing');
    },
    []
  );

  const handleApiError = useCallback(
    (err: unknown, fallback: string) => {
      if (err instanceof ApiError && err.status === 401) {
        clearAccessToken();
        setAuthError(
          'Your Google session expired. Please sign in again to continue saving to Google Sheets.'
        );
        setNeedsDriveRetry(false);
        setStage('login');
        navigate('/login', { replace: true });
        return;
      }
      const msg = err instanceof Error ? err.message : fallback;
      notify('error', msg);
    },
    [notify, navigate]
  );

  const loadClinicAfterAuth = useCallback(
    async (profile: UserProfile) => {
      setStage('discovering');
      setAuthError(null);
      setNeedsDriveRetry(false);

      try {
        const verified = await pmsApi.verifyAuth();
        if (!verified.hasDriveAccess || !verified.hasSheetsAccess) {
          clearAccessToken();
          setNeedsDriveRetry(true);
          setAuthError(
            'Google Drive and Google Sheets permissions were not both granted. Please retry and check both boxes on Google’s consent screen so your clinic can store its spreadsheet and folders.'
          );
          setStage('login');
          navigate('/login', { replace: true });
          return;
        }

        const hydratedUser: UserProfile = {
          uid: profile.uid,
          email: verified.email || profile.email,
          displayName: verified.name || profile.displayName,
          photoURL: verified.picture || profile.photoURL,
        };
        setUser(hydratedUser);

        const discovered = await pmsApi.discoverClinic();
        if (discovered.needsSetup || !discovered.spreadsheetId) {
          setStage('setup');
          navigate('/app', { replace: true });
          return;
        }

        const { dataset: loaded } = await pmsApi.loadDataset(discovered.spreadsheetId);
        setDataset(loaded);
        setStage('ready');
        navigate('/app', { replace: true });
      } catch (err: any) {
        if (err instanceof ApiError && err.code === 'MISSING_SCOPES') {
          clearAccessToken();
          setNeedsDriveRetry(true);
          setAuthError(err.message);
          setStage('login');
          navigate('/login', { replace: true });
          return;
        }
        setAuthError(
          err?.message || 'Unable to connect to your Google Drive. Please try signing in again.'
        );
        setStage('login');
        navigate('/login', { replace: true });
      }
    },
    [navigate]
  );

  useEffect(() => {
    if (routePath !== '/login' && routePath !== '/app') return;
    if (authInitializedRef.current) return;
    authInitializedRef.current = true;

    authUnsubRef.current = initAuth(
      (fbUser) => {
        const profile: UserProfile = {
          uid: fbUser.uid,
          email: fbUser.email || '',
          displayName: fbUser.displayName || '',
          photoURL: fbUser.photoURL || '',
        };
        setUser(profile);
        loadClinicAfterAuth(profile);
      },
      (fbUser) => {
        setSignedInEmailHint(fbUser?.email || null);
        setStage('login');
        if (normalizeRoutePath(window.location.pathname) === '/app') {
          navigate('/login', { replace: true });
        }
      }
    );
  }, [routePath, loadClinicAfterAuth, navigate]);

  useEffect(() => {
    return () => {
      if (authUnsubRef.current) {
        authUnsubRef.current();
        authUnsubRef.current = null;
      }
    };
  }, []);

  // Ensure /app always redirects to /login when auth is confirmed missing
  useEffect(() => {
    if (routePath === '/app' && stage === 'login') {
      navigate('/login', { replace: true });
    }
  }, [routePath, stage, navigate]);

  const handleGoogleSignIn = async (forceConsent = false) => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const { user: fbUser } = await googleSignIn(forceConsent);
      const profile: UserProfile = {
        uid: fbUser.uid,
        email: fbUser.email || '',
        displayName: fbUser.displayName || '',
        photoURL: fbUser.photoURL || '',
      };
      setUser(profile);
      await loadClinicAfterAuth(profile);
    } catch (err: any) {
      if (err?.code === 'MISSING_SCOPES') {
        setNeedsDriveRetry(true);
      }
      setAuthError(formatFirebaseAuthError(err));
      setStage('login');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = async () => {
    await logoutGoogle();
    setDataset(null);
    setUser(null);
    setSignedInEmailHint(null);
    setAuthError(null);
    setNeedsDriveRetry(false);
    setActiveSection('dashboard');
    setStage('login');
    navigate('/login', { replace: true });
  };

  const handleSetupComplete = async (input: ClinicSetupInput) => {
    const { dataset: created } = await pmsApi.setupClinic(input);
    setDataset(created);
    setStage('ready');
    notify(
      'success',
      `Clinic "${created.settings.clinicName}" initialized with your Google Drive folders and 12-tab Spreadsheet.`
    );
  };

  const refreshDataset = useCallback(async () => {
    if (!dataset?.settings.spreadsheetId) return;
    setIsRefreshing(true);
    try {
      const { dataset: fresh } = await pmsApi.loadDataset(dataset.settings.spreadsheetId);
      setDataset(fresh);
    } catch (err) {
      handleApiError(err, 'Could not refresh data from Google Sheets.');
    } finally {
      setIsRefreshing(false);
    }
  }, [dataset?.settings.spreadsheetId, handleApiError]);

  // --- Confirmed Google Sheets Persistence Handlers ---

  const handleCreatePatient = async (patient: PatientRecord, requestId: string) => {
    if (!dataset) return;
    try {
      await pmsApi.appendRecords({
        spreadsheetId: dataset.settings.spreadsheetId,
        requestId,
        operations: [{ tab: 'Patients', record: patient as unknown as Record<string, unknown> }],
        audit: {
          action: 'PATIENT_CREATED',
          entityType: 'Patients',
          entityId: patient.id,
          summary: `Added patient ${patient.name} (${patient.id})`,
        },
      });
      await refreshDataset();
      notify('success', `Patient ${patient.name} saved to Google Sheets.`);
    } catch (err) {
      handleApiError(err, 'Failed to save patient to Google Sheets.');
      throw err;
    }
  };

  const handleUpdatePatient = async (
    updated: PatientRecord,
    previous: PatientRecord,
    summary: string
  ) => {
    if (!dataset) return;
    try {
      await pmsApi.updateRecord({
        spreadsheetId: dataset.settings.spreadsheetId,
        tab: 'Patients',
        recordId: updated.id,
        updatedRecord: updated as unknown as Record<string, unknown>,
        previousSnapshot: previous as unknown as Record<string, unknown>,
        auditSummary: summary,
      });
      await refreshDataset();
      notify('success', 'Patient profile updated and recorded in AuditLog.');
    } catch (err) {
      handleApiError(err, 'Could not update patient record.');
      throw err;
    }
  };

  const handleCreateAppointment = async (params: {
    appointment: AppointmentRecord;
    newPatient?: PatientRecord;
    requestId: string;
  }) => {
    if (!dataset) return;
    const operations: Array<{ tab: 'Patients' | 'Appointments'; record: Record<string, unknown> }> =
      [];
    if (params.newPatient) {
      operations.push({
        tab: 'Patients',
        record: params.newPatient as unknown as Record<string, unknown>,
      });
    }
    operations.push({
      tab: 'Appointments',
      record: params.appointment as unknown as Record<string, unknown>,
    });

    try {
      await pmsApi.appendRecords({
        spreadsheetId: dataset.settings.spreadsheetId,
        requestId: params.requestId,
        operations,
        audit: {
          action: 'APPOINTMENT_BOOKED',
          entityType: 'Appointments',
          entityId: params.appointment.id,
          summary: `Booked appointment ${params.appointment.id} for ${params.appointment.patientName}`,
        },
      });
      await refreshDataset();
      setRecentlyBookedAppt(params.appointment);
      setActiveSection('appointments');
      notify('success', `Appointment ${params.appointment.id} saved to Google Sheets.`);
    } catch (err) {
      handleApiError(err, 'Failed to save appointment to Google Sheets.');
      throw err;
    }
  };

  const handleUpdateAppointment = async (
    updated: AppointmentRecord,
    previous: AppointmentRecord,
    summary: string
  ) => {
    if (!dataset) return;
    try {
      await pmsApi.updateRecord({
        spreadsheetId: dataset.settings.spreadsheetId,
        tab: 'Appointments',
        recordId: updated.id,
        updatedRecord: updated as unknown as Record<string, unknown>,
        previousSnapshot: previous as unknown as Record<string, unknown>,
        auditSummary: summary,
      });
      await refreshDataset();
      notify('success', `Appointment ${updated.id} updated (${updated.status}).`);
    } catch (err) {
      handleApiError(err, 'Could not update appointment status.');
      throw err;
    }
  };

  const handleAddChartEntry = async (entry: DentalChartRecord, requestId: string) => {
    if (!dataset) return;
    try {
      await pmsApi.appendRecords({
        spreadsheetId: dataset.settings.spreadsheetId,
        requestId,
        operations: [{ tab: 'DentalChart', record: entry as unknown as Record<string, unknown> }],
        audit: {
          action: 'DENTAL_CHART_ENTRY',
          entityType: 'DentalChart',
          entityId: entry.id,
          summary: `Charted FDI #${entry.toothNumber} (${entry.condition}) for patient ${entry.patientId}`,
        },
      });
      await refreshDataset();
      notify(
        'success',
        `Tooth #${entry.toothNumber} (${entry.condition}) appended to patient dental chart.`
      );
    } catch (err) {
      handleApiError(err, 'Failed to save dental chart entry.');
      throw err;
    }
  };

  const handleCreateFollowUp = async (record: FollowUpRecord, requestId: string) => {
    if (!dataset) return;
    try {
      await pmsApi.appendRecords({
        spreadsheetId: dataset.settings.spreadsheetId,
        requestId,
        operations: [{ tab: 'FollowUps', record: record as unknown as Record<string, unknown> }],
        audit: {
          action: 'FOLLOWUP_CREATED',
          entityType: 'FollowUps',
          entityId: record.id,
          summary: `Scheduled follow-up ${record.id} for ${record.patientName || record.patientId}`,
        },
      });
      await refreshDataset();
      notify('success', `Follow-up ${record.id} saved to Google Sheets.`);
    } catch (err) {
      handleApiError(err, 'Could not save follow-up.');
      throw err;
    }
  };

  const handleUpdateFollowUp = async (
    updated: FollowUpRecord,
    previous: FollowUpRecord,
    summary: string
  ) => {
    if (!dataset) return;
    try {
      await pmsApi.updateRecord({
        spreadsheetId: dataset.settings.spreadsheetId,
        tab: 'FollowUps',
        recordId: updated.id,
        updatedRecord: updated as unknown as Record<string, unknown>,
        previousSnapshot: previous as unknown as Record<string, unknown>,
        auditSummary: summary,
      });
      await refreshDataset();
      notify('success', `Follow-up ${updated.id} status updated to ${updated.status}.`);
    } catch (err) {
      handleApiError(err, 'Could not update follow-up status.');
      throw err;
    }
  };

  const handleCreateTreatment = async (params: {
    treatment: TreatmentRecord;
    billing?: BillingRecord;
    followUp?: FollowUpRecord;
    requestId: string;
  }) => {
    if (!dataset) return;
    const operations: Array<{
      tab: 'Treatments' | 'Billing' | 'FollowUps';
      record: Record<string, unknown>;
    }> = [{ tab: 'Treatments', record: params.treatment as unknown as Record<string, unknown> }];

    if (params.billing) {
      operations.push({
        tab: 'Billing',
        record: params.billing as unknown as Record<string, unknown>,
      });
    }
    if (params.followUp) {
      operations.push({
        tab: 'FollowUps',
        record: params.followUp as unknown as Record<string, unknown>,
      });
    }

    try {
      await pmsApi.appendRecords({
        spreadsheetId: dataset.settings.spreadsheetId,
        requestId: params.requestId,
        operations,
        audit: {
          action: 'TREATMENT_RECORDED',
          entityType: 'Treatments',
          entityId: params.treatment.id,
          summary: `Recorded treatment "${params.treatment.treatmentName}" for ${
            params.treatment.patientName || params.treatment.patientId
          }`,
        },
      });
      await refreshDataset();
      notify('success', 'Treatment saved to Google Sheets.');
    } catch (err) {
      handleApiError(err, 'Failed to save treatment.');
      throw err;
    }
  };

  const handleCreateCatalogItem = async (item: TreatmentCatalogItem, requestId: string) => {
    if (!dataset) return;
    try {
      await pmsApi.appendRecords({
        spreadsheetId: dataset.settings.spreadsheetId,
        requestId,
        operations: [{ tab: 'TreatmentCatalog', record: item as unknown as Record<string, unknown> }],
        audit: {
          action: 'CATALOG_CREATED',
          entityType: 'TreatmentCatalog',
          entityId: item.id,
          summary: `Added treatment "${item.name}" to Treatment Master`,
        },
      });
      await refreshDataset();
      notify('success', `"${item.name}" added to Treatment Master.`);
    } catch (err) {
      handleApiError(err, 'Could not add treatment to catalog.');
      throw err;
    }
  };

  const handleUpdateCatalogItem = async (
    updated: TreatmentCatalogItem,
    previous: TreatmentCatalogItem,
    summary: string
  ) => {
    if (!dataset) return;
    try {
      await pmsApi.updateRecord({
        spreadsheetId: dataset.settings.spreadsheetId,
        tab: 'TreatmentCatalog',
        recordId: updated.id,
        updatedRecord: updated as unknown as Record<string, unknown>,
        previousSnapshot: previous as unknown as Record<string, unknown>,
        auditSummary: summary,
      });
      await refreshDataset();
      notify('success', `Treatment Master "${updated.name}" updated.`);
    } catch (err) {
      handleApiError(err, 'Could not update catalog item.');
      throw err;
    }
  };

  const handleDeleteCatalogItem = async (item: TreatmentCatalogItem) => {
    if (!dataset) return;
    try {
      await pmsApi.deleteCatalogEntry({
        spreadsheetId: dataset.settings.spreadsheetId,
        recordId: item.id,
        previousSnapshot: item as unknown as Record<string, unknown>,
        auditSummary: `Deleted treatment "${item.name}" (${item.id}) from Treatment Master`,
      });
      await refreshDataset();
      notify('success', `"${item.name}" removed from Treatment Master.`);
    } catch (err) {
      handleApiError(err, 'Could not delete treatment catalog entry.');
      throw err;
    }
  };

  const handleCreatePrescription = async (rx: PrescriptionRecord, requestId: string) => {
    if (!dataset) return;
    try {
      await pmsApi.appendRecords({
        spreadsheetId: dataset.settings.spreadsheetId,
        requestId,
        operations: [{ tab: 'Prescriptions', record: rx as unknown as Record<string, unknown> }],
        audit: {
          action: 'PRESCRIPTION_CREATED',
          entityType: 'Prescriptions',
          entityId: rx.id,
          summary: `Generated prescription ${rx.id} (v${rx.version}) for ${rx.patientName}`,
        },
      });
      await refreshDataset();
      notify('success', `Prescription ${rx.id} saved to Google Sheets.`);
    } catch (err) {
      handleApiError(err, 'Failed to save prescription.');
      throw err;
    }
  };

  const handleUpdatePrescription = async (
    updated: PrescriptionRecord,
    previous: PrescriptionRecord,
    summary: string
  ) => {
    if (!dataset) return;
    try {
      await pmsApi.updateRecord({
        spreadsheetId: dataset.settings.spreadsheetId,
        tab: 'Prescriptions',
        recordId: updated.id,
        updatedRecord: updated as unknown as Record<string, unknown>,
        previousSnapshot: previous as unknown as Record<string, unknown>,
        auditSummary: summary,
      });
      await refreshDataset();
      notify('success', `Prescription ${updated.id} updated in Google Sheets.`);
    } catch (err) {
      handleApiError(err, 'Failed to update prescription.');
      throw err;
    }
  };

  const handleCreateInvoice = async (params: {
    invoice: BillingRecord;
    initialPayment?: PaymentRecord;
    requestId: string;
  }) => {
    if (!dataset) return;
    const operations: Array<{ tab: 'Billing' | 'Payments'; record: Record<string, unknown> }> = [
      { tab: 'Billing', record: params.invoice as unknown as Record<string, unknown> },
    ];
    if (params.initialPayment) {
      operations.push({
        tab: 'Payments',
        record: params.initialPayment as unknown as Record<string, unknown>,
      });
    }

    try {
      await pmsApi.appendRecords({
        spreadsheetId: dataset.settings.spreadsheetId,
        requestId: params.requestId,
        operations,
        audit: {
          action: 'INVOICE_CREATED',
          entityType: 'Billing',
          entityId: params.invoice.id,
          summary: `Created invoice ${params.invoice.id} (${params.invoice.treatmentName})`,
        },
      });
      await refreshDataset();
      notify('success', `Invoice ${params.invoice.id} saved to Google Sheets.`);
    } catch (err) {
      handleApiError(err, 'Could not create invoice.');
      throw err;
    }
  };

  const handleAddPayment = async (payment: PaymentRecord, requestId: string) => {
    if (!dataset) return;
    try {
      await pmsApi.appendRecords({
        spreadsheetId: dataset.settings.spreadsheetId,
        requestId,
        operations: [{ tab: 'Payments', record: payment as unknown as Record<string, unknown> }],
        audit: {
          action: 'PAYMENT_RECORDED',
          entityType: 'Payments',
          entityId: payment.id,
          summary: `Recorded payment ${payment.id} for invoice ${payment.invoiceId} (${payment.paymentMode})`,
        },
      });
      await refreshDataset();
      notify('success', `Payment ${payment.id} recorded in Google Sheets.`);
    } catch (err) {
      handleApiError(err, 'Could not record payment.');
      throw err;
    }
  };

  const handleCreateExpense = async (expense: ExpenseRecord, requestId: string) => {
    if (!dataset) return;
    try {
      await pmsApi.appendRecords({
        spreadsheetId: dataset.settings.spreadsheetId,
        requestId,
        operations: [{ tab: 'Expenses', record: expense as unknown as Record<string, unknown> }],
        audit: {
          action: 'EXPENSE_RECORDED',
          entityType: 'Expenses',
          entityId: expense.id,
          summary: `Recorded ${expense.category} expense (${expense.id})`,
        },
      });
      await refreshDataset();
      notify('success', `Expense ${expense.id} saved to Google Sheets.`);
    } catch (err) {
      handleApiError(err, 'Could not save expense.');
      throw err;
    }
  };

  const handleUpdateSettings = async (nextSettings: ClinicSettings, previousSummary: string) => {
    if (!dataset) return;
    try {
      await pmsApi.updateSettings({
        spreadsheetId: dataset.settings.spreadsheetId,
        settings: nextSettings,
        previousSummary,
      });
      await refreshDataset();
      notify('success', 'Clinic settings updated in Google Sheets.');
    } catch (err) {
      handleApiError(err, 'Could not update clinic settings.');
      throw err;
    }
  };

  const handleConfirmAiPrivacyConsent = async () => {
    if (!dataset) return;
    await handleUpdateSettings(
      {
        ...dataset.settings,
        aiEnabled: true,
        aiProvider: 'gemini',
        aiPrivacyConsentConfirmed: true,
        aiDeidentifyPatientData: dataset.settings.aiDeidentifyPatientData !== false,
      },
      `AI privacy consent confirmed: ${Boolean(dataset.settings.aiPrivacyConsentConfirmed)}`
    );
  };

  // --- Route & Stage Rendering ---

  if (routePath === '/') {
    return <LandingPage onNavigate={navigate} />;
  }

  if (routePath === '/privacy-policy' || routePath === '/terms') {
    return (
      <div className="min-h-screen bg-[#F4F8FA] flex flex-col items-center justify-center p-6 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-teal-600" />
        <p className="mt-3 text-xs font-medium text-slate-600">Opening legal document...</p>
      </div>
    );
  }

  if (stage === 'initializing' || stage === 'discovering') {
    return (
      <div className="min-h-screen bg-[#F4F8FA] flex flex-col items-center justify-center p-6 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
        <p className="mt-4 text-sm font-semibold text-slate-900">
          {stage === 'discovering'
            ? 'Checking your Google Drive & loading clinic spreadsheet...'
            : 'Initializing DentFlow PMS...'}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Verifying Google account ownership and reading clinic tabs
        </p>
      </div>
    );
  }

  if (stage === 'login') {
    return (
      <LoginScreen
        onSignIn={handleGoogleSignIn}
        isSigningIn={isSigningIn}
        errorMessage={authError}
        needsDriveRetry={needsDriveRetry}
        signedInEmail={signedInEmailHint}
        onNavigate={navigate}
      />
    );
  }

  if (stage === 'setup' && user) {
    return (
      <ErrorBoundary>
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#F4F8FA] flex flex-col items-center justify-center p-6 text-center">
              <Loader2 className="h-7 w-7 animate-spin text-teal-600" />
              <p className="mt-3 text-xs font-medium text-slate-600">Loading Clinic Setup...</p>
            </div>
          }
        >
          <ClinicSetupWizard
            user={user}
            onComplete={handleSetupComplete}
            onLogout={handleLogout}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (!dataset) {
    return null;
  }

  return (
    <ErrorBoundary>
      <AppShell
        settings={dataset.settings}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onQuickBook={() => openBookingModal()}
        onRefresh={refreshDataset}
        isRefreshing={isRefreshing}
        onLogout={handleLogout}
      >
        <Suspense
          fallback={
            <div className="rounded-2xl border border-slate-200 bg-white p-10 flex flex-col items-center justify-center text-center">
              <Loader2 className="h-6 w-6 animate-spin text-teal-600" />
              <p className="mt-2.5 text-xs font-medium text-slate-500">Loading workspace...</p>
            </div>
          }
        >
        {activeSection === 'dashboard' && (
          <DashboardView
            dataset={dataset}
            onNavigate={setActiveSection}
            onQuickBook={() => openBookingModal()}
            onOpenPatientChart={(pid) => {
              setChartPatientId(pid);
              setActiveSection('dental-chart');
            }}
            onGeneratePrescription={(pid, aid) => openPrescriptionFor(pid, aid)}
            onGenerateInvoice={(pid, aid, tid) => openInvoiceFor(pid, aid, tid)}
          />
        )}

        {activeSection === 'appointments' && (
          <AppointmentsView
            dataset={dataset}
            recentlyBooked={recentlyBookedAppt}
            onDismissRecentlyBooked={() => setRecentlyBookedAppt(null)}
            onOpenBookingModal={(pid) => openBookingModal(pid)}
            onUpdateAppointment={handleUpdateAppointment}
            onOpenDentalChart={(pid) => {
              setChartPatientId(pid);
              setActiveSection('dental-chart');
            }}
            onGeneratePrescription={(pid, aid) => openPrescriptionFor(pid, aid)}
            onGenerateInvoice={(pid, aid) => openInvoiceFor(pid, aid)}
          />
        )}

        {activeSection === 'patients' && (
          <PatientsView
            dataset={dataset}
            onCreatePatient={handleCreatePatient}
            onUpdatePatient={handleUpdatePatient}
            onOpenDentalChart={(pid) => {
              setChartPatientId(pid);
              setActiveSection('dental-chart');
            }}
            onBookForPatient={(pid) => openBookingModal(pid)}
            onGeneratePrescription={(pid) => openPrescriptionFor(pid)}
            onOpenPrescription={(rxId) => {
              setRxContext({ openPrescriptionId: rxId });
              setActiveSection('prescriptions');
            }}
            onGenerateInvoice={(pid) => openInvoiceFor(pid)}
          />
        )}

        {activeSection === 'dental-chart' && (
          <DentalChartView
            dataset={dataset}
            initialPatientId={chartPatientId}
            onAddChartEntry={handleAddChartEntry}
            onNavigatePatients={() => setActiveSection('patients')}
          />
        )}

        {activeSection === 'prescriptions' && (
          <PrescriptionsView
            dataset={dataset}
            initialContext={rxContext}
            onClearInitialContext={() => setRxContext(null)}
            onConfirmPrivacyConsent={handleConfirmAiPrivacyConsent}
            onOpenAiSettings={() => setActiveSection('settings')}
            onCreatePrescription={handleCreatePrescription}
            onUpdatePrescription={handleUpdatePrescription}
          />
        )}

        {activeSection === 'ai-assistant' && (
          <AiAssistantView
            dataset={dataset}
            onConfirmPrivacyConsent={handleConfirmAiPrivacyConsent}
            onOpenAiSettings={() => setActiveSection('settings')}
            onTransferToPrescription={(draft) => {
              setRxContext(draft);
              setActiveSection('prescriptions');
            }}
          />
        )}

        {activeSection === 'follow-ups' && (
          <FollowUpsView
            dataset={dataset}
            onCreateFollowUp={handleCreateFollowUp}
            onUpdateFollowUp={handleUpdateFollowUp}
          />
        )}

        {activeSection === 'treatments' && (
          <TreatmentsView
            dataset={dataset}
            onCreateTreatment={handleCreateTreatment}
            onCreateCatalogItem={handleCreateCatalogItem}
            onUpdateCatalogItem={handleUpdateCatalogItem}
            onDeleteCatalogItem={handleDeleteCatalogItem}
            onGeneratePrescription={(pid, aid) => openPrescriptionFor(pid, aid)}
            onGenerateInvoice={(pid, aid, tid) => openInvoiceFor(pid, aid, tid)}
          />
        )}

        {activeSection === 'billing' && (
          <BillingView
            dataset={dataset}
            initialContext={invoiceContext}
            onClearInitialContext={() => setInvoiceContext(null)}
            onCreateInvoice={handleCreateInvoice}
            onAddPayment={handleAddPayment}
          />
        )}

        {activeSection === 'expenses' && (
          <ExpensesView
            dataset={dataset}
            onCreateExpense={handleCreateExpense}
          />
        )}

        {activeSection === 'reports' && <ReportsView dataset={dataset} />}

        {activeSection === 'settings' && (
          <SettingsView
            dataset={dataset}
            onUpdateSettings={handleUpdateSettings}
            onRestoreCompleted={refreshDataset}
            onNotify={notify}
          />
        )}
        </Suspense>
      </AppShell>

      {/* Post-login Browser vs Install App (Android/Desktop/iOS) choice */}
      <AppAccessChoiceModal
        clinicName={dataset.settings.clinicName}
        logoDataUrl={dataset.settings.logoDataUrl}
      />

      {/* Unified Appointment Booking Modal (shared across Header, Dashboard, Appointments, Patients) */}
      {bookingModalOpen && (
        <Suspense fallback={null}>
          <AppointmentBookingModal
            open={bookingModalOpen}
            dataset={dataset}
            initialPatientId={bookForPatientId}
            onClose={() => {
              setBookingModalOpen(false);
              setBookForPatientId(null);
            }}
            onBooked={(apt) => {
              setRecentlyBookedAppt(apt);
              setActiveSection('appointments');
            }}
            onCreateAppointment={handleCreateAppointment}
          />
        </Suspense>
      )}

      {/* Confirmed Save / Error Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`no-print fixed bottom-16 lg:bottom-6 left-3 right-3 sm:left-auto sm:right-6 z-50 sm:max-w-md rounded-xl border px-4 py-3 shadow-lg flex items-start gap-2.5 text-xs ${
            toast.kind === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
              : 'border-rose-200 bg-rose-50 text-rose-950'
          }`}
        >
          {toast.kind === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
          )}
          <span className="leading-relaxed flex-1 font-medium">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="rounded p-0.5 opacity-70 hover:opacity-100"
            aria-label="Dismiss message"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </ErrorBoundary>
  );
}
