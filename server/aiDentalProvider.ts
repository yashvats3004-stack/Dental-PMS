import { GoogleGenAI } from '@google/genai';
import type {
  AiClinicalConsiderations,
  AiDentalSuggestionsResponse,
  AiMedicineSuggestion,
  AiOrganizedMedicationDraft,
  AiOrganizedNotesResponse,
  AiPostOpPersonalizeResponse,
  AiSafetyWarning,
  AiStatusResponse,
} from '../src/types/pms.ts';

export type SupportedAiModel = 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';

export interface DeidentifiedClinicalInput {
  age?: string;
  gender?: string;
  medicalHistory?: string;
  knownAllergies?: string;
  chiefComplaint?: string;
  clinicalFindings?: string;
  diagnosis?: string;
  plannedTreatment?: string;
  currentMedicines?: string[];
  preferredModel?: string;
}

export interface DeidentifiedNotesInput {
  naturalLanguageNotes: string;
  age?: string;
  gender?: string;
  medicalHistory?: string;
  knownAllergies?: string;
  preferredModel?: string;
}

export interface DeidentifiedPostOpInput {
  treatments: Array<{
    treatmentName: string;
    toothNumbers: string[];
    status: 'Advised' | 'Done';
    category: string;
    baselineInstructions: string[];
  }>;
  age?: string;
  gender?: string;
  medicalHistory?: string;
  knownAllergies?: string;
  diagnosis?: string;
  preferredModel?: string;
}

export interface AiDentalProvider {
  readonly id: string;
  getStatus(): AiStatusResponse;
  suggestClinicalCare(input: DeidentifiedClinicalInput): Promise<AiDentalSuggestionsResponse>;
  organizeClinicalNotes(input: DeidentifiedNotesInput): Promise<AiOrganizedNotesResponse>;
  personalizePostOpInstructions(
    input: DeidentifiedPostOpInput
  ): Promise<AiPostOpPersonalizeResponse>;
}

const ALLOWED_FREE_TIER_MODELS = new Set<SupportedAiModel>([
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
]);

function resolveSafeModel(requested?: string): SupportedAiModel {
  if (requested && ALLOWED_FREE_TIER_MODELS.has(requested as SupportedAiModel)) {
    return requested as SupportedAiModel;
  }
  return 'gemini-4-hydrogen';
}

function clampText(val: unknown, maxLen = 1500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizeArray(val: unknown, maxItems = 8): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => (typeof item === 'string' ? item.trim().slice(0, 300) : ''))
    .filter(Boolean)
    .slice(0, maxItems);
}

export class AiProviderError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function mapGeminiError(err: any): AiProviderError {
  const status = Number(err?.status || err?.code || 502);
  const msg = String(err?.message || '');
  const upper = msg.toUpperCase();

  if (status === 429 || upper.includes('RESOURCE_EXHAUSTED') || upper.includes('QUOTA')) {
    return new AiProviderError(
      'Free-tier AI quota or rate limit was reached. Please wait a moment and try again, or continue using the manual prescription workflow.',
      429,
      'AI_QUOTA_EXCEEDED'
    );
  }
  if (
    status === 403 ||
    upper.includes('PERMISSION_DENIED') ||
    upper.includes('API_KEY_INVALID') ||
    upper.includes('API KEY')
  ) {
    return new AiProviderError(
      'AI provider rejected the configured API key. Please check GEMINI_API_KEY in Settings > Secrets, or continue manually.',
      502,
      'AI_AUTH_ERROR'
    );
  }
  if (status === 404 || upper.includes('NOT_FOUND')) {
    return new AiProviderError(
      'Selected AI model was unavailable on the provider endpoint. Try switching models in Settings > AI Assistant.',
      502,
      'AI_MODEL_NOT_FOUND'
    );
  }

  return new AiProviderError(
    'Unable to get AI suggestions right now. You can retry or complete the prescription manually.',
    502,
    'AI_UPSTREAM_ERROR'
  );
}

