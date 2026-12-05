import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PROFILE,
  EMPTY_SYMPTOMS,
  assess,
  buildFluidPlan,
  doseDisposition,
  formatRange,
  formatUnits,
  mgdlToMmol,
  mmolToMgdl,
  validateAssessment,
  type AssessmentInput,
  type Profile,
} from './index';
import { buildSummaryText } from '../lib/summary';

const NOW = new Date('2026-01-01T10:00:00.000Z');

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return { ...DEFAULT_PROFILE, weightKg: 30, tddUnits: 20, ...overrides };
}

function makeInput(overrides: Partial<AssessmentInput> = {}): AssessmentInput {
  return {
    glucoseMmol: 8,
    ketoneType: 'blood',
    bloodKetoneMmol: 0.2,
    urineKetone: null,
    trend: 'steady',
    symptoms: { ...EMPTY_SYMPTOMS },
    basalGiven: true,
    minutesSinceRapidInsulin: 180,
    cgmInUse: false,
    ...overrides,
  };
}

describe('ketone triage', () => {
  it('flags blood ketones at 3.0 mmol/L or above as an emergency with no home dose', () => {
    const result = assess(makeInput({ bloodKetoneMmol: 3.2, glucoseMmol: 20 }), makeProfile(), NOW);
    expect(result.triage).toBe('emergency');
    expect(result.ketoneBand).toBe('critical');
    expect(result.dose.available).toBe(false);
    expect(result.summary).toContain('emergency');
  });

  it('treats vomiting with high ketones as an emergency', () => {
    const result = assess(
      makeInput({
        bloodKetoneMmol: 2.2,
        glucoseMmol: 18,
        symptoms: { ...EMPTY_SYMPTOMS, vomiting: true },
      }),
      makeProfile(),
      NOW,
    );
    expect(result.triage).toBe('emergency');
  });

  it('escalates vomiting with moderate ketones to urgent, not emergency', () => {
    const result = assess(
      makeInput({
        bloodKetoneMmol: 1.2,
        glucoseMmol: 16,
        symptoms: { ...EMPTY_SYMPTOMS, vomiting: true },
      }),
      makeProfile(),
      NOW,
    );
    expect(result.triage).toBe('urgent');
    expect(result.dose.available).toBe(true);
  });

  it('keeps vomiting without raised ketones urgent', () => {
    const result = assess(
      makeInput({ bloodKetoneMmol: 0.2, symptoms: { ...EMPTY_SYMPTOMS, vomiting: true } }),
      makeProfile(),
      NOW,
    );
    expect(result.triage).toBe('urgent');
  });

  it('maps large urine ketones to emergency and trace ketones to stable', () => {
    const large = assess(
      makeInput({ ketoneType: 'urine', urineKetone: 'large', bloodKetoneMmol: null, glucoseMmol: 15 }),
      makeProfile(),
      NOW,
    );
    expect(large.triage).toBe('emergency');
    expect(large.ketoneDisplay).toContain('Large');

    const trace = assess(
      makeInput({ ketoneType: 'urine', urineKetone: 'trace', bloodKetoneMmol: null, glucoseMmol: 6 }),
      makeProfile(),
      NOW,
    );
    expect(trace.triage).toBe('stable');
    expect(trace.dose.available).toBe(false);
  });
});

