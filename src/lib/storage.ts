import {
  DEFAULT_PROFILE,
  type AssessmentResult,
  type Profile,
  type Triage,
} from '../engine';
import { validateExportBundle } from './importValidation';

const PREFIX = 'sokerishield.';
export const LOG_LIMIT = 200;
const KEYS = {
  profile: `${PREFIX}profile.v1`,
  logs: `${PREFIX}logs.v1`,
  lastResult: `${PREFIX}last-result.v1`,
  activeCheck: `${PREFIX}active-check.v1`,
  draft: `${PREFIX}draft.v1`,
  lastDose: `${PREFIX}last-dose.v1`,
  meta: `${PREFIX}meta.v1`,
} as const;

export const STORAGE_KEYS = KEYS;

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
  /** Whether the caregiver confirmed giving the planned dose. Undefined = not recorded. */
  doseGiven?: boolean | null;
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

export interface StorageMeta {
  schema: number;
  maxLogCount: number;
  lastSavedAt: string | null;
  /** When the check-count baseline was lowered on purpose, and why. */
  lastIntentionalChangeAt: string | null;
  lastIntentionalChangeReason: 'deleted' | 'imported' | null;
}

export function loadMeta(): StorageMeta {
  const stored = readJson<Partial<StorageMeta>>(KEYS.meta, {});
  const reason = stored.lastIntentionalChangeReason;
  return {
    schema: 1,
    maxLogCount: typeof stored.maxLogCount === 'number' ? stored.maxLogCount : 0,
    lastSavedAt: typeof stored.lastSavedAt === 'string' ? stored.lastSavedAt : null,
    lastIntentionalChangeAt:
      typeof stored.lastIntentionalChangeAt === 'string' ? stored.lastIntentionalChangeAt : null,
    lastIntentionalChangeReason: reason === 'deleted' || reason === 'imported' ? reason : null,
  };
}

export interface SaveLogsOptions {
  /**
   * A deliberate delete or restore, not a normal save. The high-water mark moves
   * down so diagnostics do not report the intended reduction as data loss.
   */
  intentionalReduction?: boolean;
  reason?: 'deleted' | 'imported';
}

export function saveLogs(entries: LogEntry[], options: SaveLogsOptions = {}): boolean {
  const trimmed = entries.slice(0, LOG_LIMIT);
  const ok = writeJson(KEYS.logs, trimmed);
  if (ok) {
    const meta = loadMeta();
    const now = new Date().toISOString();
    writeJson(KEYS.meta, {
      schema: 1,
      maxLogCount: options.intentionalReduction
        ? trimmed.length
        : Math.max(meta.maxLogCount, trimmed.length),
      lastSavedAt: now,
      lastIntentionalChangeAt: options.intentionalReduction
        ? now
        : meta.lastIntentionalChangeAt,
      lastIntentionalChangeReason: options.intentionalReduction
        ? (options.reason ?? meta.lastIntentionalChangeReason)
        : meta.lastIntentionalChangeReason,
    } satisfies StorageMeta);
  }
  return ok;
}

export interface LastDose {
  at: string;
  unitsHigh: number | null;
}

/**
 * Records whether the caregiver confirmed giving a planned dose. This is a
 * local record only: it never changes triage or the rule engine's dose.
 */
export function recordDoseGiven(createdAt: string, given: boolean): boolean {
  const logs = loadLogs();
  const index = logs.findIndex((entry) => entry.createdAt === createdAt);
  if (index < 0) return false;
  logs[index] = { ...logs[index], doseGiven: given };
  const ok = saveLogs(logs);
  if (ok && given) {
    writeJson(KEYS.lastDose, {
      at: new Date().toISOString(),
      unitsHigh: logs[index].doseUnitsHigh,
    } satisfies LastDose);
  }
  return ok;
}

export function loadDoseRecord(createdAt: string): boolean | null {
  const entry = loadLogs().find((item) => item.createdAt === createdAt);
  return entry?.doseGiven ?? null;
}

export function loadLastDose(): LastDose | null {
  const stored = readJson<Partial<LastDose> | null>(KEYS.lastDose, null);
  if (!stored || typeof stored.at !== 'string') return null;
  if (!Number.isFinite(new Date(stored.at).getTime())) return null;
  return {
    at: stored.at,
    unitsHigh: typeof stored.unitsHigh === 'number' ? stored.unitsHigh : null,
  };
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
  saveLogs(logs, { intentionalReduction: true, reason: 'deleted' });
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

export function importData(raw: string): { ok: boolean; message: string; repairs?: string[] } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, message: 'Could not read that file. Choose a SokeriShield JSON export.' };
  }

  const outcome = validateExportBundle(parsed);
  if (!outcome.ok || !outcome.profile) {
    return { ok: false, message: outcome.message };
  }

  const profileSaved = saveProfile(outcome.profile);
  // A restore replaces the local history on purpose, so the old count is not
  // evidence that checks went missing.
  const logsSaved = saveLogs(outcome.logs, {
    intentionalReduction: true,
    reason: 'imported',
  });
  if (!profileSaved || !logsSaved) {
    return {
      ok: false,
      message: 'The file is valid but could not be saved — browser storage is unavailable or full.',
    };
  }
  return { ok: true, message: outcome.message, repairs: outcome.repairs };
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