const CLINICAL_ASSIST_SYSTEM_INSTRUCTION = [
  'You are an evidence-oriented Dental Clinical Decision Support Assistant assisting a qualified treating dentist.',
  'CRITICAL SAFETY RULES:',
  '1. You are strictly an assistant — NEVER act as an autonomous prescriber or diagnose definitively.',
  '2. Never invent obscure drug names, unverified brand names, or exact regimens when patient context is missing. If brand names are not universally certain or country-specific, return an empty array for commonBrandNames.',
  '3. Never automatically prescribe antibiotics or analgesics; frame every item strictly as a candidate suggestion for the dentist to verify, edit, or reject.',
  '4. Explicitly highlight missing information (such as missing patient age, unrecorded allergies, missing renal/hepatic/pregnancy status) inside safetyWarnings and informationGaps.',
  '5. Never claim that your drug interaction or contraindication check is complete or clinically validated.',
  '6. Keep responses concise, structured, and clinically grounded in standard dentistry.',
].join('\n');

const ORGANIZE_NOTES_SYSTEM_INSTRUCTION = [
  'You organize a dentist’s natural-language clinical notes into structured dental documentation fields.',
  'CRITICAL SAFETY RULES:',
  '1. Strictly preserve the dentist’s original clinical meaning. Do NOT invent clinical findings, confirmed diagnoses, or medications that the dentist did not mention or clearly indicate.',
  '2. If a field (such as diagnosis or treatmentPlan) is not mentioned in the notes, leave it empty or prefix with "Consider / Pending dentist confirmation:" if only symptoms were given.',
  '3. Any medication mentioned in the notes must be placed into suggestedMedications with explicit fields and a needsDentistReviewReason reminding the dentist to confirm strength, frequency, and allergies.',
  '4. List any unclear abbreviations or missing details in ambiguitiesOrMissingDetails.',
].join('\n');

const SUGGESTIONS_JSON_SCHEMA = {
  type: 'object',
  properties: {
    safetyWarnings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          severity: { type: 'string', enum: ['info', 'warning', 'critical'] },
          title: { type: 'string' },
          detail: { type: 'string' },
          missingInfoNotice: { type: 'string' },
        },
        required: ['severity', 'title', 'detail'],
      },
    },
    medicineSuggestions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          medicineName: { type: 'string' },
          genericName: { type: 'string' },
          commonBrandNames: { type: 'array', items: { type: 'string' } },
          drugCategory: { type: 'string' },
          suggestedDosageGuidance: { type: 'string' },
          clinicalReason: { type: 'string' },
          contraindications: { type: 'string' },
          allergyWarnings: { type: 'string' },
          interactionWarnings: { type: 'string' },
          informationGaps: { type: 'string' },
        },
        required: [
          'medicineName',
          'genericName',
          'commonBrandNames',
          'drugCategory',
          'suggestedDosageGuidance',
          'clinicalReason',
          'contraindications',
          'allergyWarnings',
          'interactionWarnings',
          'informationGaps',
        ],
      },
    },
    clinicalConsiderations: {
      type: 'object',
      properties: {
        possibleConsiderations: { type: 'array', items: { type: 'string' } },
        relevantInvestigations: { type: 'array', items: { type: 'string' } },
        xrayConsiderations: { type: 'array', items: { type: 'string' } },
        treatmentOptions: { type: 'array', items: { type: 'string' } },
        followUpRecommendations: { type: 'array', items: { type: 'string' } },
        patientEducationAdvice: { type: 'array', items: { type: 'string' } },
      },
      required: [
        'possibleConsiderations',
        'relevantInvestigations',
        'xrayConsiderations',
        'treatmentOptions',
        'followUpRecommendations',
        'patientEducationAdvice',
      ],
    },
    verificationNotice: { type: 'string' },
  },
  required: ['safetyWarnings', 'medicineSuggestions', 'clinicalConsiderations', 'verificationNotice'],
};

