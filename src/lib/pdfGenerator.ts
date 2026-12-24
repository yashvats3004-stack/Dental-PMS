import type { jsPDF as JsPDFClass } from 'jspdf';
import { parsePostOpInstructionString } from './dentalPostOpTemplates';
import { formatDisplayDate } from './utils';
import type {
  BillingRecord,
  ClinicSettings,
  PaymentRecord,
  PrescriptionRecord,
} from '../types/pms';

type JsPDFDoc = InstanceType<typeof JsPDFClass>;

let jsPdfCtorPromise: Promise<typeof JsPDFClass> | null = null;

async function getJsPDF(): Promise<typeof JsPDFClass> {
  if (!jsPdfCtorPromise) {
    jsPdfCtorPromise = import('jspdf').then((mod) => mod.jsPDF);
  }
  return jsPdfCtorPromise;
}

const MAX_PDF_CACHE_ENTRIES = 6;
const pdfBlobCache = new Map<string, { blob: Blob; filename: string }>();

function readCachedPdf(key: string): { file: File; filename: string } | null {
  const entry = pdfBlobCache.get(key);
  if (!entry) return null;
  pdfBlobCache.delete(key);
  pdfBlobCache.set(key, entry);
  return {
    file: new File([entry.blob], entry.filename, { type: 'application/pdf' }),
    filename: entry.filename,
  };
}

function writeCachedPdf(key: string, blob: Blob, filename: string): void {
  if (pdfBlobCache.has(key)) pdfBlobCache.delete(key);
  pdfBlobCache.set(key, { blob, filename });
  if (pdfBlobCache.size > MAX_PDF_CACHE_ENTRIES) {
    const oldestKey = pdfBlobCache.keys().next().value;
    if (oldestKey) pdfBlobCache.delete(oldestKey);
  }
}

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 14;
const CONTENT_W = PAGE_W - MARGIN * 2; // 182mm
const BOTTOM_LIMIT = PAGE_H - 18;

function pdfCurrency(amount: number, rawSymbol?: string): string {
  const sym = rawSymbol === '₹' || !rawSymbol ? 'Rs. ' : `${rawSymbol} `;
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${sym}${safe.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function safeFilePart(value: string): string {
  return (value || 'document')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
}

function detectImageFormat(dataUrl: string): 'PNG' | 'JPEG' | 'WEBP' {
  if (/^data:image\/jpe?g/i.test(dataUrl)) return 'JPEG';
  if (/^data:image\/webp/i.test(dataUrl)) return 'WEBP';
  return 'PNG';
}

function addImageSafely(
  doc: JsPDFDoc,
  dataUrl: string | undefined,
  x: number,
  y: number,
  w: number,
  h: number
): boolean {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return false;
  try {
    doc.addImage(dataUrl, detectImageFormat(dataUrl), x, y, w, h, undefined, 'FAST');
    return true;
  } catch {
    return false;
  }
}

function ensureSpace(doc: JsPDFDoc, y: number, needed: number): number {
  if (y + needed > BOTTOM_LIMIT) {
    doc.addPage();
    return MARGIN + 4;
  }
  return y;
}

function drawClinicHeader(
  doc: JsPDFDoc,
  settings: ClinicSettings,
  documentBadge: string,
  metaRight: string[]
): number {
  let y = MARGIN;
  const hasLogo = addImageSafely(doc, settings.logoDataUrl, MARGIN, y, 16, 16);
  const textX = hasLogo ? MARGIN + 20 : MARGIN;
  const maxClinicTitleW = CONTENT_W - (hasLogo ? 20 : 0) - 56;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(settings.clinicName || 'Dental Clinic', maxClinicTitleW);
  doc.text(titleLines, textX, y + 5);

  let leftY = y + 5 + titleLines.length * 5.2;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);

  if (settings.address) {
    const addrLines = doc.splitTextToSize(settings.address, maxClinicTitleW);
    doc.text(addrLines, textX, leftY);
    leftY += addrLines.length * 3.8;
  }

  const contacts = [
    settings.clinicPhone || settings.whatsappNumber
      ? `Ph: ${settings.clinicPhone || settings.whatsappNumber}`
      : '',
    settings.clinicEmail ? `Email: ${settings.clinicEmail}` : '',
  ]
    .filter(Boolean)
    .join('  |  ');
  if (contacts) {
    doc.text(contacts, textX, leftY);
    leftY += 4;
  }

  if (settings.workingDays || settings.openingTime) {
    const timing = [
      settings.workingDays,
      settings.openingTime && settings.closingTime
        ? `${settings.openingTime} - ${settings.closingTime}`
        : '',
    ]
      .filter(Boolean)
      .join(' · ');
    if (timing) {
      doc.text(timing, textX, leftY);
      leftY += 4;
    }
  }

  if (settings.gstEnabled && settings.gstNumber) {
    doc.text(`GSTIN: ${settings.gstNumber}`, textX, leftY);
    leftY += 4;
  }

  // Right-side document badge & IDs
  doc.setFillColor(13, 148, 136);
  doc.roundedRect(PAGE_W - MARGIN - 50, y, 50, 7.5, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text(documentBadge, PAGE_W - MARGIN - 25, y + 5.2, { align: 'center' });

  let rightY = y + 12;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  for (const line of metaRight) {
    doc.text(line, PAGE_W - MARGIN, rightY, { align: 'right' });
    rightY += 4.2;
  }

  y = Math.max(leftY, rightY, y + 18) + 2;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.4);
  doc.line(MARGIN, y, PAGE_W - MARGIN, y);
  return y + 5;
}

function drawDoctorSignatureFooter(
  doc: JsPDFDoc,
  yStart: number,
  info: {
    doctorName: string;
    qualifications?: string;
    mrn?: string;
    authority?: string;
    signatureDataUrl?: string;
    footerNote?: string;
  }
): void {
  let y = ensureSpace(doc, yStart + 6, 36);

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, y, PAGE_W - MARGIN, y);
  y += 5;

  if (info.footerNote) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    const noteLines = doc.splitTextToSize(info.footerNote, 96);
    doc.text(noteLines, MARGIN, y + 4);
  }

  const sigRightX = PAGE_W - MARGIN;
  const sigBoxX = sigRightX - 44;
  const hasSig = addImageSafely(doc, info.signatureDataUrl, sigBoxX, y, 44, 15);
  let textY = hasSig ? y + 18 : y + 10;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(info.doctorName || 'Attending Dentist', sigRightX, textY, { align: 'right' });
  textY += 4.2;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  if (info.qualifications) {
    doc.text(info.qualifications, sigRightX, textY, { align: 'right' });
    textY += 3.8;
  }
  const regParts = [
    info.mrn ? `Reg No: ${info.mrn}` : '',
    info.authority || '',
  ]
    .filter(Boolean)
    .join(' · ');
  if (regParts) {
    doc.text(regParts, sigRightX, textY, { align: 'right' });
  }
}

