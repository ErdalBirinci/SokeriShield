import { mgdlToMmol, mmolToMgdl, type GlucoseUnit, type Profile } from '../engine';

export function parseDecimal(text: string): number | null {
  const normalized = text.replace(',', '.').trim();
  if (!normalized) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

export function isfTextFor(profile: Pick<Profile, 'glucoseUnit' | 'isfMmolPerUnit'>): string {
  if (!profile.isfMmolPerUnit) return '';
  if (profile.glucoseUnit === 'mgdl') return String(Math.round(mmolToMgdl(profile.isfMmolPerUnit)));
  return String(profile.isfMmolPerUnit);
}

export function convertIsfText(text: string, unit: GlucoseUnit): string {
  const current = parseDecimal(text);
  if (current === null || current <= 0) return text;
  return unit === 'mgdl'
    ? String(Math.round(mmolToMgdl(current)))
    : String(Number(mgdlToMmol(current).toFixed(1)));
}