describe('supplemental insulin', () => {
  it('calculates 10% of TDD for ketones 1.0–1.4 mmol/L', () => {
    const result = assess(makeInput({ bloodKetoneMmol: 1.2, glucoseMmol: 16 }), makeProfile(), NOW);
    expect(result.triage).toBe('caution');
    expect(result.dose.percentLow).toBe(10);
    expect(result.dose.unitsLow).toBe(2);
    expect(result.dose.unitsHigh).toBe(2);
    expect(result.dose.label).toContain('% of TDD');
  });

  it('calculates 20% of TDD for ketones 1.5–2.9 mmol/L', () => {
    const result = assess(
      makeInput({ bloodKetoneMmol: 2, glucoseMmol: 18 }),
      makeProfile({ tddUnits: 24 }),
      NOW,
    );
    expect(result.triage).toBe('urgent');
    expect(result.dose.percentLow).toBe(20);
    expect(result.dose.unitsLow).toBe(5);
  });

  it('falls back to weight-based dosing and labels it when TDD is missing', () => {
    const result = assess(
      makeInput({ bloodKetoneMmol: 1.2, glucoseMmol: 16 }),
      makeProfile({ tddUnits: null, weightKg: 30 }),
      NOW,
    );
    expect(result.dose.basis).toBe('weight');
    expect(result.dose.unitsLow).toBe(3);
    expect(result.warnings.join(' ')).toContain('TDD is not set');
  });

  it('supports weight-based dosing at 0.1 U/kg', () => {
    const result = assess(
      makeInput({ bloodKetoneMmol: 1.2, glucoseMmol: 15 }),
      makeProfile({ doseBasis: 'weight', weightKg: 25 }),
      NOW,
    );
    expect(result.dose.basis).toBe('weight');
    expect(result.dose.unitsLow).toBe(2.5);
    expect(result.dose.weightUnitsLow).toBe(2.5);
  });

  it('gives a single 5–10% supplemental range for mildly raised ketones', () => {
    const result = assess(makeInput({ bloodKetoneMmol: 0.8, glucoseMmol: 14 }), makeProfile(), NOW);
    expect(result.triage).toBe('caution');
    expect(result.dose.percentLow).toBe(5);
    expect(result.dose.percentHigh).toBe(10);
    expect(result.dose.unitsLow).toBe(1);
    expect(result.dose.unitsHigh).toBe(2);
  });

  it('blocks a repeat dose inside the 2-hour window', () => {
    const result = assess(
      makeInput({ bloodKetoneMmol: 1.2, glucoseMmol: 16, minutesSinceRapidInsulin: 30 }),
      makeProfile(),
      NOW,
    );
    expect(result.dose.available).toBe(true);
    expect(result.dose.canGiveNow).toBe(false);
    expect(result.dose.earliestRepeatAt).toBe('2026-01-01T11:30:00.000Z');
    expect(result.actions.some((action) => action.id === 'supplemental-dose')).toBe(false);
    expect(result.actions.find((action) => action.id === 'hold-dose')?.detail).toContain('Planned dose');
    expect(result.warnings.join(' ')).toContain('less than 2 hours');
  });

  it('asks for TDD or weight instead of inventing a dose', () => {
    const result = assess(
      makeInput({ bloodKetoneMmol: 1.2, glucoseMmol: 16 }),
      makeProfile({ tddUnits: null, weightKg: null }),
      NOW,
    );
    expect(result.dose.available).toBe(false);
    expect(result.actions.some((action) => action.id === 'missing-dose-input')).toBe(true);
  });

  it('estimates a usual correction dose from ISF when ketones are normal but glucose is high', () => {
    const result = assess(
      makeInput({ bloodKetoneMmol: 0.3, glucoseMmol: 15 }),
      makeProfile({ isfMmolPerUnit: 3 }),
      NOW,
    );
    expect(result.dose.usualCorrectionUnits).toBe(2.5);
    expect(result.dose.available).toBe(true);
  });

  it('applies the 2-hour rule to an estimated usual correction dose', () => {
    const result = assess(
      makeInput({ bloodKetoneMmol: 0.3, glucoseMmol: 15, minutesSinceRapidInsulin: 30 }),
      makeProfile({ isfMmolPerUnit: 3 }),
      NOW,
    );

    expect(result.dose.available).toBe(true);
    expect(result.dose.usualCorrectionUnits).toBe(2.5);
    expect(result.dose.canGiveNow).toBe(false);
    expect(result.dose.earliestRepeatAt).toBe('2026-01-01T11:30:00.000Z');

    expect(result.actions.some((action) => action.id === 'supplemental-dose')).toBe(false);
    const hold = result.actions.find((action) => action.id === 'hold-dose');
    expect(hold?.title).toBe('Planned dose — do not give yet');
    expect(hold?.detail).toContain('Planned dose: 2.50 U');
    expect(hold?.detail).toContain('less than 2 hours');

    expect(result.summary).toContain('do not give it yet');
    expect(result.summary).not.toContain('Give 2.50 U');
  });

  it('withholds the usual correction advice inside the 2-hour window without an ISF', () => {
    const result = assess(
      makeInput({ bloodKetoneMmol: 0.3, glucoseMmol: 15, minutesSinceRapidInsulin: 30 }),
      makeProfile({ isfMmolPerUnit: null }),
      NOW,
    );

    expect(result.dose.available).toBe(false);
    expect(result.dose.canGiveNow).toBe(false);
    expect(result.dose.holdReason).toContain('less than 2 hours');
    expect(result.actions.some((action) => action.id === 'supplemental-dose')).toBe(false);
    const hold = result.actions.find((action) => action.id === 'hold-dose');
    expect(hold?.title).toBe('Usual correction — do not give yet');
    expect(hold?.detail).toContain('Do not give the usual correction dose yet');
    expect(result.summary).not.toContain('Use your usual correction dose');
  });

  it('warns when a TDD-based dose exceeds 0.2 U/kg', () => {
    const result = assess(
      makeInput({ bloodKetoneMmol: 2, glucoseMmol: 20 }),
      makeProfile({ tddUnits: 100, weightKg: 30 }),
      NOW,
    );
    expect(result.warnings.join(' ')).toContain('above 0.2 U/kg');
  });
});

