import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE, EMPTY_SYMPTOMS, assess, type AssessmentResult } from '../engine';
import { getAppDiagnostics } from './diagnostics';
import { STORAGE_KEYS, deleteLog, importData, saveLogs, type LogEntry } from './storage';

function makeResult(createdAt: string): AssessmentResult {
  return assess(
    {
      glucoseMmol: 16,
      ketoneType: 'blood',
      bloodKetoneMmol: 1.2,
      urineKetone: null,
      trend: 'steady',
      symptoms: { ...EMPTY_SYMPTOMS },
      basalGiven: true,
      minutesSinceRapidInsulin: 180,
      cgmInUse: false,
      previousKetoneMmol: null,
      supplementalDosesGiven: 0,
    },
    { ...DEFAULT_PROFILE, weightKg: 30, tddUnits: 20 },
    new Date(createdAt),
  );
}

function makeEntry(createdAt: string): LogEntry {
  const result = makeResult(createdAt);
  return {
    id: `entry-${createdAt}`,
    createdAt,
    triage: result.triage,
    glucoseMmol: result.input.glucoseMmol,
    ketoneMmol: result.ketoneMmol,
    ketoneLabel: result.ketoneLabel,
    doseUnitsHigh: result.dose.unitsHigh,
    result,
  };
}

function makeEntries(): LogEntry[] {
  return [
    makeEntry('2026-12-05T11:00:00.000Z'),
    makeEntry('2026-12-05T10:00:00.000Z'),
    makeEntry('2026-12-05T09:00:00.000Z'),
  ];
}

function installLocalStorage() {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    writable: true,
    value: {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, String(value));
        },
        removeItem: (key: string) => {
          store.delete(key);
        },
        clear: () => {
          store.clear();
        },
        key: (index: number) => Array.from(store.keys())[index] ?? null,
        get length() {
          return store.size;
        },
      },
      dispatchEvent: () => true,
    },
  });
}

describe('check-count baseline', () => {
  beforeEach(() => {
    installLocalStorage();
  });

  afterEach(() => {
    Reflect.deleteProperty(globalThis, 'window');
  });

  it('does not report loss after a check is deleted on purpose', () => {
    const entries = makeEntries();
    saveLogs(entries);
    expect(getAppDiagnostics().possibleLoss).toBe(0);

    deleteLog(entries[0].id);

    const diagnostics = getAppDiagnostics();
    expect(diagnostics.logCount).toBe(2);
    expect(diagnostics.watermark).toBe(2);
    expect(diagnostics.possibleLoss).toBe(0);
    expect(diagnostics.lastIntentionalChangeReason).toBe('deleted');
    expect(diagnostics.lastIntentionalChangeAt).not.toBeNull();
  });

  it('does not report loss when a smaller backup replaces the history', () => {
    saveLogs(makeEntries());
    const bundle = {
      app: 'SokeriShield',
      version: 1,
      exportedAt: '2026-12-05T12:00:00.000Z',
      profile: {},
      logs: [
        {
          createdAt: '2026-12-05T09:00:00.000Z',
          result: {
            createdAt: '2026-12-05T09:00:00.000Z',
            glucoseMmol: 16,
            ketoneMmol: 1.2,
          },
        },
      ],
    };

    const outcome = importData(JSON.stringify(bundle));

    expect(outcome.ok).toBe(true);
    const diagnostics = getAppDiagnostics();
    expect(diagnostics.logCount).toBe(1);
    expect(diagnostics.possibleLoss).toBe(0);
    expect(diagnostics.lastIntentionalChangeReason).toBe('imported');
  });

  it('still reports checks that vanish without a deliberate action', () => {
    saveLogs(makeEntries());
    window.localStorage.setItem(
      STORAGE_KEYS.logs,
      JSON.stringify([makeEntry('2026-12-05T09:00:00.000Z')]),
    );

    const diagnostics = getAppDiagnostics();

    expect(diagnostics.logCount).toBe(1);
    expect(diagnostics.watermark).toBe(3);
    expect(diagnostics.possibleLoss).toBe(2);
    expect(diagnostics.lastIntentionalChangeReason).toBeNull();
  });
});
