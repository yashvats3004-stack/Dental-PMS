import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react';
import { AppAccessChoiceModal } from './components/AppAccessChoiceModal';
import { AppShell } from './components/AppShell';
import { ClinicLogo } from './components/ClinicLogo';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ContextualHelpDrawer, OnboardingTourModal } from './components/HelpAndOnboarding';
import { LandingPage } from './components/LandingPage';
import { LoginScreen } from './components/LoginScreen';
import { OneVisitWorkspaceModal } from './components/OneVisitWorkspaceModal';
import { ApiError, pmsApi, type ClinicSetupInput } from './lib/apiClient';
import {
  hasCompletedTour,
  markTourCompleted,
  resetTourCompletion,
} from './lib/featureRegistry';
import {
  clearAccessToken,
  formatFirebaseAuthError,
  getAccessToken,
  googleSignIn,
  initAuth,
  logoutGoogle,
} from './lib/googleAuth';
import {
  clearSpreadsheetSelection,
  getSavedSpreadsheetSelection,
  saveSpreadsheetSelection,
} from './lib/spreadsheetSelection';
import {
  normalizePaymentMode,
  planPrescriptionTreatmentSync,
} from './lib/treatmentLedger';

const AppointmentBookingModal = lazy(() =>
  import('./components/AppointmentBookingModal').then((m) => ({
    default: m.AppointmentBookingModal,
  }))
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
import type { SettingsTab } from './components/SettingsView';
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
  PrescriptionTreatmentItem,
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
  const [signedInNameHint, setSignedInNameHint] = useState<string | null>(null);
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
  const [linkedSpreadsheet, setLinkedSpreadsheet] = useState<{
    id: string;
    name?: string;
  } | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Unified Appointment Booking Modal state across all entry points
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookForPatientId, setBookForPatientId] = useState<string | null>(null);
  const [editingAppointment, setEditingAppointment] = useState<AppointmentRecord | null>(null);
  const [recentlyBookedAppt, setRecentlyBookedAppt] = useState<AppointmentRecord | null>(null);

  // Cross-section navigation context
  const [chartPatientId, setChartPatientId] = useState<string | null>(null);
  const [profilePatientId, setProfilePatientId] = useState<string | null>(null);
  const [rxContext, setRxContext] = useState<PrescriptionDraftContext | null>(null);
  const [invoiceContext, setInvoiceContext] = useState<{
    patientId?: string;
    appointmentId?: string;
    treatmentId?: string;
    prescriptionId?: string;
    treatmentItems?: PrescriptionTreatmentItem[];
  } | null>(null);
  const [visitWorkspaceApt, setVisitWorkspaceApt] = useState<AppointmentRecord | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTab | undefined>(undefined);
  const tourCheckedForEmailRef = useRef<string | null>(null);

  // Auto-open welcome tour once on first login for each distinct authenticated Gmail account
  useEffect(() => {
    if (stage !== 'ready' || !dataset || !user?.email) return;
    const key = user.email.trim().toLowerCase();
    if (tourCheckedForEmailRef.current === key) return;
    tourCheckedForEmailRef.current = key;
    if (!hasCompletedTour(user.email)) {
      setTourOpen(true);
    }
  }, [stage, dataset, user?.email]);

  const handleFinishTour = useCallback(() => {
    if (user?.email) markTourCompleted(user.email);
    setTourOpen(false);
  }, [user?.email]);

  const handleRestartTour = useCallback(() => {
    if (user?.email) resetTourCompletion(user.email);
    setTourOpen(true);
  }, [user?.email]);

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
    setEditingAppointment(null);
    setBookForPatientId(patientId || null);
    setBookingModalOpen(true);
  }, []);

  const openEditAppointmentModal = useCallback((appointment: AppointmentRecord) => {
    setBookForPatientId(null);
    setEditingAppointment(appointment);
    setBookingModalOpen(true);
  }, []);

  const openPrescriptionFor = useCallback((patientId: string, appointmentId?: string) => {
    setRxContext({ patientId, appointmentId });
    setActiveSection('prescriptions');
  }, []);

  const openInvoiceFor = useCallback(
    (
      patientId: string,
      appointmentId?: string,
      treatmentId?: string,
      extra?: {
        prescriptionId?: string;
        treatmentItems?: PrescriptionTreatmentItem[];
      }
    ) => {
      setInvoiceContext({
        patientId,
        appointmentId,
        treatmentId,
        prescriptionId: extra?.prescriptionId,
        treatmentItems: extra?.treatmentItems,
      });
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
      setLinkedSpreadsheet(null);

      try {
        const verified = await pmsApi.verifyAuth();
        if (!verified.hasDriveAccess) {
          clearAccessToken();
          setNeedsDriveRetry(true);
          setAuthError(
            'Google Drive file access was not granted. Please retry and approve file access on Google’s sign-in screen so DentFlow can open your clinic spreadsheet.'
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

        // 1. Prefer the user's saved spreadsheet ID if still accessible under drive.file.
        const saved = getSavedSpreadsheetSelection(hydratedUser.email);
        if (saved?.spreadsheetId) {
          try {
            const connected = await pmsApi.connectSpreadsheet(saved.spreadsheetId);
            if (connected.spreadsheetId) {
              saveSpreadsheetSelection(hydratedUser.email, {
                spreadsheetId: connected.spreadsheetId,
                spreadsheetName: connected.spreadsheetName || saved.spreadsheetName,
              });
              if (!connected.needsSetup) {
                const { dataset: loaded } = await pmsApi.loadDataset(connected.spreadsheetId);
                setDataset(loaded);
                setStage('ready');
                navigate('/app', { replace: true });
                return;
              }
              setLinkedSpreadsheet({
                id: connected.spreadsheetId,
                name: connected.spreadsheetName || saved.spreadsheetName,
              });
              setStage('setup');
              navigate('/app', { replace: true });
              return;
            }
          } catch (savedErr: any) {
            if (savedErr instanceof ApiError && savedErr.status === 401) {
              throw savedErr;
            }
            // Stale, trashed, or revoked file reference — clear and fall back to discovery.
            clearSpreadsheetSelection(hydratedUser.email);
          }
        }

        // 2. Discover spreadsheets already created by or granted to DentFlow PMS.
        const discovered = await pmsApi.discoverClinic();
        if (!discovered.spreadsheetId) {
          setStage('setup');
          navigate('/app', { replace: true });
          return;
        }

        saveSpreadsheetSelection(hydratedUser.email, {
          spreadsheetId: discovered.spreadsheetId,
          spreadsheetName: discovered.spreadsheetName,
        });

        if (discovered.needsSetup) {
          setLinkedSpreadsheet({
            id: discovered.spreadsheetId,
            name: discovered.spreadsheetName,
          });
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
        if (err instanceof ApiError && err.status === 401) {
          clearAccessToken();
          setAuthError('Your Google session expired. Please sign in again.');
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
        setSignedInEmailHint(profile.email || null);
        setSignedInNameHint(profile.displayName || null);
        loadClinicAfterAuth(profile);
      },
      (fbUser) => {
        setSignedInEmailHint(fbUser?.email || null);
        setSignedInNameHint(fbUser?.displayName || null);
        setStage('login');
        if (normalizeRoutePath(window.location.pathname) === '/app') {
          navigate('/login', { replace: true });
        }
      },
      (persistenceMsg) => {
        setAuthError(persistenceMsg);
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

  const handleGoogleSignIn = async (forceConsent = false, loginHint?: string | null) => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const { user: fbUser } = await googleSignIn(forceConsent, loginHint);
      const profile: UserProfile = {
        uid: fbUser.uid,
        email: fbUser.email || '',
        displayName: fbUser.displayName || '',
        photoURL: fbUser.photoURL || '',
      };
      setUser(profile);
      setSignedInEmailHint(profile.email || null);
      setSignedInNameHint(profile.displayName || null);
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
    setSignedInNameHint(null);
    setAuthError(null);
    setNeedsDriveRetry(false);
    setLinkedSpreadsheet(null);
    setActiveSection('dashboard');
    setStage('login');
    navigate('/login', { replace: true });
  };

  const handleConnectSpreadsheet = useCallback(
    async (spreadsheetId: string, spreadsheetName?: string) => {
      try {
        const connected = await pmsApi.connectSpreadsheet(spreadsheetId);
        const resolvedId = connected.spreadsheetId || spreadsheetId;
        const resolvedName = connected.spreadsheetName || spreadsheetName;

        if (user?.email) {
          saveSpreadsheetSelection(user.email, {
            spreadsheetId: resolvedId,
            spreadsheetName: resolvedName,
          });
        }

        if (connected.needsSetup) {
          setLinkedSpreadsheet({ id: resolvedId, name: resolvedName });
          setStage('setup');
          notify(
            'success',
            `Linked "${resolvedName || 'selected spreadsheet'}". Complete your clinic profile below to start using it without overwriting existing rows.`
          );
          return;
        }

        const { dataset: loaded } = await pmsApi.loadDataset(resolvedId);
        setLinkedSpreadsheet(null);
        setDataset(loaded);
        setStage('ready');
        navigate('/app', { replace: true });
        notify(
          'success',
          `Connected to "${resolvedName || loaded.settings.clinicName}" successfully.`
        );
      } catch (err) {
        handleApiError(err, 'Unable to connect to the selected Google Spreadsheet.');
        throw err;
      }
    },
    [user?.email, navigate, notify, handleApiError]
  );

  const handleSetupComplete = async (input: ClinicSetupInput) => {
    const { dataset: created } = await pmsApi.setupClinic({
      ...input,
      ...(linkedSpreadsheet?.id ? { spreadsheetId: linkedSpreadsheet.id } : {}),
    });
    if (user?.email && created.settings.spreadsheetId) {
      saveSpreadsheetSelection(user.email, {
        spreadsheetId: created.settings.spreadsheetId,
        spreadsheetName: linkedSpreadsheet?.name || `${created.settings.clinicName} - Dental PMS`,
      });
    }
    setLinkedSpreadsheet(null);
    setDataset(created);
    setStage('ready');
    notify(
      'success',
      linkedSpreadsheet?.id
        ? `Clinic "${created.settings.clinicName}" connected to your selected Google Spreadsheet.`
        : `Clinic "${created.settings.clinicName}" initialized with your Google Drive folders and 12-tab Spreadsheet.`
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
  // After Google Sheets confirms a write, patch local state immediately (deduped by ID)
  // instead of blocking every save with a full 14-tab download. Full sync remains available
  // via the "Sync Sheet" button, backup restore, and bulk patient import.

  const upsertById = <T extends { id: string }>(list: T[], item: T): T[] => {
    const idx = list.findIndex((existing) => existing.id === item.id);
    if (idx === -1) return [...list, item];
    const next = list.slice();
    next[idx] = item;
    return next;
  };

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
      setDataset((prev) =>
        prev ? { ...prev, patients: upsertById(prev.patients, patient) } : prev
      );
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
      setDataset((prev) =>
        prev ? { ...prev, patients: upsertById(prev.patients, updated) } : prev
      );
      notify('success', 'Patient profile updated and recorded in AuditLog.');
    } catch (err) {
      handleApiError(err, 'Could not update patient record.');
      throw err;
    }
  };

  const handleDeletePatient = async (patient: PatientRecord) => {
    if (!dataset) return;
    try {
      await pmsApi.deletePatient({
        spreadsheetId: dataset.settings.spreadsheetId,
        patientId: patient.id,
        previousSnapshot: patient as unknown as Record<string, unknown>,
        auditSummary: `Deleted patient ${patient.name} (${patient.id})`,
      });
      setDataset((prev) =>
        prev ? { ...prev, patients: prev.patients.filter((p) => p.id !== patient.id) } : prev
      );
      notify('success', `Patient ${patient.name} removed from Patients tab and logged in AuditLog.`);
    } catch (err) {
      handleApiError(err, 'Could not delete patient record.');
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
      // Immediately reflect confirmed appointment (& new patient) in UI with zero duplicates
      setDataset((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          patients: params.newPatient
            ? upsertById(prev.patients, params.newPatient)
            : prev.patients,
          appointments: upsertById(prev.appointments, params.appointment),
        };
      });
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
      setDataset((prev) =>
        prev ? { ...prev, appointments: upsertById(prev.appointments, updated) } : prev
      );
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
      setDataset((prev) =>
        prev ? { ...prev, dentalChart: upsertById(prev.dentalChart, entry) } : prev
      );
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
      setDataset((prev) =>
        prev ? { ...prev, followUps: upsertById(prev.followUps, record) } : prev
      );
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
      setDataset((prev) =>
        prev ? { ...prev, followUps: upsertById(prev.followUps, updated) } : prev
      );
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
      setDataset((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          treatments: upsertById(prev.treatments, params.treatment),
          billing: params.billing ? upsertById(prev.billing, params.billing) : prev.billing,
          followUps: params.followUp ? upsertById(prev.followUps, params.followUp) : prev.followUps,
        };
      });
      notify('success', 'Treatment saved to Google Sheets.');
    } catch (err) {
      handleApiError(err, 'Failed to save treatment.');
      throw err;
    }
  };

  const handleUpdateTreatment = async (
    updated: TreatmentRecord,
    previous: TreatmentRecord,
    summary: string
  ) => {
    if (!dataset) return;
    try {
      await pmsApi.updateRecord({
        spreadsheetId: dataset.settings.spreadsheetId,
        tab: 'Treatments',
        recordId: updated.id,
        updatedRecord: updated as unknown as Record<string, unknown>,
        previousSnapshot: previous as unknown as Record<string, unknown>,
        auditSummary: summary,
      });
      setDataset((prev) =>
        prev ? { ...prev, treatments: upsertById(prev.treatments, updated) } : prev
      );
      notify('success', `Treatment "${updated.treatmentName}" updated.`);
    } catch (err) {
      handleApiError(err, 'Could not update treatment.');
      throw err;
    }
  };

  const handleRecordTreatmentPayment = async (params: {
    payment: PaymentRecord;
    updatedTreatment?: TreatmentRecord;
    previousTreatment?: TreatmentRecord;
    requestId: string;
    auditSummary: string;
  }) => {
    if (!dataset) return;
    const normalizedPayment: PaymentRecord = {
      ...params.payment,
      paymentMode: normalizePaymentMode(params.payment.paymentMode),
    };
    let paymentSaved = false;
    try {
      // 1. Always append the immutable payment record first
      await pmsApi.appendRecords({
        spreadsheetId: dataset.settings.spreadsheetId,
        requestId: params.requestId,
        operations: [
          { tab: 'Payments', record: normalizedPayment as unknown as Record<string, unknown> },
        ],
        audit: {
          action: 'PAYMENT_RECORDED',
          entityType: 'Payments',
          entityId: normalizedPayment.id,
          summary: `${params.auditSummary} (${normalizedPayment.paymentMode})`,
        },
      });
      paymentSaved = true;
      setDataset((prev) =>
        prev ? { ...prev, payments: upsertById(prev.payments, normalizedPayment) } : prev
      );

      // 2. If a visit/status update came with the payment, update the treatment row next
      if (params.updatedTreatment && params.previousTreatment) {
        await pmsApi.updateRecord({
          spreadsheetId: dataset.settings.spreadsheetId,
          tab: 'Treatments',
          recordId: params.updatedTreatment.id,
          updatedRecord: params.updatedTreatment as unknown as Record<string, unknown>,
          previousSnapshot: params.previousTreatment as unknown as Record<string, unknown>,
          auditSummary: `Updated "${params.updatedTreatment.treatmentName}" with visit/payment ${normalizedPayment.id}`,
        });
        setDataset((prev) =>
          prev
            ? { ...prev, treatments: upsertById(prev.treatments, params.updatedTreatment!) }
            : prev
        );
      }
      notify('success', `Payment ${normalizedPayment.id} recorded in Google Sheets.`);
    } catch (err) {
      handleApiError(
        err,
        paymentSaved
          ? `Payment ${normalizedPayment.id} was saved, but updating the treatment status failed. Do not re-record the payment—refresh or update the treatment directly.`
          : 'Could not record payment.'
      );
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
      setDataset((prev) =>
        prev ? { ...prev, treatmentCatalog: upsertById(prev.treatmentCatalog, item) } : prev
      );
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
      setDataset((prev) =>
        prev ? { ...prev, treatmentCatalog: upsertById(prev.treatmentCatalog, updated) } : prev
      );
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
      setDataset((prev) =>
        prev
          ? { ...prev, treatmentCatalog: prev.treatmentCatalog.filter((c) => c.id !== item.id) }
          : prev
      );
      notify('success', `"${item.name}" removed from Treatment Master.`);
    } catch (err) {
      handleApiError(err, 'Could not delete treatment catalog entry.');
      throw err;
    }
  };

  const handleCreatePrescription = async (rx: PrescriptionRecord, requestId: string) => {
    if (!dataset) return;
    const syncPlan = planPrescriptionTreatmentSync({
      prescription: rx,
      items: rx.treatmentItems || [],
      existingTreatments: dataset.treatments,
    });
    const syncedRx: PrescriptionRecord = {
      ...rx,
      treatmentItems: syncPlan.updatedItems.length > 0 ? syncPlan.updatedItems : rx.treatmentItems,
    };

    const operations: Array<{
      tab: 'Prescriptions' | 'Treatments';
      record: Record<string, unknown>;
    }> = [
      { tab: 'Prescriptions', record: syncedRx as unknown as Record<string, unknown> },
      ...syncPlan.toCreate.map((tr) => ({
        tab: 'Treatments' as const,
        record: tr as unknown as Record<string, unknown>,
      })),
    ];

    let rxSaved = false;
    try {
      await pmsApi.appendRecords({
        spreadsheetId: dataset.settings.spreadsheetId,
        requestId,
        operations,
        audit: {
          action: 'PRESCRIPTION_CREATED',
          entityType: 'Prescriptions',
          entityId: syncedRx.id,
          summary: `Generated prescription ${syncedRx.id} (v${syncedRx.version}) for ${syncedRx.patientName}`,
        },
      });
      rxSaved = true;
      for (const pair of syncPlan.toUpdate) {
        await pmsApi.updateRecord({
          spreadsheetId: dataset.settings.spreadsheetId,
          tab: 'Treatments',
          recordId: pair.updated.id,
          updatedRecord: pair.updated as unknown as Record<string, unknown>,
          previousSnapshot: pair.previous as unknown as Record<string, unknown>,
          auditSummary: `Synced treatment "${pair.updated.treatmentName}" from Rx ${syncedRx.id}`,
        });
      }
      setDataset((prev) => {
        if (!prev) return prev;
        let nextTreatments = prev.treatments;
        for (const tr of syncPlan.toCreate) {
          nextTreatments = upsertById(nextTreatments, tr);
        }
        for (const pair of syncPlan.toUpdate) {
          nextTreatments = upsertById(nextTreatments, pair.updated);
        }
        return {
          ...prev,
          prescriptions: upsertById(prev.prescriptions, syncedRx),
          treatments: nextTreatments,
        };
      });
      notify('success', `Prescription ${syncedRx.id} saved to Google Sheets.`);
    } catch (err) {
      if (rxSaved) {
        setDataset((prev) =>
          prev ? { ...prev, prescriptions: upsertById(prev.prescriptions, syncedRx) } : prev
        );
      }
      handleApiError(
        err,
        rxSaved
          ? `Prescription ${syncedRx.id} was saved, but syncing one or more treatment records failed. Please sync sheet and review the Treatments tab.`
          : 'Failed to save prescription.'
      );
      throw err;
    }
  };

  const handleUpdatePrescription = async (
    updated: PrescriptionRecord,
    previous: PrescriptionRecord,
    summary: string
  ) => {
    if (!dataset) return;
    const syncPlan = planPrescriptionTreatmentSync({
      prescription: updated,
      items: updated.treatmentItems || [],
      existingTreatments: dataset.treatments,
    });
    const syncedRx: PrescriptionRecord = {
      ...updated,
      treatmentItems:
        syncPlan.updatedItems.length > 0 ? syncPlan.updatedItems : updated.treatmentItems,
    };

    let rxUpdated = false;
    try {
      await pmsApi.updateRecord({
        spreadsheetId: dataset.settings.spreadsheetId,
        tab: 'Prescriptions',
        recordId: syncedRx.id,
        updatedRecord: syncedRx as unknown as Record<string, unknown>,
        previousSnapshot: previous as unknown as Record<string, unknown>,
        auditSummary: summary,
      });
      rxUpdated = true;
      if (syncPlan.toCreate.length > 0) {
        await pmsApi.appendRecords({
          spreadsheetId: dataset.settings.spreadsheetId,
          requestId: `${syncedRx.id}-tr-${syncedRx.updatedAt}`,
          operations: syncPlan.toCreate.map((tr) => ({
            tab: 'Treatments' as const,
            record: tr as unknown as Record<string, unknown>,
          })),
          audit: {
            action: 'TREATMENT_SYNCED',
            entityType: 'Treatments',
            entityId: syncedRx.id,
            summary: `Added ${syncPlan.toCreate.length} treatment(s) from Rx ${syncedRx.id}`,
          },
        });
      }
      for (const pair of syncPlan.toUpdate) {
        await pmsApi.updateRecord({
          spreadsheetId: dataset.settings.spreadsheetId,
          tab: 'Treatments',
          recordId: pair.updated.id,
          updatedRecord: pair.updated as unknown as Record<string, unknown>,
          previousSnapshot: pair.previous as unknown as Record<string, unknown>,
          auditSummary: `Synced treatment "${pair.updated.treatmentName}" from Rx ${syncedRx.id}`,
        });
      }
      setDataset((prev) => {
        if (!prev) return prev;
        let nextTreatments = prev.treatments;
        for (const tr of syncPlan.toCreate) {
          nextTreatments = upsertById(nextTreatments, tr);
        }
        for (const pair of syncPlan.toUpdate) {
          nextTreatments = upsertById(nextTreatments, pair.updated);
        }
        return {
          ...prev,
          prescriptions: upsertById(prev.prescriptions, syncedRx),
          treatments: nextTreatments,
        };
      });
      notify('success', `Prescription ${syncedRx.id} updated in Google Sheets.`);
    } catch (err) {
      if (rxUpdated) {
        setDataset((prev) =>
          prev ? { ...prev, prescriptions: upsertById(prev.prescriptions, syncedRx) } : prev
        );
      }
      handleApiError(
        err,
        rxUpdated
          ? `Prescription ${syncedRx.id} was updated, but syncing one or more treatment records failed. Please sync sheet and review the Treatments tab.`
          : 'Failed to update prescription.'
      );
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
      setDataset((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          billing: upsertById(prev.billing, params.invoice),
          payments: params.initialPayment
            ? upsertById(prev.payments, params.initialPayment)
            : prev.payments,
        };
      });
      notify('success', `Invoice ${params.invoice.id} saved to Google Sheets.`);
    } catch (err) {
      handleApiError(err, 'Could not create invoice.');
      throw err;
    }
  };

  const handleUpdateInvoice = async (
    updated: BillingRecord,
    previous: BillingRecord,
    summary: string
  ) => {
    if (!dataset) return;
    try {
      await pmsApi.updateRecord({
        spreadsheetId: dataset.settings.spreadsheetId,
        tab: 'Billing',
        recordId: updated.id,
        updatedRecord: updated as unknown as Record<string, unknown>,
        previousSnapshot: previous as unknown as Record<string, unknown>,
        auditSummary: summary,
      });
      setDataset((prev) =>
        prev ? { ...prev, billing: upsertById(prev.billing, updated) } : prev
      );
      notify('success', `Invoice ${updated.invoiceNumber || updated.id} updated in Google Sheets.`);
    } catch (err) {
      handleApiError(err, 'Could not update invoice.');
      throw err;
    }
  };

  const handleAddPayment = async (payment: PaymentRecord, requestId: string) => {
    if (!dataset) return;
    const normalizedPayment: PaymentRecord = {
      ...payment,
      paymentMode: normalizePaymentMode(payment.paymentMode),
    };
    try {
      await pmsApi.appendRecords({
        spreadsheetId: dataset.settings.spreadsheetId,
        requestId,
        operations: [
          { tab: 'Payments', record: normalizedPayment as unknown as Record<string, unknown> },
        ],
        audit: {
          action: 'PAYMENT_RECORDED',
          entityType: 'Payments',
          entityId: normalizedPayment.id,
          summary: `Recorded payment ${normalizedPayment.id} for invoice ${normalizedPayment.invoiceId} (${normalizedPayment.paymentMode})`,
        },
      });
      setDataset((prev) =>
        prev ? { ...prev, payments: upsertById(prev.payments, normalizedPayment) } : prev
      );
      notify('success', `Payment ${normalizedPayment.id} recorded in Google Sheets.`);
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
      setDataset((prev) =>
        prev ? { ...prev, expenses: upsertById(prev.expenses, expense) } : prev
      );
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
      setDataset((prev) => (prev ? { ...prev, settings: nextSettings } : prev));
      notify('success', 'Clinic settings updated in Google Sheets.');
    } catch (err) {
      handleApiError(err, 'Could not update clinic settings.');
      throw err;
    }
  };

  // --- Route & Stage Rendering ---

  if (routePath === '/') {
    return <LandingPage onNavigate={navigate} />;
  }

  if (routePath === '/privacy-policy' || routePath === '/terms') {
    return (
      <div className="min-h-[100dvh] bg-[#F7F5F0] flex flex-col items-center justify-center p-6 text-center safe-pt footer-badge-safe">
        <Loader2 className="h-7 w-7 animate-spin text-[#9B7B42]" />
        <p className="mt-3 text-xs font-medium text-[#68747C]">Opening legal document...</p>
      </div>
    );
  }

  if (stage === 'initializing' || stage === 'discovering') {
    return (
      <div className="min-h-[100dvh] bg-[#F7F5F0] flex flex-col items-center justify-center p-6 text-center safe-pt footer-badge-safe">
        <div className="w-full max-w-xs rounded-2xl border border-[#E5DFD3] bg-[#FFFEFB] p-7 shadow-[0_24px_64px_rgba(20,43,60,0.16)] flex flex-col items-center gap-4">
          <ClinicLogo size="lg" />
          <div className="space-y-1">
            <p className="font-display text-base font-bold tracking-[0.06em] text-[#172B3A]">
              DENTFLOW
            </p>
            <p className="text-xs font-medium text-[#68747C] leading-relaxed">
              {stage === 'discovering'
                ? 'Loading your clinic workspace & Google Spreadsheet…'
                : 'Restoring your secure clinic session…'}
            </p>
          </div>
          <Loader2 className="h-5 w-5 animate-spin text-[#9B7B42]" aria-label="Loading" />
        </div>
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
        signedInName={signedInNameHint}
        onSwitchAccount={handleLogout}
        onNavigate={navigate}
      />
    );
  }

  if (stage === 'setup' && user) {
    return (
      <ErrorBoundary>
        <Suspense
          fallback={
            <div className="min-h-[100dvh] bg-[#F7F5F0] flex flex-col items-center justify-center p-6 text-center safe-pt footer-badge-safe">
              <Loader2 className="h-7 w-7 animate-spin text-[#9B7B42]" />
              <p className="mt-3 text-xs font-medium text-[#68747C]">Loading Clinic Setup...</p>
            </div>
          }
        >
          <ClinicSetupWizard
            user={user}
            linkedSpreadsheet={linkedSpreadsheet}
            onClearLinkedSpreadsheet={() => {
              setLinkedSpreadsheet(null);
              if (user?.email) clearSpreadsheetSelection(user.email);
            }}
            onConnectExistingSpreadsheet={handleConnectSpreadsheet}
            getAccessToken={getAccessToken}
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
        onOpenHelp={() => setHelpOpen(true)}
      >
        <Suspense
          fallback={
            <div className="rounded-2xl border border-[#E5DFD3] bg-[#FFFEFB] p-6 sm:p-8 space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl df-skeleton" />
                <div className="space-y-2 flex-1 max-w-xs">
                  <div className="h-4 w-2/3 rounded df-skeleton" />
                  <div className="h-3 w-1/2 rounded df-skeleton" />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div className="h-24 rounded-xl df-skeleton" />
                <div className="h-24 rounded-xl df-skeleton" />
                <div className="h-24 rounded-xl df-skeleton" />
                <div className="h-24 rounded-xl df-skeleton" />
              </div>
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
            onOpenPatientProfile={(pid) => {
              setProfilePatientId(pid);
              setActiveSection('patients');
            }}
            onOpenVisitWorkspace={(apt) => setVisitWorkspaceApt(apt)}
            onCheckInAppointment={(apt) => {
              handleUpdateAppointment(
                {
                  ...apt,
                  status: 'Checked In',
                  checkedInAt: apt.checkedInAt || new Date().toISOString(),
                },
                apt,
                `Checked in appointment ${apt.id} from Dashboard`
              );
            }}
            onScheduleNextVisit={(pid) => openBookingModal(pid)}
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
            onEditAppointment={openEditAppointmentModal}
            onUpdateAppointment={handleUpdateAppointment}
            onOpenPatientProfile={(pid) => {
              setProfilePatientId(pid);
              setActiveSection('patients');
            }}
            onOpenVisitWorkspace={(apt) => setVisitWorkspaceApt(apt)}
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
            initialSelectedPatientId={profilePatientId}
            onClearInitialPatientId={() => setProfilePatientId(null)}
            onCreatePatient={handleCreatePatient}
            onUpdatePatient={handleUpdatePatient}
            onDeletePatient={handleDeletePatient}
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
            onRefreshDataset={refreshDataset}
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
            onCreatePrescription={handleCreatePrescription}
            onUpdatePrescription={handleUpdatePrescription}
            onUpdateTreatment={handleUpdateTreatment}
            onRecordTreatmentPayment={handleRecordTreatmentPayment}
            onGenerateInvoice={(ctx) =>
              openInvoiceFor(ctx.patientId, ctx.appointmentId, undefined, {
                prescriptionId: ctx.prescriptionId,
                treatmentItems: ctx.treatmentItems,
              })
            }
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
            onUpdateTreatment={handleUpdateTreatment}
            onRecordTreatmentPayment={handleRecordTreatmentPayment}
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
            onUpdateInvoice={handleUpdateInvoice}
            onAddPayment={handleAddPayment}
            onUpdateTreatment={handleUpdateTreatment}
            onRecordTreatmentPayment={handleRecordTreatmentPayment}
            onGeneratePrescription={(pid, aid) => openPrescriptionFor(pid, aid)}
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
            getAccessToken={getAccessToken}
            onSwitchSpreadsheet={handleConnectSpreadsheet}
            onUpdateSettings={handleUpdateSettings}
            onRestoreCompleted={refreshDataset}
            onNotify={notify}
            onRestartTour={handleRestartTour}
            initialTab={settingsInitialTab}
            onClearInitialTab={() => setSettingsInitialTab(undefined)}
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
            editingAppointment={editingAppointment}
            onClose={() => {
              setBookingModalOpen(false);
              setBookForPatientId(null);
              setEditingAppointment(null);
            }}
            onBooked={(apt) => {
              setRecentlyBookedAppt(apt);
              setActiveSection('appointments');
            }}
            onCreateAppointment={handleCreateAppointment}
            onUpdateAppointment={handleUpdateAppointment}
          />
        </Suspense>
      )}

      {/* One-Visit Workspace Modal */}
      {visitWorkspaceApt && (
        <OneVisitWorkspaceModal
          open={Boolean(visitWorkspaceApt)}
          appointment={
            dataset.appointments.find((a) => a.id === visitWorkspaceApt.id) || visitWorkspaceApt
          }
          dataset={dataset}
          onClose={() => setVisitWorkspaceApt(null)}
          onUpdateTreatment={handleUpdateTreatment}
          onRecordTreatmentPayment={handleRecordTreatmentPayment}
          onUpdateAppointment={handleUpdateAppointment}
          onOpenPrescription={(pid, aid) => openPrescriptionFor(pid, aid)}
          onOpenPatient={(pid) => {
            setProfilePatientId(pid);
            setActiveSection('patients');
          }}
          onScheduleNextVisit={(pid) => openBookingModal(pid)}
          onNotify={notify}
        />
      )}

      {/* Contextual Screen Help Drawer */}
      <ContextualHelpDrawer
        open={helpOpen}
        activeSection={activeSection}
        onClose={() => setHelpOpen(false)}
        onOpenFullGuide={() => {
          setSettingsInitialTab('help');
          setActiveSection('settings');
        }}
        onRestartTour={handleRestartTour}
      />

      {/* First-Time Interactive Onboarding Tour */}
      <OnboardingTourModal
        open={tourOpen}
        onFinish={handleFinishTour}
        onNavigate={setActiveSection}
      />

      {/* Confirmed Save / Error Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`no-print fixed toast-safe-bottom left-3 right-3 sm:left-auto sm:right-6 z-50 sm:max-w-md rounded-xl border px-4 py-3 shadow-[0_14px_32px_rgba(20,43,60,0.16)] flex items-start gap-2.5 text-xs ${
            toast.kind === 'success'
              ? 'border-[#247A63]/35 bg-[#ECF5F1] text-[#1D6350]'
              : 'border-[#B94D4D]/40 bg-[#FBF0EF] text-[#9B3A3A]'
          }`}
        >
          {toast.kind === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-[#247A63] shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="h-4 w-4 text-[#B94D4D] shrink-0 mt-0.5" />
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
