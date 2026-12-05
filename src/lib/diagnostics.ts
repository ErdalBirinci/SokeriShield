import { RULE_VERSION } from '../engine';
import { evaluateGoldenCases } from '../engine/goldenCases';
import { LOG_LIMIT, STORAGE_KEYS, loadLogs, loadMeta } from './storage';

/**
 * Local, read-only diagnostics. Everything here stays on the device: there is
 * no upload path and the text export contains counts and status flags only,
 * never glucose or ketone readings.
 */

export interface KeyDiagnostic {
  key: string;
  present: boolean;
  bytes: number;
  parseError: string | null;
}

export interface AppDiagnostics {
  storageAvailable: boolean;
  keys: KeyDiagnostic[];
  corrupted: string[];
  logCount: number;
  logLimit: number;
  watermark: number;
  possibleLoss: number;
  lastIntentionalChangeAt: string | null;
  lastIntentionalChangeReason: 'deleted' | 'imported' | null;
  lastSavedAt: string | null;
  ruleVersion: string;
  serviceWorker: string | null;
}

function storageAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function getAppDiagnostics(): AppDiagnostics {
  const meta = loadMeta();
  const logs = loadLogs();
  const keys: KeyDiagnostic[] = [];
  const corrupted: string[] = [];

  if (storageAvailable()) {
    for (const key of Object.values(STORAGE_KEYS)) {
      const raw = window.localStorage.getItem(key);
      let parseError: string | null = null;
      if (raw) {
        try {
          JSON.parse(raw);
        } catch {
          parseError = 'Stored value is not valid JSON.';
          corrupted.push(key);
        }
      }
      keys.push({
        key,
        present: raw !== null,
        bytes: raw ? (key.length + raw.length) * 2 : 0,
        parseError,
      });
    }
  }

  return {
    storageAvailable: storageAvailable(),
    keys,
    corrupted,
    logCount: logs.length,
    logLimit: LOG_LIMIT,
    watermark: meta.maxLogCount,
    possibleLoss: Math.max(0, meta.maxLogCount - logs.length),
    lastIntentionalChangeAt: meta.lastIntentionalChangeAt,
    lastIntentionalChangeReason: meta.lastIntentionalChangeReason,
    lastSavedAt: meta.lastSavedAt,
    ruleVersion: RULE_VERSION,
    serviceWorker:
      typeof navigator !== 'undefined' && 'serviceWorker' in navigator
        ? (navigator.serviceWorker.controller?.state ?? 'not controlling yet')
        : null,
  };
}

/**
 * Describes the last deliberate history change, so an intentional delete or
 * restore is not confused with checks disappearing from storage.
 */
export function describeIntentionalChange(diagnostics: AppDiagnostics): string {
  if (!diagnostics.lastIntentionalChangeAt || !diagnostics.lastIntentionalChangeReason) {
    return 'not recorded';
  }
  const what =
    diagnostics.lastIntentionalChangeReason === 'deleted'
      ? 'check deleted on purpose'
      : 'backup restored';
  return `${what} · ${new Date(diagnostics.lastIntentionalChangeAt).toLocaleString()}`;
}

export interface SelfTestResult {
  total: number;
  passed: number;
  failures: { id: string; title: string; failures: string[] }[];
}

export function runEngineSelfTest(): SelfTestResult {
  const results = evaluateGoldenCases();
  const failures = results
    .filter((result) => !result.passed)
    .map((result) => ({ id: result.id, title: result.title, failures: result.failures }));
  return {
    total: results.length,
    passed: results.length - failures.length,
    failures,
  };
}

export function buildDiagnosticsText(
  diagnostics: AppDiagnostics,
  selfTest?: SelfTestResult | null,
): string {
  const lines: string[] = [
    'SokeriShield — local diagnostics',
    `Generated: ${new Date().toLocaleString()}`,
    `Rule engine: v${diagnostics.ruleVersion}`,
    `Storage available: ${diagnostics.storageAvailable ? 'yes' : 'no'}`,
    `Checks stored: ${diagnostics.logCount} (limit ${diagnostics.logLimit})`,
    `Check-count baseline: ${diagnostics.watermark}`,
    `Possible data loss: ${diagnostics.possibleLoss > 0 ? `${diagnostics.possibleLoss} checks` : 'none detected'}`,
    `Last deliberate delete/restore: ${describeIntentionalChange(diagnostics)}`,
    `Last local write: ${diagnostics.lastSavedAt ?? 'not recorded'}`,
    `Service worker: ${diagnostics.serviceWorker ?? 'not supported'}`,
    `Corrupted keys: ${diagnostics.corrupted.length > 0 ? diagnostics.corrupted.join(', ') : 'none'}`,
    '',
    'Storage keys:',
    ...diagnostics.keys.map(
      (key) =>
        `- ${key.key}: ${key.present ? `${key.bytes} bytes` : 'empty'}${
          key.parseError ? ` — ${key.parseError}` : ''
        }`,
    ),
  ];

  if (selfTest) {
    lines.push(
      '',
      `Engine self-test: ${selfTest.passed}/${selfTest.total} passed`,
      ...selfTest.failures.map(
        (failure) => `- ${failure.id} ${failure.title}: ${failure.failures.join('; ')}`,
      ),
    );
  }

  lines.push(
    '',
    'No readings or personal details are included in this file. Nothing is uploaded.',
  );

  return lines.join('\n');
}