async function createPrescriptionPdfDocument(
  rx: PrescriptionRecord,
  settings: ClinicSettings
): Promise<{ doc: JsPDFDoc; filename: string }> {
  const JsPDF = await getJsPDF();
  const doc = new JsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const metaRight = [
    `Rx ID: ${rx.id}`,
    `Date: ${formatDisplayDate(rx.prescriptionDate)}`,
    `Version: v${rx.version || 1}`,
    ...(rx.appointmentId ? [`Appt: ${rx.appointmentId}`] : []),
  ];

  // 1. Clinic Header & Doctor Details
  let y = drawClinicHeader(doc, settings, 'PRESCRIPTION', metaRight);

  const docName = rx.doctorName || settings.ownerName;
  const docQual = rx.doctorQualifications || settings.qualifications;
  const docMrn = rx.doctorMrn || settings.mrn;
  const docAuth = rx.doctorAuthority || settings.registrationAuthority;
  if (docName) {
    const docSub = [docQual, docMrn ? `Reg No: ${docMrn}` : '', docAuth].filter(Boolean).join(' · ');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(15, 118, 110);
    doc.text(
      `Treating Doctor: ${docName}${docSub ? ` (${docSub})` : ''}`,
      MARGIN,
      y
    );
    y += 5;
  }

  // 2. Patient Details Band
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(MARGIN, y, CONTENT_W, 18, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Patient: ${rx.patientName || rx.patientId}`, MARGIN + 4, y + 6.5);

  const ageGender = [
    rx.patientAge ? `Age: ${rx.patientAge}` : '',
    rx.patientGender ? `Gender: ${rx.patientGender}` : '',
  ]
    .filter(Boolean)
    .join('  |  ');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  if (ageGender) {
    doc.text(ageGender, PAGE_W - MARGIN - 4, y + 6.5, { align: 'right' });
  }

  doc.text(
    `Patient ID: ${rx.patientId}${rx.patientPhone ? `   |   Phone: ${rx.patientPhone}` : ''}`,
    MARGIN + 4,
    y + 13
  );
  y += 23;

  // 3. Chief Complaint, 4. Clinical Findings, 5. Diagnosis (+ Relevant Medical History & Investigations)
  const clinicalBlocks: Array<[string, string]> = [
    ['Chief Complaint', rx.chiefComplaint],
    ['Clinical Findings', rx.clinicalFindings],
    ['Diagnosis', rx.diagnosis],
    ['Relevant Medical History', rx.medicalHistory],
    ['Investigation / X-ray Advice', rx.investigationAdvice],
  ];

  for (const [label, value] of clinicalBlocks) {
    if (!value?.trim()) continue;
    const lines = doc.splitTextToSize(value.trim(), CONTENT_W - 4);
    const blockH = 5 + lines.length * 4.2 + 2.8;
    y = ensureSpace(doc, y, blockH);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(13, 148, 136);
    doc.text(label.toUpperCase(), MARGIN, y);
    y += 4.2;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text(lines, MARGIN + 2, y);
    y += lines.length * 4.2 + 2.8;
  }

  // 6, 7, 8. Treatment Plan / Procedures, Tooth Numbers, Charges & Status
  const treatmentItems = Array.isArray(rx.treatmentItems)
    ? rx.treatmentItems.filter((t) => t.treatmentName && t.treatmentName.trim())
    : [];

  if (treatmentItems.length > 0 || rx.treatmentPlan?.trim()) {
    y = ensureSpace(doc, y, 22);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Treatment Plan / Procedures', MARGIN, y);
    y += 4.8;

    if (treatmentItems.length > 0) {
      const hasAnyTeeth = treatmentItems.some(
        (t) => Array.isArray(t.toothNumbers) && t.toothNumbers.length > 0
      );
      const hasAnyNotes = treatmentItems.some(
        (t) => typeof t.notes === 'string' && t.notes.trim().length > 0
      );

      type TColKey = 'treatment' | 'tooth' | 'charges' | 'status' | 'notes';
      const cols: Array<{ key: TColKey; header: string; width: number }> = [
        {
          key: 'treatment',
          header: 'Treatment / Procedure',
          width:
            (hasAnyTeeth ? 0 : 24) +
            (hasAnyNotes ? 0 : 34) +
            75,
        },
        ...(hasAnyTeeth ? [{ key: 'tooth' as TColKey, header: 'Tooth (FDI)', width: 24 }] : []),
        { key: 'charges', header: 'Charges', width: 25 },
        { key: 'status', header: 'Status', width: 24 },
        ...(hasAnyNotes ? [{ key: 'notes' as TColKey, header: 'Additional Notes', width: 34 }] : []),
      ]; // sum is always 182mm (CONTENT_W)

      const drawTreatmentHeader = (currY: number) => {
        doc.setFillColor(240, 253, 250);
        doc.setDrawColor(153, 246, 228);
        doc.rect(MARGIN, currY, CONTENT_W, 7.5, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.8);
        doc.setTextColor(15, 118, 110);
        let cx = MARGIN + 2;
        cols.forEach((col) => {
          doc.text(col.header, cx, currY + 5);
          cx += col.width;
        });
        return currY + 7.5;
      };

      y = drawTreatmentHeader(y);

      let totalTreatmentCharges = 0;
      treatmentItems.forEach((item) => {
        const chargeNum = Number.isFinite(Number(item.charges)) ? Number(item.charges) : 0;
        totalTreatmentCharges += chargeNum;
        const statusText =
          item.status === 'Planned' ||
          item.status === 'Advised' ||
          item.status === 'In Progress' ||
          item.status === 'Done'
            ? item.status
            : 'Advised';
        const toothDisplay =
          item.toothNumbers && item.toothNumbers.length > 0 ? item.toothNumbers.join(', ') : '';
        const descText = item.description?.trim()
          ? `${item.treatmentName}\n${item.description.trim()}`
          : item.treatmentName;

        const colTexts = cols.map((col) => {
          switch (col.key) {
            case 'treatment':
              return doc.splitTextToSize(descText, col.width - 3);
            case 'tooth':
              return doc.splitTextToSize(toothDisplay, col.width - 3);
            case 'charges':
              return doc.splitTextToSize(pdfCurrency(chargeNum, settings.currencySymbol), col.width - 3);
            case 'status':
              return doc.splitTextToSize(statusText, col.width - 2);
            case 'notes':
              return doc.splitTextToSize(item.notes?.trim() || '', col.width - 3);
          }
        });

        const maxLines = Math.max(...colTexts.map((arr) => arr.length));
        const rowH = Math.max(8, maxLines * 3.9 + 3.5);

        if (y + rowH > BOTTOM_LIMIT) {
          doc.addPage();
          y = drawTreatmentHeader(MARGIN + 4);
        }

        doc.setDrawColor(226, 232, 240);
        doc.rect(MARGIN, y, CONTENT_W, rowH);
        doc.setFontSize(8);

        let cx = MARGIN + 2;
        cols.forEach((col, cIdx) => {
          const lines = colTexts[cIdx];
          if (col.key === 'treatment' || col.key === 'status') doc.setFont('helvetica', 'bold');
          else doc.setFont('helvetica', 'normal');
          if (col.key === 'status') {
            if (statusText === 'Done') doc.setTextColor(5, 150, 105);
            else if (statusText === 'In Progress') doc.setTextColor(3, 105, 161);
            else if (statusText === 'Planned') doc.setTextColor(71, 85, 105);
            else doc.setTextColor(180, 83, 9);
          } else {
            doc.setTextColor(15, 23, 42);
          }
          if (lines.length > 0 && (lines.length > 1 || lines[0])) {
            doc.text(lines, cx, y + 4.4);
          }
          cx += col.width;
        });
        y += rowH;
      });

      y = ensureSpace(doc, y, 10);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.rect(MARGIN, y, CONTENT_W, 7.5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text('Total Treatment Charges:', MARGIN + 4, y + 5.1);
      doc.text(
        pdfCurrency(totalTreatmentCharges, settings.currencySymbol),
        PAGE_W - MARGIN - 4,
        y + 5.1,
        { align: 'right' }
      );
      y += 12;
    } else if (rx.treatmentPlan?.trim()) {
      const lines = doc.splitTextToSize(rx.treatmentPlan.trim(), CONTENT_W - 4);
      y = ensureSpace(doc, y, lines.length * 4.2 + 4);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(30, 41, 59);
      doc.text(lines, MARGIN + 2, y);
      y += lines.length * 4.2 + 4;
    }
  }

  // 9. Medicine Prescribed
  y = ensureSpace(doc, y, 22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Rx — Medicine Prescribed', MARGIN, y);
  y += 5;

  if (!rx.medicines || rx.medicines.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('No medications prescribed.', MARGIN, y + 3);
    y += 10;
  } else {
    const colWidths = [46, 20, 14, 34, 20, 12, 36]; // sum = 182mm
    const headers = ['Medicine & Strength', 'Dosage', 'Route', 'Frequency', 'Duration', 'Qty', 'Food / Instructions'];

    const drawRxTableHeader = (currY: number) => {
      doc.setFillColor(241, 245, 249);
      doc.setDrawColor(203, 213, 225);
      doc.rect(MARGIN, currY, CONTENT_W, 7.5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(51, 65, 85);
      let cx = MARGIN + 2;
      headers.forEach((h, idx) => {
        doc.text(h, cx, currY + 5);
        cx += colWidths[idx];
      });
      return currY + 7.5;
    };

    y = drawRxTableHeader(y);

    rx.medicines.forEach((med, idx) => {
      const medTitle = `${idx + 1}. ${med.name}${med.strength ? ` (${med.strength})` : ''}`;
      const colTexts = [
        doc.splitTextToSize(medTitle, colWidths[0] - 3),
        doc.splitTextToSize(med.dosage || '—', colWidths[1] - 3),
        doc.splitTextToSize(med.route || 'Oral', colWidths[2] - 3),
        doc.splitTextToSize(med.frequency || '—', colWidths[3] - 3),
        doc.splitTextToSize(med.duration || '—', colWidths[4] - 3),
        doc.splitTextToSize(med.quantity || '—', colWidths[5] - 3),
        doc.splitTextToSize(med.instructions || '—', colWidths[6] - 3),
      ];
      const maxLines = Math.max(...colTexts.map((arr) => arr.length));
      const rowH = Math.max(8, maxLines * 3.9 + 3.5);

      if (y + rowH > BOTTOM_LIMIT) {
        doc.addPage();
        y = drawRxTableHeader(MARGIN + 4);
      }

      doc.setDrawColor(226, 232, 240);
      doc.rect(MARGIN, y, CONTENT_W, rowH);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);

      let cx = MARGIN + 2;
      colTexts.forEach((lines, cIdx) => {
        if (cIdx === 0) doc.setFont('helvetica', 'bold');
        else doc.setFont('helvetica', 'normal');
        doc.text(lines, cx, y + 4.5);
        cx += colWidths[cIdx];
      });
      y += rowH;
    });
    y += 5;
  }

  // 10. POST-OPERATIVE INSTRUCTIONS (only approved, included groups + optional legacy notes)
  const approvedPostOpGroups = Array.isArray(rx.postOpInstructions)
    ? rx.postOpInstructions.filter(
        (g) =>
          g.approved &&
          !g.excludedFromPrescription &&
          Array.isArray(g.instructions) &&
          g.instructions.some((s) => s && s.trim().length > 0)
      )
    : [];

  if (
    approvedPostOpGroups.length > 0 ||
    rx.postTreatmentAdvice?.trim() ||
    rx.oralHygieneAdvice?.trim()
  ) {
    y = ensureSpace(doc, y, 18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text('POST-OPERATIVE INSTRUCTIONS', MARGIN, y);
    y += 1.8;
    doc.setDrawColor(13, 148, 136);
    doc.setLineWidth(0.45);
    doc.line(MARGIN, y, MARGIN + 58, y);
    doc.setLineWidth(0.2);
    y += 4.5;

    for (const group of approvedPostOpGroups) {
      y = ensureSpace(doc, y, 14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.2);
      doc.setTextColor(13, 148, 136);
      const groupTitleLines = doc.splitTextToSize(
        group.treatmentLabel || group.category,
        CONTENT_W
      );
      doc.text(groupTitleLines, MARGIN, y);
      y += groupTitleLines.length * 4 + 1.2;

      let itemNumber = 1;
      for (const rawInstr of group.instructions) {
        const trimmed = (rawInstr || '').trim();
        if (!trimmed) continue;
        const parsed = parsePostOpInstructionString(trimmed);
        const prefix = parsed.heading ? `${itemNumber}. ${parsed.heading}: ` : `${itemNumber}. `;
        const fullText = `${prefix}${parsed.text}`;
        const wrappedLines = doc.splitTextToSize(fullText, CONTENT_W - 4);
        const lineH = 3.85;
        const blockH = wrappedLines.length * lineH + 1.8;

        y = ensureSpace(doc, y, blockH);

        if (parsed.heading) {
          // Print bold heading prefix on line 1, wrap remaining text cleanly
          const firstLineFull = wrappedLines[0] || '';
          const boldLen = Math.min(prefix.length, firstLineFull.length);
          const boldPart = firstLineFull.slice(0, boldLen);
          const restFirstLine = firstLineFull.slice(boldLen);

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8.2);
          doc.setTextColor(15, 23, 42);
          doc.text(boldPart, MARGIN + 2, y);

          if (restFirstLine) {
            const boldWidth = doc.getTextWidth(boldPart);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(51, 65, 85);
            doc.text(restFirstLine, MARGIN + 2 + boldWidth, y);
          }

          if (wrappedLines.length > 1) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.2);
            doc.setTextColor(51, 65, 85);
            doc.text(wrappedLines.slice(1), MARGIN + 2, y + lineH);
          }
        } else {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8.2);
          doc.setTextColor(51, 65, 85);
          doc.text(wrappedLines, MARGIN + 2, y);
        }

        y += blockH;
        itemNumber += 1;
      }
      y += 2.6;
    }

    const legacyAdviceBlocks: Array<[string, string]> = [
      ['Additional Post-Treatment Advice', rx.postTreatmentAdvice],
      ['Oral Hygiene Advice', rx.oralHygieneAdvice],
    ];
    for (const [label, value] of legacyAdviceBlocks) {
      if (!value?.trim()) continue;
      const lines = doc.splitTextToSize(value.trim(), CONTENT_W - 4);
      y = ensureSpace(doc, y, 5 + lines.length * 4 + 2.5);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text(`${label}:`, MARGIN, y);
      y += 4.1;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(51, 65, 85);
      doc.text(lines, MARGIN + 2, y);
      y += lines.length * 4 + 2.5;
    }
  }

  // 11. Follow-up Advice
  const followUpBlocks: Array<[string, string]> = [
    ['Follow-up Advice / Recall Date', rx.followUpDate ? formatDisplayDate(rx.followUpDate) : ''],
    ['Additional Instructions', rx.additionalAdvice],
  ];

  for (const [label, value] of followUpBlocks) {
    if (!value?.trim()) continue;
    const lines = doc.splitTextToSize(value.trim(), CONTENT_W - 4);
    const blockH = 5 + lines.length * 4.2 + 2.5;
    y = ensureSpace(doc, y, blockH);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`${label}:`, MARGIN, y);
    y += 4.2;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(51, 65, 85);
    doc.text(lines, MARGIN + 2, y);
    y += lines.length * 4.2 + 2.5;
  }

  // 12. Doctor Signature
  drawDoctorSignatureFooter(doc, y, {
    doctorName: docName,
    qualifications: docQual,
    mrn: docMrn,
    authority: docAuth,
    signatureDataUrl: settings.doctorSignatureDataUrl,
    footerNote: settings.clinicName
      ? `Issued digitally by ${settings.clinicName}.`
      : undefined,
  });

  const filename = `Rx_${rx.id}_${safeFilePart(rx.patientName)}.pdf`;
  return { doc, filename };
}

export async function buildPrescriptionPdfFile(
  rx: PrescriptionRecord,
  settings: ClinicSettings
): Promise<{ file: File; filename: string }> {
  const postOpSig = (rx.postOpInstructions || [])
    .map((g) => `${g.id}:${g.approved ? 1 : 0}:${g.excludedFromPrescription ? 1 : 0}:${(g.instructions || []).length}`)
    .join('|');
  const cacheKey = `rx:${rx.id}:${rx.version || 1}:${rx.updatedAt || ''}:${postOpSig}:${settings.clinicName}:${settings.ownerName}`;
  const cached = readCachedPdf(cacheKey);
  if (cached) return cached;
  const { doc, filename } = await createPrescriptionPdfDocument(rx, settings);
  const blob = doc.output('blob');
  writeCachedPdf(cacheKey, blob, filename);
  return { file: new File([blob], filename, { type: 'application/pdf' }), filename };
}

export async function downloadPrescriptionPdf(
  rx: PrescriptionRecord,
  settings: ClinicSettings
): Promise<void> {
  const { doc, filename } = await createPrescriptionPdfDocument(rx, settings);
  doc.save(filename);
}

async function createInvoicePdfDocument(
  invoice: BillingRecord,
  payments: PaymentRecord[],
  settings: ClinicSettings
): Promise<{ doc: JsPDFDoc; filename: string }> {
  const JsPDF = await getJsPDF();
  const doc = new JsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const sym = settings.currencySymbol;
  const totalPaid = payments.reduce((s, p) => s + p.amount, 0);
  const balance = Math.max(0, invoice.totalAmount - totalPaid);
  const statusText =
    balance <= 0 ? 'PAID' : totalPaid > 0 ? 'PARTIALLY PAID' : 'PENDING';

  const metaRight = [
    `Invoice #: ${invoice.invoiceNumber || invoice.id}`,
    `Date: ${formatDisplayDate(invoice.billingDate)}`,
    `Status: ${statusText}`,
    ...(invoice.appointmentId ? [`Appt: ${invoice.appointmentId}`] : []),
  ];

  let y = drawClinicHeader(doc, settings, 'INVOICE', metaRight);

  // Patient Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(MARGIN, y, CONTENT_W, 18, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Billed To: ${invoice.patientName || invoice.patientId}`, MARGIN + 4, y + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const ageGender = [
    invoice.patientAge ? `Age: ${invoice.patientAge}` : '',
    invoice.patientGender || '',
  ]
    .filter(Boolean)
    .join(' / ');
  if (ageGender) {
    doc.text(ageGender, PAGE_W - MARGIN - 4, y + 6.5, { align: 'right' });
  }
  doc.text(
    `Patient ID: ${invoice.patientId}${invoice.patientPhone ? `   |   Phone: ${invoice.patientPhone}` : ''}`,
    MARGIN + 4,
    y + 13
  );
  y += 24;

  // Items Table
  const colWidths = [74, 16, 28, 22, 16, 26]; // sum = 182
  const headers = ['Treatment / Item', 'Qty', 'Unit Price', 'Discount', 'Tax %', 'Line Total'];

  const drawTableHeader = (currY: number) => {
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.rect(MARGIN, currY, CONTENT_W, 8, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    let cx = MARGIN + 2;
    headers.forEach((h, i) => {
      if (i === 0) doc.text(h, cx, currY + 5.2);
      else doc.text(h, cx + colWidths[i] - 3, currY + 5.2, { align: 'right' });
      cx += colWidths[i];
    });
    return currY + 8;
  };

  y = drawTableHeader(y);

  const lineItems =
    invoice.items && invoice.items.length > 0
      ? invoice.items
      : [
          {
            name: invoice.treatmentName || 'Dental Treatment',
            quantity: 1,
            unitPrice: invoice.totalAmount,
            discount: 0,
            taxRate: 0,
            total: invoice.totalAmount,
          },
        ];

  lineItems.forEach((item) => {
    const baseName = item.name || 'Dental Procedure';
    const tooth = (item.toothNumber || '').trim();
    const displayLabel =
      tooth && !baseName.includes(tooth) ? `${baseName} (Tooth ${tooth})` : baseName;
    const nameLines = doc.splitTextToSize(displayLabel, colWidths[0] - 4);
    const rowH = Math.max(8, nameLines.length * 4 + 3.5);
    if (y + rowH > BOTTOM_LIMIT) {
      doc.addPage();
      y = drawTableHeader(MARGIN + 4);
    }

    doc.setDrawColor(226, 232, 240);
    doc.rect(MARGIN, y, CONTENT_W, rowH);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(15, 23, 42);

    let cx = MARGIN + 2;
    doc.text(nameLines, cx, y + 4.8);
    cx += colWidths[0];

    const numericVals = [
      String(item.quantity || 1),
      pdfCurrency(item.unitPrice || 0, sym),
      pdfCurrency(item.discount || 0, sym),
      `${item.taxRate || 0}%`,
      pdfCurrency(item.total || 0, sym),
    ];
    numericVals.forEach((val, idx) => {
      const colW = colWidths[idx + 1];
      if (idx === numericVals.length - 1) doc.setFont('helvetica', 'bold');
      doc.text(val, cx + colW - 3, y + 4.8, { align: 'right' });
      cx += colW;
    });
    y += rowH;
  });

  y += 6;
  y = ensureSpace(doc, y, 42);

  // Totals Summary Box on Right
  const summaryX = PAGE_W - MARGIN - 78;
  const summaryW = 78;
  const summaryRows: Array<[string, string, boolean?]> = [
    ['Subtotal', pdfCurrency(invoice.subtotal || invoice.totalAmount, sym)],
    ...(invoice.discountAmount > 0
      ? [['Discount', `- ${pdfCurrency(invoice.discountAmount, sym)}`] as [string, string]]
      : []),
    ...(invoice.taxAmount > 0 || (settings.gstEnabled && invoice.taxRate > 0)
      ? [
          [
            `GST / Tax (${invoice.taxRate || 0}%)`,
            pdfCurrency(invoice.taxAmount || 0, sym),
          ] as [string, string],
        ]
      : []),
    ['Grand Total', pdfCurrency(invoice.totalAmount, sym), true],
    ['Amount Paid', pdfCurrency(totalPaid, sym)],
    ['Balance Due', pdfCurrency(balance, sym), true],
  ];

  let sy = y;
  summaryRows.forEach(([label, val, bold]) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 9.5 : 8.5);
    doc.setTextColor(bold ? 15 : 71, bold ? 23 : 85, bold ? 42 : 105);
    doc.text(label, summaryX, sy);
    doc.text(val, summaryX + summaryW, sy, { align: 'right' });
    sy += bold ? 5.8 : 4.8;
  });

  // Payment History on Left if present (deduplicated, showing every transaction exactly once)
  const uniquePayments = payments.filter(
    (p, idx, arr) => p && p.id && arr.findIndex((x) => x.id === p.id) === idx
  );
  if (uniquePayments.length > 0) {
    let py = y;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`Payment Transactions (${uniquePayments.length})`, MARGIN, py);
    py += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    for (const p of uniquePayments) {
      py = ensureSpace(doc, py, 5);
      const modeLabel = p.paymentMode || 'Not Specified';
      doc.text(
        `${formatDisplayDate(p.paymentDate)} · ${modeLabel} · ${pdfCurrency(p.amount, sym)} (${p.id})`,
        MARGIN,
        py
      );
      py += 4;
    }
    y = Math.max(sy, py);
  } else {
    y = sy;
  }

  if (invoice.notes) {
    y += 4;
    y = ensureSpace(doc, y, 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    const notesLines = doc.splitTextToSize(`Notes: ${invoice.notes}`, CONTENT_W);
    doc.text(notesLines, MARGIN, y);
    y += notesLines.length * 4;
  }

  drawDoctorSignatureFooter(doc, y, {
    doctorName: settings.ownerName,
    qualifications: settings.qualifications,
    mrn: settings.mrn,
    authority: settings.registrationAuthority,
    signatureDataUrl: settings.doctorSignatureDataUrl,
    footerNote: settings.invoiceFooterText,
  });

  const filename = `Invoice_${invoice.invoiceNumber || invoice.id}_${safeFilePart(invoice.patientName)}.pdf`;
  return { doc, filename };
}

