import { ALL_TEETH_MAP } from './fdiData';

export function formatPostOpInstructionString(heading: string | undefined, text: string): string {
  const cleanText = text.trim();
  const cleanHeading = (heading || '').trim().replace(/:+$/, '');
  if (!cleanText) return '';
  if (!cleanHeading) return cleanText;
  return `${cleanHeading}: ${cleanText}`;
}

export function parsePostOpInstructionString(raw: string): { heading: string; text: string } {
  const trimmed = (raw || '').trim();
  if (!trimmed) return { heading: '', text: '' };
  // Split only when prefix looks like a short descriptive heading (<= 75 chars before colon)
  const colonIdx = trimmed.indexOf(': ');
  if (colonIdx > 0 && colonIdx <= 75) {
    const candidate = trimmed.slice(0, colonIdx).trim();
    const rest = trimmed.slice(colonIdx + 2).trim();
    // Avoid splitting normal sentences that happen to contain a colon mid-clause
    if (rest && !candidate.includes('.')) {
      return { heading: candidate, text: rest };
    }
  }
  return { heading: '', text: trimmed };
}

export function normalizeToothTokens(input: string): string[] {
  const rawTokens = input
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const tok of rawTokens) {
    const cleaned = tok.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
    if (!cleaned || seen.has(cleaned)) continue;
    if (ALL_TEETH_MAP[cleaned] || /^\d{2}$/.test(cleaned)) {
      seen.add(cleaned);
      unique.push(cleaned);
    }
  }
  return unique;
}