const ORGANIZE_NOTES_JSON_SCHEMA = {
  type: 'object',
  properties: {
    chiefComplaint: { type: 'string' },
    clinicalFindings: { type: 'string' },
    diagnosis: { type: 'string' },
    treatmentPlan: { type: 'string' },
    suggestedMedications: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          strength: { type: 'string' },
          dosage: { type: 'string' },
          route: { type: 'string' },
          frequency: { type: 'string' },
          duration: { type: 'string' },
          quantity: { type: 'string' },
          instructions: { type: 'string' },
          needsDentistReviewReason: { type: 'string' },
        },
        required: [
          'name',
          'strength',
          'dosage',
          'route',
          'frequency',
          'duration',
          'quantity',
          'instructions',
          'needsDentistReviewReason',
        ],
      },
    },
    patientAdvice: { type: 'string' },
    followUpInstructions: { type: 'string' },
    ambiguitiesOrMissingDetails: { type: 'array', items: { type: 'string' } },
    verificationNotice: { type: 'string' },
  },
  required: [
    'chiefComplaint',
    'clinicalFindings',
    'diagnosis',
    'treatmentPlan',
    'suggestedMedications',
    'patientAdvice',
    'followUpInstructions',
    'ambiguitiesOrMissingDetails',
    'verificationNotice',
  ],
};

const POST_OP_SYSTEM_INSTRUCTION = [
  'You are a patient-communication dental assistant helping a qualified dentist draft clear, plain-language post-operative instructions.',
  'CRITICAL SAFETY RULES:',
  '1. Personalize tone and clarity from the provided baseline clinically reviewed instructions and de-identified procedure/tooth context.',
  '2. AVOID CONTRADICTORY ADVICE when multiple treatments are performed together (for example: if Extraction or Implant is combined with Filling or Crown, prioritize surgical soft-diet/no-spitting/no-straw rules rather than saying "chew normally").',
  '3. NEVER invent new medication names, dosages, or unverified clinical claims.',
  '4. Write clear, patient-friendly bullet instructions grouped strictly under the exact treatmentLabel/category provided.',
  '5. Always include an explicit verificationNotice stating that AI-generated wording is not clinically validated and requires dentist review and approval before sharing with the patient.',
].join('\n');

const POST_OP_JSON_SCHEMA = {
  type: 'object',
  properties: {
    groups: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          treatmentLabel: { type: 'string' },
          category: { type: 'string' },
          instructions: { type: 'array', items: { type: 'string' } },
        },
        required: ['treatmentLabel', 'category', 'instructions'],
      },
    },
    conflictResolutionNotes: { type: 'array', items: { type: 'string' } },
    verificationNotice: { type: 'string' },
  },
  required: ['groups', 'conflictResolutionNotes', 'verificationNotice'],
};

class GeminiDentalProvider implements AiDentalProvider {
  readonly id = 'gemini';

