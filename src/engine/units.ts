import type { GlucoseUnit } from './types';

export const MGDL_PER_MMOL = 18.0182;

export function mmolToMgdl(mmol: number): number {
  return mmol * MGDL_PER_MMOL;
}

export function mgdlToMmol(mgdl: number): number {
  return mgdl / MGDL_PER_MMOL;
}

export function roundTo(value: number, step: number): number {
  if (!Number.isFinite(value) || step <= 0) return 0;
  return Math.round(value / step) * step;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function formatGlucose(mmol: number, unit: GlucoseUnit): string {
  if (unit === 'mgdl') return `${Math.round(mmolToMgdl(mmol))} mg/dL`;
  return `${formatNumber(mmol, 1)} mmol/L`;
}

export function formatNumber(value: number, digits = 1): string {
  const fixed = value.toFixed(digits);
  return fixed.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
}

/** Dose values are always shown to two decimals so 0.05 U pump steps survive display. */
export function formatDoseValue(value: number): string {
  return value.toFixed(2);
}

export function formatUnits(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return `${formatDoseValue(value)} U`;
}

export function formatRange(low: number | null, high: number | null): string {
  if (low === null || high === null) return '—';
  if (Math.abs(low - high) < 0.001) return formatUnits(low);
  return `${formatDoseValue(low)}–${formatDoseValue(high)} U`;
}

export function formatPercentRange(low: number, high: number): string {
  return low === high ? `${low}%` : `${low}–${high}%`;
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export function formatClock(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatCountdown(targetIso: string, now: Date = new Date()): string {
  const diff = Math.round((new Date(targetIso).getTime() - now.getTime()) / 1000);
  if (diff <= 0) {
    const late = Math.abs(diff);
    return late < 3600 ? `due ${Math.ceil(late / 60)} min ago` : 'overdue';
  }
  const minutes = Math.floor(diff / 60);
  const seconds = diff % 60;
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    return `${hours} h ${minutes % 60} min`;
  }
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
