import type { NavSection } from '../types/pms';

export interface FeatureHelpEntry {
  id: string;
  navSection: NavSection;
  title: string;
  shortLabel: string;
  description: string;
  instructions: string[];
  relatedActions: string[];
  available: boolean;
}

export const TOUR_STORAGE_PREFIX = 'dentflow.onboarding.tour.v1.';

/**
 * Centralized Feature Registry connected directly to real DentFlow PMS tabs.
 * Used by contextual screen help (?), Settings -> Help & Guide, and the first-time tour.
 */
export const FEATURE_REGISTRY: FeatureHelpEntry[] = [
  {
    id: 'dashboard',
    navSection: 'dashboard',
    title: 'Home Dashboard',
    shortLabel: 'Home',
    description:
      'Your daily clinic snapshot showing today’s schedule, waiting patients, collections, outstanding balances, and active treatments.',
    instructions: [
      'Tap any summary card to jump straight to that screen.',
      'Use the quick buttons on today’s appointment cards to Check In, open the Visit Workspace, write an Rx, or schedule the next visit.',
      'Use Sheet and Drive buttons in the top bar anytime to view your clinic’s own backup files.',
    ],
    relatedActions: ['Book Appointment', 'Check In Patient', 'Open Visit Workspace'],
    available: true,
  },
  {
    id: 'appointments',
    navSection: 'appointments',
    title: 'Appointments & Waiting Room',
    shortLabel: 'Appointments',
    description:
      'Book In Clinic or Tele Consultation visits, track waiting status, and open the One-Visit Workspace directly from any appointment.',
    instructions: [
      'Tap New Appointment to book a visit—only Patient Name is required if adding someone new.',
      'Use Status to mark patients as Waiting in Clinic (or Ready for Tele Consultation), Completed, Cancelled, or No Show.',
      'Tap Visit / Pay to log today’s visit note, check past treatments, collect a payment, or book the next visit in one screen.',
    ],
    relatedActions: ['New Appointment', 'Visit / Pay', 'Send WhatsApp Confirmation'],
    available: true,
  },
  {
    id: 'patients',
    navSection: 'patients',
    title: 'Patients Directory',
    shortLabel: 'Patients',
    description:
      'Register new patients in seconds with automatic sequential IDs (PT 1001, PT 1002…) and review full clinical history.',
    instructions: [
      'Only Patient Name is required to save a new patient. Age, Gender, Phone, and notes are optional.',
      'Legacy PAT-… IDs are preserved untouched; new patients receive clean PT numbers automatically.',
      'Open any patient to view their Dental Chart, Treatments, Prescriptions, Appointments, and Invoices.',
    ],
    relatedActions: ['Add Patient', 'Open Profile', 'Book Visit', 'Create Rx'],
    available: true,
  },
  {
    id: 'dental-chart',
    navSection: 'dental-chart',
    title: 'Interactive Dental Chart',
    shortLabel: 'Dental Chart',
    description:
      'Record tooth-wise findings across Permanent (FDI 11–48) and Primary (51–85) dentition.',
    instructions: [
      'Choose a patient first, then tap any tooth to log condition, surface, and diagnosis.',
      'All entries are saved permanently with timestamps in your clinic spreadsheet.',
    ],
    relatedActions: ['Select Tooth', 'Save Condition', 'Switch Dentition'],
    available: true,
  },
  {
    id: 'prescriptions',
    navSection: 'prescriptions',
    title: 'Smart Prescriptions & PDF',
    shortLabel: 'Prescriptions',
    description:
      'Write clean A4 prescriptions fast using Frequent/Recent medicine quick-add chips, Apply All across all 4 fields, and concise post-op instructions.',
    instructions: [
      'Tap any Quick Add chip above the medicine table to insert a recently or frequently used medicine in one tap.',
      'Use Apply All beside Dosage, Frequency, Food Instructions, or Duration in the first row to copy that choice to every row.',
      'Use the microphone button to dictate notes continuously with automatic dental terminology correction.',
      'Include only the post-op instruction points relevant to today’s procedure, then export or print the PDF.',
    ],
    relatedActions: ['Quick Add Medicine', 'Apply All', 'Voice Assistant', 'Download PDF'],
    available: true,
  },
  {
    id: 'follow-ups',
    navSection: 'follow-ups',
    title: 'Follow-Up Reminders',
    shortLabel: 'Follow-Ups',
    description:
      'Keep track of overdue, due-today, and upcoming patient follow-ups and send friendly WhatsApp/SMS reminders.',
    instructions: [
      'Review overdue and due-today reminders at the top of the list.',
      'Tap WhatsApp, Call, or SMS to contact patients directly using your device.',
      'Mark follow-ups as Reminded or Completed once handled.',
    ],
    relatedActions: ['Add Follow-Up', 'WhatsApp Reminder', 'Mark Completed'],
    available: true,
  },
  {
    id: 'treatments',
    navSection: 'treatments',
    title: 'Treatments & Service Catalog',
    shortLabel: 'Treatments',
    description:
      'Track multi-sitting dental procedures, visits, charges, and your clinic’s reusable treatment fee catalog.',
    instructions: [
      'Add treatments directly here or automatically when you save a prescription with planned procedures.',
      'Advised treatments do not create pending dues until they are Started, In Progress, or Done.',
      'Record visits and partial payments anytime without creating duplicate entries.',
    ],
    relatedActions: ['Add Treatment', 'Log Visit', 'Collect Payment', 'Edit Fee Catalog'],
    available: true,
  },
  {
    id: 'billing',
    navSection: 'billing',
    title: 'Payments & Invoices',
    shortLabel: 'Payments',
    description:
      'Collect partial or full payments, view outstanding balances without double-counting, send reminders, and generate invoices when needed.',
    instructions: [
      'Record payments directly against treatments—no invoice is forced automatically for partial payments.',
      'Send WhatsApp or Call payment reminders from the Outstanding tab.',
      'Generate numbered GST or non-GST PDF invoices whenever the patient requests one.',
    ],
    relatedActions: ['Quick Payment', 'Generate Invoice', 'Payment Reminder'],
    available: true,
  },
  {
    id: 'expenses',
    navSection: 'expenses',
    title: 'Clinic Expenses',
    shortLabel: 'Expenses',
    description:
      'Track lab payments, staff salaries, rent, dental materials, and daily clinic overheads.',
    instructions: [
      'Log each expense with date, category, amount, and optional notes.',
      'Expenses automatically feed into your monthly profit overview in Reports.',
    ],
    relatedActions: ['Add Expense', 'Filter by Category'],
    available: true,
  },
  {
    id: 'reports',
    navSection: 'reports',
    title: 'Clinic Reports',
    shortLabel: 'Reports',
    description:
      'View revenue, collections, expenses, and practice activity summaries across custom date ranges.',
    instructions: [
      'Pick a date range or month to inspect collections versus clinic expenses.',
      'Use these summaries to reconcile cash, UPI, and card totals.',
    ],
    relatedActions: ['Change Date Range', 'Review Totals'],
    available: true,
  },
  {
    id: 'settings',
    navSection: 'settings',
    title: 'Clinic Settings, Backups & Help',
    shortLabel: 'Settings',
    description:
      'Update clinic profile, doctor credentials, digital signature, invoice preferences, Google Drive backups, and view this Help & Guide anytime.',
    instructions: [
      'Upload your clinic logo and doctor signature so they appear cleanly on A4 prescriptions and invoices.',
      'Create manual Google Drive backups regularly under Backup, Restore & Audit.',
      'Open Help & Guide inside Settings whenever you want to review guides or restart the Welcome Tour.',
    ],
    relatedActions: ['Update Profile', 'Create Backup', 'Restart Tour'],
    available: true,
  },
];