describe('dose transparency and guardrails', () => {
  it('shows the TDD arithmetic and rounding behind a supplemental dose', () => {
    const result = assess(makeInput({ bloodKetoneMmol: 0.8, glucoseMmol: 14 }), makeProfile(), NOW);
    expect(result.dose.explanation.join(' ')).toContain('20 U TDD × 5%');
    expect(result.dose.explanation.join(' ')).toContain('20 U TDD × 10% = 2.00 U');
    expect(result.dose.explanation.join(' ')).toContain('Rounded to 1.00–2.00 U in 0.5 U steps');
    expect(result.dose.requiresConfirmation).toBe(false);
  });

  it('shows the ISF arithmetic for a usual correction', () => {
    const result = assess(
      makeInput({ bloodKetoneMmol: 0.3, glucoseMmol: 15 }),
      makeProfile({ isfMmolPerUnit: 3 }),
      NOW,
    );
    expect(result.dose.explanation.join(' ')).toContain('(15 − 7) ÷ 3 = 2.67 U');
    expect(result.dose.explanation.join(' ')).toContain('Rounded to 2.50 U in 0.5 U steps');
  });

  it('requires confirmation for an unusually high dose', () => {
    const result = assess(
      makeInput({ bloodKetoneMmol: 2, glucoseMmol: 20 }),
      makeProfile({ tddUnits: 100, weightKg: 30 }),
      NOW,
    );
    expect(result.dose.unitsHigh).toBe(20);
    expect(result.dose.requiresConfirmation).toBe(true);
    expect(result.dose.confirmationReason).toContain('above 0.2 U/kg');
  });

  it('warns when TDD and weight methods disagree', () => {
    const result = assess(
      makeInput({ bloodKetoneMmol: 2, glucoseMmol: 20 }),
      makeProfile({ tddUnits: 30, weightKg: 20 }),
      NOW,
    );
    expect(result.warnings.join(' ')).toContain('give different doses');
  });

  it('exposes one disposition for give, wait and no-dose states', () => {
    const give = assess(makeInput({ bloodKetoneMmol: 0.8, glucoseMmol: 14 }), makeProfile(), NOW);
    expect(doseDisposition(give.dose)).toBe('give');

    const wait = assess(
      makeInput({ bloodKetoneMmol: 0.8, glucoseMmol: 14, minutesSinceRapidInsulin: 30 }),
      makeProfile(),
      NOW,
    );
    expect(doseDisposition(wait.dose)).toBe('wait');

    const none = assess(
      makeInput({ bloodKetoneMmol: 1.2, glucoseMmol: 16 }),
      makeProfile({ tddUnits: null, weightKg: null }),
      NOW,
    );
    expect(doseDisposition(none.dose)).toBe('none');
  });

  it('includes saved emergency contacts in the matching actions', () => {
    const emergency = assess(
      makeInput({ bloodKetoneMmol: 3.2, glucoseMmol: 20 }),
      makeProfile({ emergencyNumber: '112' }),
      NOW,
    );
    expect(emergency.actions[0].contact).toEqual({ label: 'Call emergency services', phone: '112' });

    const urgent = assess(
      makeInput({ bloodKetoneMmol: 0.2, glucoseMmol: 12, symptoms: { ...EMPTY_SYMPTOMS, vomiting: true } }),
      makeProfile({ diabetesTeamPhone: '555 0100' }),
      NOW,
    );
    expect(urgent.actions[0].contact?.phone).toBe('555 0100');
  });
});

