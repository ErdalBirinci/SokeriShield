import {
  DEFAULT_PROFILE,
  type AssessmentResult,
  type Profile,
  type Triage,
} from '../engine';

const PREFIX = 'sokerishield.';
export const LOG_LIMIT = 200;
const KEYS = {
  profile: `${PREFIX}profile.v1`,
  logs: `${PREFIX}logs.v1`,
  lastResult: `${PREFIX}last-result.v1`,
  activeCheck: `${PREFIX}active-check.v1`,
  draft: `${PREFIX}draft.v1`,
} as const;

export const STORAGE_EVENT = 'sokerishield:storage';

export interface LogEntry {
  id: string;
  createdAt: string;
  triage: Triage;
  glucoseMmol: number;
  ketoneMmol: number;
  ketoneLabel: string;
  doseUnitsHigh: number | null;
  result: AssessmentResult;
}

export interface ActiveCheck {
  id: string;
  createdAt: string;
  nextCheckAt: string;
  triage: Triage;
  ketoneLabel: string;
}

function hasWindow(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function readJson<T>(key: string, fallback: T): T {
  if (!hasWindow()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): boolean {
  if (!hasWindow()) return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event(STORAGE_EVENT));
    return true;
  } catch {
    return false;
  }
}

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function loadProfile(): Profile {
  const stored = readJson<Partial<Profile> | null>(KEYS.profile, null);
  return { ...DEFAULT_PROFILE, ...(stored ?? {}) };
}

export function saveProfile(profile: Profile): boolean {
  return writeJson(KEYS.profile, profile);
}

export function loadLogs(): LogEntry[] {
  const stored = readJson<LogEntry[]>(KEYS.logs, []);
  return Array.isArray(stored) ? stored.filter((entry) => entry && entry.result) : [];
}

export function saveLogs(entries: LogEntry[]): boolean {
  return writeJson(KEYS.logs, entries.slice(0, LOG_LIMIT));
}

export function addLog(result: AssessmentResult): { entry: LogEntry; saved: boolean } {
  const entry: LogEntry = {
    id: newId(),
    createdAt: result.createdAt,
    triage: result.triage,
    glucoseMmol: result.input.glucoseMmol,
    ketoneMmol: result.ketoneMmol,
    ketoneLabel: result.ketoneLabel,
    doseUnitsHigh: result.dose.unitsHigh,
    result,
  };
  const logs = [entry, ...loadLogs()].slice(0, LOG_LIMIT);
  return { entry, saved: saveLogs(logs) };
}

export function deleteLog(id: string): LogEntry[] {
  const logs = loadLogs().filter((entry) => entry.id !== id);
  saveLogs(logs);
  return logs;
}

export function loadLastResult(): AssessmentResult | null {
  return readJson<AssessmentResult | null>(KEYS.lastResult, null);
}

export function saveLastResult(result: AssessmentResult): boolean {
  return writeJson(KEYS.lastResult, result);
}

export function loadActiveCheck(): ActiveCheck | null {
  return readJson<ActiveCheck | null>(KEYS.activeCheck, null);
}

export function saveActiveCheck(result: AssessmentResult): ActiveCheck {
  const active: ActiveCheck = {
    id: newId(),
    createdAt: result.createdAt,
    nextCheckAt: result.monitoring.nextCheckAt,
    triage: result.triage,
    ketoneLabel: result.ketoneLabel,
  };
  writeJson(KEYS.activeCheck, active);
  return active;
}

export function clearActiveCheck(): void {
  if (!hasWindow()) return;
  try {
    window.localStorage.removeItem(KEYS.activeCheck);
    window.dispatchEvent(new Event(STORAGE_EVENT));
  } catch {
    // Storage can be unavailable in private modes; the app still works in memory.
  }
}

export interface DraftState {
  glucose: string;
  bloodKetone: string;
  urineKetone: string;
  ketoneType: 'blood' | 'urine';
  step: number;
}

export function loadDraft(): DraftState | null {
  return readJson<DraftState | null>(KEYS.draft, null);
}

export function saveDraft(draft: DraftState): void {
  writeJson(KEYS.draft, draft);
}

export function clearDraft(): void {
  if (!hasWindow()) return;
  try {
    window.localStorage.removeItem(KEYS.draft);
  } catch {
    // Ignore storage errors.
  }
}

export interface ExportBundle {
  app: 'SokeriShield';
  version: 1;
  exportedAt: string;
  profile: Profile;
  logs: LogEntry[];
}

export function exportData(): string {
  const bundle: ExportBundle = {
    app: 'SokeriShield',
    version: 1,
    exportedAt: new Date().toISOString(),
    profile: loadProfile(),
    logs: loadLogs(),
  };
  return JSON.stringify(bundle, null, 2);
}

export function importData(raw: string): { ok: boolean; message: string } {
  try {
    const parsed = JSON.parse(raw) as Partial<ExportBundle>;
    if (parsed.app !== 'SokeriShield' || !Array.isArray(parsed.logs) || !parsed.profile) {
      return { ok: false, message: 'This file is not a SokeriShield export.' };
    }
    saveProfile({ ...DEFAULT_PROFILE, ...parsed.profile });
    const validLogs = parsed.logs.filter((entry) => entry && entry.result && entry.createdAt);
    saveLogs(validLogs);
    return { ok: true, message: `Imported profile and ${validLogs.length} check${validLogs.length === 1 ? '' : 's'}.` };
  } catch {
    return { ok: false, message: 'Could not read that file. Choose a SokeriShield JSON export.' };
  }
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
  try {
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

function localDataBytes(): number {
  if (typeof localStorage === 'undefined') return 0;
  let bytes = 0;
  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (!key?.startsWith('sokerishield.')) continue;
      bytes += (key.length + (localStorage.getItem(key)?.length ?? 0)) * 2;
    }
  } catch {
    return 0;
  }
  return bytes;
}

export async function getStorageEstimate(): Promise<{ usage: number; quota: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
  try {
    const estimate = await navigator.storage.estimate();
    // Some browsers report 0 for localStorage in storage.estimate(); show the
    // app's own UTF-16 byte count rather than telling the user they use nothing.
    return {
      usage: Math.max(estimate.usage ?? 0, localDataBytes()),
      quota: estimate.quota ?? 0,
    };
  } catch {
    return null;
  }
}

export function clearAllData(): void {
  if (!hasWindow()) return;
  try {
    Object.values(KEYS).forEach((key) => window.localStorage.removeItem(key));
    window.dispatchEvent(new Event(STORAGE_EVENT));
  } catch {
    // Ignore storage errors.
  }
}

export function formatLogDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