const TOUR_SECTION_ORDER: NavSection[] = [
  'dashboard',
  'appointments',
  'patients',
  'prescriptions',
  'billing',
  'settings',
];

export function getAvailableFeatures(): FeatureHelpEntry[] {
  return FEATURE_REGISTRY.filter((entry) => entry.available);
}

export function getFeatureHelp(section: NavSection): FeatureHelpEntry {
  return (
    FEATURE_REGISTRY.find((entry) => entry.navSection === section) ||
    FEATURE_REGISTRY[0]
  );
}

export function getTourSteps(): FeatureHelpEntry[] {
  return TOUR_SECTION_ORDER.map((section) =>
    FEATURE_REGISTRY.find((f) => f.navSection === section && f.available)
  ).filter((entry): entry is FeatureHelpEntry => Boolean(entry));
}

function getTourStorageKey(email: string): string {
  return `${TOUR_STORAGE_PREFIX}${email.trim().toLowerCase()}`;
}

export function hasCompletedTour(email?: string | null): boolean {
  if (!email || !email.trim()) return true;
  if (typeof window === 'undefined' || !window.localStorage) return true;
  try {
    return window.localStorage.getItem(getTourStorageKey(email)) === 'done';
  } catch {
    return true;
  }
}

export function markTourCompleted(email?: string | null): void {
  if (!email || !email.trim()) return;
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(getTourStorageKey(email), 'done');
  } catch {
    // Ignore storage quota errors
  }
}

export function resetTourCompletion(email?: string | null): void {
  if (!email || !email.trim()) return;
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(getTourStorageKey(email));
  } catch {
    // Ignore storage errors
  }
}