describe('ketone and timing boundaries', () => {
  it.each([
    [0.59, 'normal'],
    [0.6, 'mild'],
    [0.89, 'mild'],
    [0.9, 'mild'],
    [0.99, 'mild'],
    [1.0, 'moderate'],
    [1.49, 'moderate'],
    [1.5, 'high'],
    [2.99, 'high'],
    [3.0, 'critical'],
  ] as const)('maps %s mmol/L to %s', (ketone, band) => {
    const result = assess(makeInput({ bloodKetoneMmol: ketone, glucoseMmol: 15 }), makeProfile(), NOW);
    expect(result.ketoneBand).toBe(band);
  });

  it('allows a dose at exactly 120 minutes and blocks it at 119', () => {
    const allowed = assess(
      makeInput({ bloodKetoneMmol: 1.2, glucoseMmol: 16, minutesSinceRapidInsulin: 120 }),
      makeProfile(),
      NOW,
    );
    const blocked = assess(
      makeInput({ bloodKetoneMmol: 1.2, glucoseMmol: 16, minutesSinceRapidInsulin: 119 }),
      makeProfile(),
      NOW,
    );
    expect(allowed.dose.canGiveNow).toBe(true);
    expect(blocked.dose.canGiveNow).toBe(false);
  });
});

describe('dose precision', () => {
  it('preserves 0.05 U pump steps with two decimals everywhere', () => {
    const result = assess(
      makeInput({ bloodKetoneMmol: 0.8, glucoseMmol: 15 }),
      makeProfile({ regimen: 'pump', tddUnits: 25 }),
      NOW,
    );

    expect(result.dose.unitsLow).toBe(1.25);
    expect(result.dose.unitsHigh).toBe(2.5);
    expect(formatUnits(1.25)).toBe('1.25 U');
    expect(formatRange(1.25, 2.5)).toBe('1.25–2.50 U');
    expect(formatRange(2, 2)).toBe('2.00 U');

    const giveAction = result.actions.find((action) => action.id === 'supplemental-dose');
    expect(giveAction?.title).toBe('Give 1.25–2.50 U rapid-acting insulin');
    expect(result.summary).toContain('1.25–2.50 U');

    const copied = buildSummaryText(result);
    expect(copied).toContain('Supplemental insulin: 1.25–2.50 U');
    expect(copied).not.toContain('1.3 U');
  });

  it('orders the copied summary with safety notes before red flags', () => {
    const result = assess(
      makeInput({ bloodKetoneMmol: 0.8, glucoseMmol: 15 }),
      makeProfile(),
      NOW,
    );
    const copied = buildSummaryText(result);

    expect(copied).toContain('Action plan:');
    expect(copied).toContain('Safety notes:');
    expect(copied).toContain('Red flags:');
    expect(copied.indexOf('Action plan:')).toBeLessThan(copied.indexOf('Safety notes:'));
    expect(copied.indexOf('Safety notes:')).toBeLessThan(copied.indexOf('Red flags:'));
    expect(copied).toContain('SokeriShield supports');
  });
});