  private getClient(): GoogleGenAI {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      throw new AiProviderError(
        'AI Dental Assistant is not configured on this server (missing GEMINI_API_KEY in Settings > Secrets). The rest of DentFlow PMS and manual prescriptions continue to work normally.',
        503,
        'AI_NOT_CONFIGURED'
      );
    }
    return new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }

  getStatus(): AiStatusResponse {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    const configured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
    return {
      configured,
      provider: this.id,
      defaultModel: 'gemini-4-hydrogen',
      availableModels: [
        {
          id: 'gemini-4-hydrogen',
          label: 'Gemini 4 Hydrogen (Default Free-Tier)',
          note: 'Balanced dental clinical reasoning; subject to free-tier quotas.',
        },
        {
          id: 'gemini-3.5-flash-lite',
          label: 'Gemini 3.5 Flash Lite',
          note: 'Lightweight fast clinical formatting & note structuring.',
        },
      ],
    };
  }

  async suggestClinicalCare(
    input: DeidentifiedClinicalInput
  ): Promise<AiDentalSuggestionsResponse> {
    const ai = this.getClient();
    const model = resolveSafeModel(input.preferredModel);

    // Strictly de-identified clinical prompt only (never includes name, phone, email, ID, address)
    const promptPayload = {
      age: clampText(input.age, 20) || 'Not provided',
      gender: clampText(input.gender, 20) || 'Not provided',
      medicalHistory: clampText(input.medicalHistory, 800) || 'Not recorded',
      knownAllergies: clampText(input.knownAllergies, 500) || 'Not recorded',
      chiefComplaint: clampText(input.chiefComplaint, 800) || 'Not provided',
      clinicalFindings: clampText(input.clinicalFindings, 1000) || 'Not provided',
      workingDiagnosis: clampText(input.diagnosis, 600) || 'Not provided',
      plannedTreatment: clampText(input.plannedTreatment, 800) || 'Not provided',
      currentDraftMedicines: sanitizeArray(input.currentMedicines, 15),
    };

    try {
      const interaction = await ai.interactions.create({
        model,
        system_instruction: CLINICAL_ASSIST_SYSTEM_INSTRUCTION,
        input: [
          'Review this de-identified dental clinical case and provide candidate medication considerations, safety warnings, and clinical considerations for the treating dentist to review:',
          JSON.stringify(promptPayload, null, 2),
        ].join('\n\n'),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: SUGGESTIONS_JSON_SCHEMA,
        },
      });

      const rawText = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(rawText) as any;

      const safetyWarnings: AiSafetyWarning[] = Array.isArray(parsed.safetyWarnings)
        ? parsed.safetyWarnings
            .filter((w: any) => w && typeof w.title === 'string')
            .map((w: any) => ({
              severity:
                w.severity === 'critical' || w.severity === 'warning' || w.severity === 'info'
                  ? w.severity
                  : 'warning',
              title: String(w.title).slice(0, 180),
              detail: String(w.detail || '').slice(0, 600),
              missingInfoNotice: w.missingInfoNotice
                ? String(w.missingInfoNotice).slice(0, 300)
                : undefined,
            }))
        : [];

      const medicineSuggestions: AiMedicineSuggestion[] = Array.isArray(parsed.medicineSuggestions)
        ? parsed.medicineSuggestions
            .filter((m: any) => m && typeof m.medicineName === 'string' && m.medicineName.trim())
            .slice(0, 8)
            .map((m: any, idx: number) => ({
              id: `ai-med-${Date.now()}-${idx}`,
              medicineName: String(m.medicineName).trim().slice(0, 140),
              genericName: String(m.genericName || m.medicineName).trim().slice(0, 140),
              commonBrandNames: sanitizeArray(m.commonBrandNames, 4),
              drugCategory: String(m.drugCategory || 'Dental Medication').trim().slice(0, 100),
              suggestedDosageGuidance: String(
                m.suggestedDosageGuidance || 'Dentist to determine exact strength, frequency & duration'
              )
                .trim()
                .slice(0, 240),
              clinicalReason: String(m.clinicalReason || '').trim().slice(0, 400),
              contraindications: String(
                m.contraindications || 'Verify contraindications against full medical history.'
              )
                .trim()
                .slice(0, 400),
              allergyWarnings: String(
                m.allergyWarnings || 'Verify patient drug allergies before prescribing.'
              )
                .trim()
                .slice(0, 400),
              interactionWarnings: String(
                m.interactionWarnings || 'Verify concurrent medications; AI check is not exhaustive.'
              )
                .trim()
                .slice(0, 400),
              informationGaps: String(
                m.informationGaps || 'Confirm patient age, weight, renal/hepatic status, and allergies.'
              )
                .trim()
                .slice(0, 400),
            }))
        : [];

      const ccRaw = parsed.clinicalConsiderations || {};
      const clinicalConsiderations: AiClinicalConsiderations = {
        possibleConsiderations: sanitizeArray(ccRaw.possibleConsiderations, 6),
        relevantInvestigations: sanitizeArray(ccRaw.relevantInvestigations, 6),
        xrayConsiderations: sanitizeArray(ccRaw.xrayConsiderations, 5),
        treatmentOptions: sanitizeArray(ccRaw.treatmentOptions, 6),
        followUpRecommendations: sanitizeArray(ccRaw.followUpRecommendations, 5),
        patientEducationAdvice: sanitizeArray(ccRaw.patientEducationAdvice, 6),
      };

      return {
        provider: this.id,
        model,
        safetyWarnings,
        medicineSuggestions,
        clinicalConsiderations,
        verificationNotice:
          String(parsed.verificationNotice || '').trim() ||
          'Decision-support suggestions only. Not a complete or clinically validated safety check. The treating dentist must verify every diagnosis, allergy, dosage, and interaction before prescribing.',
      };
    } catch (err: any) {
      if (err instanceof AiProviderError) throw err;
      throw mapGeminiError(err);
    }
  }

  async organizeClinicalNotes(
    input: DeidentifiedNotesInput
  ): Promise<AiOrganizedNotesResponse> {
    const ai = this.getClient();
    const model = resolveSafeModel(input.preferredModel);
    const notes = clampText(input.naturalLanguageNotes, 3000);

    if (!notes) {
      throw new AiProviderError('Please enter clinical notes to organize.', 400, 'EMPTY_NOTES');
    }

    const promptPayload = {
      age: clampText(input.age, 20) || 'Not provided',
      gender: clampText(input.gender, 20) || 'Not provided',
      medicalHistory: clampText(input.medicalHistory, 800) || 'Not recorded',
      knownAllergies: clampText(input.knownAllergies, 500) || 'Not recorded',
      naturalLanguageClinicalNotes: notes,
    };

    try {
      const interaction = await ai.interactions.create({
        model,
        system_instruction: ORGANIZE_NOTES_SYSTEM_INSTRUCTION,
        input: [
          'Organize these dentist clinical notes into structured prescription draft sections while strictly preserving original meaning and flagging any missing information:',
          JSON.stringify(promptPayload, null, 2),
        ].join('\n\n'),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: ORGANIZE_NOTES_JSON_SCHEMA,
        },
      });

      const rawText = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(rawText) as any;

      const suggestedMedications: AiOrganizedMedicationDraft[] = Array.isArray(
        parsed.suggestedMedications
      )
        ? parsed.suggestedMedications
            .filter((m: any) => m && typeof m.name === 'string' && m.name.trim())
            .slice(0, 10)
            .map((m: any, idx: number) => ({
              id: `ai-org-med-${Date.now()}-${idx}`,
              name: String(m.name).trim().slice(0, 140),
              strength: String(m.strength || '').trim().slice(0, 60),
              dosage: String(m.dosage || '').trim().slice(0, 60),
              route: String(m.route || 'Oral').trim().slice(0, 50),
              frequency: String(m.frequency || '').trim().slice(0, 80),
              duration: String(m.duration || '').trim().slice(0, 60),
              quantity: String(m.quantity || '').trim().slice(0, 40),
              instructions: String(m.instructions || '').trim().slice(0, 200),
              needsDentistReviewReason: String(
                m.needsDentistReviewReason ||
                  'Dentist must verify exact strength, dose, frequency, and allergies before adding.'
              )
                .trim()
                .slice(0, 240),
            }))
        : [];

      return {
        provider: this.id,
        model,
        chiefComplaint: clampText(parsed.chiefComplaint, 800),
        clinicalFindings: clampText(parsed.clinicalFindings, 1200),
        diagnosis: clampText(parsed.diagnosis, 600),
        treatmentPlan: clampText(parsed.treatmentPlan, 1000),
        suggestedMedications,
        patientAdvice: clampText(parsed.patientAdvice, 1000),
        followUpInstructions: clampText(parsed.followUpInstructions, 600),
        ambiguitiesOrMissingDetails: sanitizeArray(parsed.ambiguitiesOrMissingDetails, 8),
        verificationNotice:
          String(parsed.verificationNotice || '').trim() ||
          'Draft organized from your notes. Dentist review and explicit approval are required before saving or generating a PDF prescription.',
      };
    } catch (err: any) {
      if (err instanceof AiProviderError) throw err;
      throw mapGeminiError(err);
    }
  }

  async personalizePostOpInstructions(
    input: DeidentifiedPostOpInput
  ): Promise<AiPostOpPersonalizeResponse> {
    const ai = this.getClient();
    const model = resolveSafeModel(input.preferredModel);
    const cleanedTreatments = (input.treatments || [])
      .filter((t) => t && typeof t.treatmentName === 'string' && t.treatmentName.trim())
      .slice(0, 12);

    if (cleanedTreatments.length === 0) {
      throw new AiProviderError(
        'Please add at least one treatment procedure before personalizing post-operative instructions.',
        400,
        'MISSING_TREATMENTS'
      );
    }

    const promptPayload = {
      age: clampText(input.age, 20) || 'Not provided',
      gender: clampText(input.gender, 20) || 'Not provided',
      medicalHistory: clampText(input.medicalHistory, 600) || 'Not recorded',
      knownAllergies: clampText(input.knownAllergies, 400) || 'Not recorded',
      diagnosis: clampText(input.diagnosis, 500) || 'Not provided',
      procedures: cleanedTreatments.map((t) => ({
        treatmentLabel:
          t.toothNumbers.length > 0
            ? `${clampText(t.treatmentName, 120)} (Tooth ${t.toothNumbers.join(', ')})`
            : clampText(t.treatmentName, 120),
        category: clampText(t.category, 80),
        status: t.status === 'Done' ? 'Done' : 'Advised',
        baselineInstructions: sanitizeArray(t.baselineInstructions, 8),
      })),
    };

    try {
      const interaction = await ai.interactions.create({
        model,
        system_instruction: POST_OP_SYSTEM_INSTRUCTION,
        input: [
          'Personalize and harmonize these post-operative dental care instructions for patient readability while keeping every safety precaution accurate and eliminating contradictions across procedures:',
          JSON.stringify(promptPayload, null, 2),
        ].join('\n\n'),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: POST_OP_JSON_SCHEMA,
        },
      });

      const rawText = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(rawText) as any;

      const groups = Array.isArray(parsed.groups)
        ? parsed.groups
            .filter((g: any) => g && typeof g.treatmentLabel === 'string')
            .slice(0, 12)
            .map((g: any) => ({
              treatmentLabel: clampText(g.treatmentLabel, 180),
              category: clampText(g.category, 80) || 'Other dental procedures',
              instructions: sanitizeArray(g.instructions, 10),
            }))
            .filter((g: { instructions: string[] }) => g.instructions.length > 0)
        : [];

      return {
        provider: this.id,
        model,
        groups,
        conflictResolutionNotes: sanitizeArray(parsed.conflictResolutionNotes, 6),
        verificationNotice:
          clampText(parsed.verificationNotice, 400) ||
          'AI-personalized post-operative wording is not clinically validated. Treating dentist review and explicit approval are required before inclusion in the prescription PDF or sharing.',
      };
    } catch (err: any) {
      if (err instanceof AiProviderError) throw err;
      throw mapGeminiError(err);
    }
  }
}

export function getAiDentalProvider(providerName = 'gemini'): AiDentalProvider {
  // Modular factory so additional free/local providers can be registered cleanly later
  switch (providerName) {
    case 'gemini':
    default:
      return new GeminiDentalProvider();
  }
}