export async function buildInvoicePdfFile(
  invoice: BillingRecord,
  payments: PaymentRecord[],
  settings: ClinicSettings
): Promise<{ file: File; filename: string }> {
  const paySig = payments.map((p) => `${p.id}:${p.amount}`).join(',');
  const cacheKey = `inv:${invoice.id}:${invoice.updatedAt || ''}:${paySig}:${settings.clinicName}`;
  const cached = readCachedPdf(cacheKey);
  if (cached) return cached;
  const { doc, filename } = await createInvoicePdfDocument(invoice, payments, settings);
  const blob = doc.output('blob');
  writeCachedPdf(cacheKey, blob, filename);
  return { file: new File([blob], filename, { type: 'application/pdf' }), filename };
}

export async function downloadInvoicePdf(
  invoice: BillingRecord,
  payments: PaymentRecord[],
  settings: ClinicSettings
): Promise<void> {
  const { doc, filename } = await createInvoicePdfDocument(invoice, payments, settings);
  doc.save(filename);
}

export async function downloadPaymentReceiptPdf(
  payment: PaymentRecord,
  invoice: BillingRecord,
  totalPaidOnInvoice: number,
  settings: ClinicSettings
): Promise<void> {
  await downloadStandaloneReceiptPdf({
    receiptId: payment.id,
    referenceLabel: 'Invoice #',
    referenceValue: invoice.invoiceNumber || invoice.id,
    patientName: invoice.patientName || payment.patientName,
    patientId: invoice.patientId || payment.patientId,
    patientPhone: invoice.patientPhone || '',
    treatmentLabel: invoice.treatmentName || payment.treatmentName || 'Dental Treatment',
    amountReceived: payment.amount,
    paymentDate: payment.paymentDate,
    paymentMode: payment.paymentMode || 'Not Specified',
    totalCharges: invoice.totalAmount,
    totalPaid: totalPaidOnInvoice,
    remainingBalance: Math.max(0, invoice.totalAmount - totalPaidOnInvoice),
    notes: payment.notes,
    settings,
  });
}