describe('safety overrides', () => {
  it('treats low glucose first and withholds correction insulin', () => {
    const result = assess(
      makeInput({ bloodKetoneMmol: 0.8, glucoseMmol: 3.2 }),
      makeProfile(),
      NOW,
    );
    expect(result.triage).toBe('urgent');
    expect(result.dose.available).toBe(false);
    expect(result.monitoring.glucoseMinutes).toBe(15);
    expect(result.actions.some((action) => action.id === 'hypo')).toBe(true);
  });

  it('escalates pump users with raised ketones and tells them to use a pen', () => {
    const result = assess(
      makeInput({ bloodKetoneMmol: 0.8, glucoseMmol: 12 }),
      makeProfile({ regimen: 'pump' }),
      NOW,
    );
    expect(result.triage).toBe('urgent');
    expect(result.actions.some((action) => action.id === 'pump-site')).toBe(true);
  });

  it('escalates a missed basal dose when ketones are raised', () => {
    const result = assess(
      makeInput({ bloodKetoneMmol: 0.8, glucoseMmol: 12, basalGiven: false }),
      makeProfile(),
      NOW,
    );
    expect(result.triage).toBe('urgent');
    expect(result.actions.some((action) => action.id === 'basal')).toBe(true);
  });

  it('requires emergency care for DKA symptoms with raised ketones', () => {
    const result = assess(
      makeInput({
        bloodKetoneMmol: 1.6,
        glucoseMmol: 22,
        symptoms: { ...EMPTY_SYMPTOMS, rapidBreathing: true, fruityBreath: true },
      }),
      makeProfile(),
      NOW,
    );
    expect(result.triage).toBe('emergency');
    expect(result.actions[0].id).toBe('call-emergency');
  });
});

describe('fluids and monitoring', () => {
  it('uses sugar-containing fluids when glucose is low', () => {
    const plan = buildFluidPlan(4, 20, 'child');
    expect(plan.label).toBe('Sugar-containing fluids');
    expect(plan.mlPerHourLow).toBe(100);
    expect(plan.mlPerHourHigh).toBe(150);
  });

  it('uses sugar-free fluids when glucose is high', () => {
    const plan = buildFluidPlan(15, 30, 'child');
    expect(plan.label).toBe('Sugar-free fluids');
    expect(plan.mlPerHourLow).toBe(100);
  });

  it('sets 2-hour ketone checks for moderate ketones and a 1-hour target for high ketones', () => {
    const moderate = assess(makeInput({ bloodKetoneMmol: 1.2, glucoseMmol: 16 }), makeProfile(), NOW);
    expect(moderate.monitoring.ketoneMinutes).toBe(120);
    expect(moderate.monitoring.nextCheckAt).toBe('2026-01-01T12:00:00.000Z');

    const high = assess(makeInput({ bloodKetoneMmol: 2.4, glucoseMmol: 18 }), makeProfile(), NOW);
    expect(high.monitoring.ketoneMinutes).toBe(60);
  });
});

describe('ketone trend measurement types', () => {
  it('ignores a previous reading when the current ketones came from a urine dipstick', () => {
    const result = assess(
      makeInput({
        ketoneType: 'urine',
        bloodKetoneMmol: null,
        urineKetone: 'small',
        previousKetoneMmol: 0.4,
        supplementalDosesGiven: 2,
        glucoseMmol: 16,
      }),
      makeProfile(),
      NOW,
    );
    expect(result.ketoneTrend).toBe('unknown');
    expect(result.ketonesNotFalling).toBe(true);
    expect(result.triage).toBe('urgent');
    expect(doseDisposition(result.dose)).toBe('wait');
  });

  it('keeps the trend for two blood-ketone readings', () => {
    const result = assess(
      makeInput({ bloodKetoneMmol: 1.2, previousKetoneMmol: 2.0, glucoseMmol: 16 }),
      makeProfile(),
      NOW,
    );
    expect(result.ketoneTrend).toBe('falling');
  });
});

describe('units and validation', () => {
  it('converts glucose units accurately', () => {
    expect(Math.round(mmolToMgdl(10))).toBe(180);
    expect(mgdlToMmol(180)).toBeCloseTo(9.99, 1);
  });

  it('rejects implausible readings', () => {
    const issues = validateAssessment(
      makeInput({ glucoseMmol: 0, bloodKetoneMmol: 12 }),
      makeProfile({ tddUnits: 0 }),
    );
    expect(issues.map((issue) => issue.field)).toEqual(expect.arrayContaining(['glucose', 'ketones', 'tdd']));
  });
});
