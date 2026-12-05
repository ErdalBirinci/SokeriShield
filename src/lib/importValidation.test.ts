import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE, EMPTY_SYMPTOMS, assess } from '../engine';
import { validateExportBundle, validateImportedProfile } from './importValidation';

function validResult() {
  return assess(
    {
      glucoseMmol: 15,
      ketoneType: 'blood',
      bloodKetoneMmol: 1.2,
      urineKetone: null,
      trend: 'steady',
      symptoms: { ...EMPTY_SYMPTOMS },
      basalGiven: true,
      minutesSinceRapidInsulin: 180,
      cgmInUse: false,
    },
    { ...DEFAULT_PROFILE, weightKg: 30, tddUnits: 20 },
    new Date('2026-12-05T03:00:00.000Z'),
  );
}

interface LooseBundle {
  app: string;
  version: number;
  exportedAt: string;
  profile: Record<string, unknown>;
  logs: Array<Record<string, unknown>>;
}

function bundle(overrides: Partial<LooseBundle> = {}): LooseBundle {
  const result = validResult();
  const log: Record<string, unknown> = {
    id: 'log-1',
    createdAt: result.createdAt,
    triage: result.triage,
    glucoseMmol: 15,
    ketoneMmol: 1.2,
    ketoneLabel: result.ketoneLabel,
    doseUnitsHigh: result.dose.unitsHigh,
    result,
  };
  return {
    app: 'SokeriShield',
    version: 1,
    exportedAt: '2026-12-05T04:00:00.000Z',
    profile: { ...DEFAULT_PROFILE, weightKg: 30, tddUnits: 20 },
    logs: [log],
    ...overrides,
  };
}

function resultOf(log: Record<string, unknown>): Record<string, unknown> {
  return { ...(log.result as Record<string, unknown>) };
}

describe('import validation', () => {
  it('rejects a file that is not a SokeriShield export', () => {
    expect(validateExportBundle({ app: 'Other' }).ok).toBe(false);
    expect(validateExportBundle(null).ok).toBe(false);
    expect(validateExportBundle('nope').ok).toBe(false);
  });

  it('rejects an export with no log array', () => {
    const outcome = validateExportBundle({ app: 'SokeriShield', profile: {}, logs: null });
    expect(outcome.ok).toBe(false);
    expect(outcome.message).toContain('history');
  });

  it('accepts a valid export and keeps every check', () => {
    const outcome = validateExportBundle(bundle());
    expect(outcome.ok).toBe(true);
    expect(outcome.logs).toHaveLength(1);
    expect(outcome.skipped).toBe(0);
    expect(outcome.profile?.tddUnits).toBe(20);
  });

  it('skips unreadable checks instead of failing the whole import', () => {
    const valid = bundle().logs[0];
    const outcome = validateExportBundle(
      bundle({ logs: [{ nope: true }, {}, valid] }),
    );
    expect(outcome.ok).toBe(true);
    expect(outcome.logs).toHaveLength(1);
    expect(outcome.skipped).toBe(2);
    expect(outcome.message).toContain('Skipped 2');
  });

  it('drops a check whose result is missing the required readings', () => {
    const broken = bundle();
    const result = resultOf(broken.logs[0]);
    result.glucoseMmol = 'high';
    delete result.input;
    broken.logs[0] = { ...broken.logs[0], result };
    const outcome = validateExportBundle(broken);
    expect(outcome.logs).toHaveLength(0);
    expect(outcome.skipped).toBe(1);
  });

  it('repairs a result with missing optional arrays so the result screen cannot crash', () => {
    const broken = bundle();
    const result = resultOf(broken.logs[0]);
    delete result.warnings;
    delete result.actions;
    delete result.redFlags;
    delete result.rationale;
    broken.logs[0] = { ...broken.logs[0], result };
    const outcome = validateExportBundle(broken);
    expect(outcome.ok).toBe(true);
    const repaired = outcome.logs[0].result;
    expect(Array.isArray(repaired.warnings)).toBe(true);
    expect(repaired.warnings.length).toBeGreaterThan(0);
    expect(repaired.actions.length).toBeGreaterThan(0);
    expect(Array.isArray(repaired.redFlags)).toBe(true);
    expect(Array.isArray(repaired.dose.explanation)).toBe(true);
  });

  it('clamps out-of-range profile values to defaults', () => {
    const outcome = validateImportedProfile({
      weightKg: 0,
      tddUnits: 9999,
      isfMmolPerUnit: -4,
      targetLowMmol: 30,
      targetHighMmol: 1,
      emergencyNumber: '<script>',
      regimen: 'pump',
    });
    expect(outcome.profile.weightKg).toBeNull();
    expect(outcome.profile.tddUnits).toBeNull();
    expect(outcome.profile.isfMmolPerUnit).toBeNull();
    expect(outcome.profile.targetLowMmol).toBe(DEFAULT_PROFILE.targetLowMmol);
    expect(outcome.profile.targetHighMmol).toBe(DEFAULT_PROFILE.targetHighMmol);
    expect(outcome.profile.emergencyNumber).toBe('');
    expect(outcome.profile.regimen).toBe('pump');
    expect(outcome.repairs.length).toBeGreaterThanOrEqual(4);
  });

  it('keeps a stored dose only when both bounds are valid', () => {
    const broken = bundle();
    const result = resultOf(broken.logs[0]);
    result.dose = { ...(result.dose as Record<string, unknown>), unitsHigh: null };
    broken.logs[0] = { ...broken.logs[0], result };
    const outcome = validateExportBundle(broken);
    expect(outcome.logs[0].result.dose.available).toBe(false);
    expect(outcome.repairs.join(' ')).toContain('incomplete');
  });

  it('preserves a dose-given record and treats a missing one as unrecorded', () => {
    const withRecord = bundle();
    withRecord.logs[0] = { ...withRecord.logs[0], doseGiven: true };
    expect(validateExportBundle(withRecord).logs[0].doseGiven).toBe(true);

    const without = validateExportBundle(bundle());
    expect(without.logs[0].doseGiven).toBeUndefined();
  });
});