export async function downloadStandaloneReceiptPdf(params: {
  receiptId: string;
  referenceLabel?: string;
  referenceValue?: string;
  patientName: string;
  patientId: string;
  patientPhone?: string;
  treatmentLabel: string;
  amountReceived: number;
  paymentDate: string;
  paymentMode: string;
  totalCharges: number;
  totalPaid: number;
  remainingBalance: number;
  notes?: string;
  settings: ClinicSettings;
}): Promise<void> {
  const JsPDF = await getJsPDF();
  const doc = new JsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const { settings } = params;
  const sym = settings.currencySymbol;

  const metaRight = [
    `Receipt #: ${params.receiptId}`,
    ...(params.referenceValue ? [`${params.referenceLabel || 'Ref'}: ${params.referenceValue}`] : []),
    `Date: ${formatDisplayDate(params.paymentDate)}`,
  ];

  let y = drawClinicHeader(doc, settings, 'PAYMENT RECEIPT', metaRight);

  doc.setFillColor(240, 253, 250);
  doc.setDrawColor(153, 246, 228);
  doc.roundedRect(MARGIN, y, CONTENT_W, 24, 2, 2, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 118, 110);
  doc.text('AMOUNT RECEIVED', MARGIN + 6, y + 7);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(15, 23, 42);
  doc.text(pdfCurrency(params.amountReceived, sym), MARGIN + 6, y + 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Payment Mode: ${params.paymentMode || 'Not Specified'}`,
    PAGE_W - MARGIN - 6,
    y + 9,
    { align: 'right' }
  );
  doc.text(`Payment Date: ${formatDisplayDate(params.paymentDate)}`, PAGE_W - MARGIN - 6, y + 16, {
    align: 'right',
  });
  y += 32;

  const details: Array<[string, string]> = [
    ['Received From', `${params.patientName} (${params.patientId})`],
    ['Phone Number', params.patientPhone || '—'],
    ['Related Treatment', params.treatmentLabel || 'Dental Treatment'],
    ['Total Charges', pdfCurrency(params.totalCharges, sym)],
    ['Total Paid to Date', pdfCurrency(params.totalPaid, sym)],
    ['Remaining Balance', pdfCurrency(Math.max(0, params.remainingBalance), sym)],
    ...(params.notes ? [['Payment Notes', params.notes] as [string, string]] : []),
  ];

  details.forEach(([label, val]) => {
    doc.setDrawColor(226, 232, 240);
    doc.line(MARGIN, y + 5, PAGE_W - MARGIN, y + 5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(label, MARGIN, y + 2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(val, PAGE_W - MARGIN, y + 2, { align: 'right' });
    y += 9;
  });

  drawDoctorSignatureFooter(doc, y + 4, {
    doctorName: settings.ownerName,
    qualifications: settings.qualifications,
    mrn: settings.mrn,
    authority: settings.registrationAuthority,
    signatureDataUrl: settings.doctorSignatureDataUrl,
    footerNote: settings.invoiceFooterText,
  });

  doc.save(`Receipt_${params.receiptId}_${safeFilePart(params.patientName)}.pdf`);
}
