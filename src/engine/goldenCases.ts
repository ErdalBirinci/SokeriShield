import {
  DEFAULT_PROFILE,
  EMPTY_SYMPTOMS,
  type AssessmentInput,
  type KetoneBand,
  type KetoneTrend,
  type Profile,
  type Triage,
} from './types';
import { SUPPLEMENT_INTERVAL_MINUTES, assess, doseDisposition, type DoseDisposition } from './rules';

/**
 * Fixed, human-reviewable scenarios used by:
 * - `goldenCases.test.ts` (snapshot-style regression of the whole matrix),
 * - the in-app diagnostics self-test (no personal data involved),
 * - `docs/golden-cases.md` (the clinical review package).
 *
 * These cases are engineering fixtures, not clinical evidence. Every case maps
 * to a row in `docs/clinical-review.md` and stays UNREVIEWED until a clinician
 * signs it off.
 */

export const GOLDEN_NOW = '2026-12-05T03:00:00.000Z';

export function goldenProfile(overrides: Partial<Profile> = {}): Profile {
  return { ...DEFAULT_PROFILE, weightKg: 30, tddUnits: 20, ...overrides };
}

export function goldenInput(overrides: Partial<AssessmentInput> = {}): AssessmentInput {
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
    previousKetoneMmol: null,
    supplementalDosesGiven: 0,
    ...overrides,
  };
}

export interface GoldenExpectation {
  triage?: Triage;
  ketoneBand?: KetoneBand;
  disposition?: DoseDisposition;
  unitsLow?: number | null;
  unitsHigh?: number | null;
  canGiveNow?: boolean;
  requiresConfirmation?: boolean;
  ketoneTrend?: KetoneTrend;
  ketonesNotFalling?: boolean;
  actionIds?: string[];
  absentActionIds?: string[];
  warningIncludes?: string;
  summaryIncludes?: string;
  explanationIncludes?: string;
  fluidsLabel?: string;
  fluidsLow?: number;
  fluidsHigh?: number;
  glucoseMinutes?: number;
  ketoneMinutes?: number;
  earliestRepeatAt?: string | null;
  contactActionId?: string;
  contactPhone?: string;
}

export interface GoldenCase {
  id: string;
  title: string;
  reviewRow: string;
  input: AssessmentInput;
  profile: Profile;
  now: string;
  expect: GoldenExpectation;
}

export const GOLDEN_CASES: GoldenCase[] = [
  {
    id: 'C-01a',
    title: 'Ketones 0.59 mmol/L stay in the normal band',
    reviewRow: 'C-01',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 0.59, glucoseMmol: 15 }),
    now: GOLDEN_NOW,
    expect: { ketoneBand: 'normal', triage: 'caution', disposition: 'none' },
  },
  {
    id: 'C-01b',
    title: 'Ketones 0.60 mmol/L start the mild band',
    reviewRow: 'C-01',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 0.6, glucoseMmol: 15 }),
    now: GOLDEN_NOW,
    expect: {
      ketoneBand: 'mild',
      triage: 'caution',
      disposition: 'give',
      unitsLow: 1,
      unitsHigh: 2,
    },
  },
  {
    id: 'C-01c',
    title: 'Ketones 1.0 mmol/L start the moderate band',
    reviewRow: 'C-01',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 1.0, glucoseMmol: 16 }),
    now: GOLDEN_NOW,
    expect: {
      ketoneBand: 'moderate',
      triage: 'caution',
      disposition: 'give',
      unitsLow: 2,
      unitsHigh: 2,
    },
  },
  {
    id: 'C-01d',
    title: 'Ketones 1.5 mmol/L start the high band and escalate',
    reviewRow: 'C-01',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 1.5, glucoseMmol: 18 }),
    now: GOLDEN_NOW,
    expect: {
      ketoneBand: 'high',
      triage: 'urgent',
      disposition: 'give',
      unitsLow: 4,
      unitsHigh: 4,
      actionIds: ['call-team'],
    },
  },
  {
    id: 'C-01e',
    title: 'Ketones 3.0 mmol/L are an emergency with no home dose',
    reviewRow: 'C-01',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 3.0, glucoseMmol: 20 }),
    now: GOLDEN_NOW,
    expect: {
      ketoneBand: 'critical',
      triage: 'emergency',
      disposition: 'none',
      actionIds: ['call-emergency'],
    },
  },
  {
    id: 'C-02a',
    title: 'Large urine ketones map to the critical band',
    reviewRow: 'C-02',
    profile: goldenProfile(),
    input: goldenInput({ ketoneType: 'urine', urineKetone: 'large', bloodKetoneMmol: null, glucoseMmol: 15 }),
    now: GOLDEN_NOW,
    expect: {
      ketoneBand: 'critical',
      triage: 'emergency',
      disposition: 'none',
      summaryIncludes: 'Large',
    },
  },
  {
    id: 'C-02b',
    title: 'Trace urine ketones stay stable at a normal glucose',
    reviewRow: 'C-02',
    profile: goldenProfile(),
    input: goldenInput({ ketoneType: 'urine', urineKetone: 'trace', bloodKetoneMmol: null, glucoseMmol: 6 }),
    now: GOLDEN_NOW,
    expect: { ketoneBand: 'normal', triage: 'stable', disposition: 'none' },
  },
  {
    id: 'C-03a',
    title: 'Unconsciousness is an emergency even with normal numbers',
    reviewRow: 'C-03',
    profile: goldenProfile(),
    input: goldenInput({ symptoms: { ...EMPTY_SYMPTOMS, unconsciousOrSeizure: true } }),
    now: GOLDEN_NOW,
    expect: { triage: 'emergency', disposition: 'none', actionIds: ['call-emergency'] },
  },
  {
    id: 'C-03b',
    title: 'Laboured breathing is an emergency with raised ketones',
    reviewRow: 'C-03',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 1.2, glucoseMmol: 18, symptoms: { ...EMPTY_SYMPTOMS, rapidBreathing: true } }),
    now: GOLDEN_NOW,
    expect: { triage: 'emergency', disposition: 'none' },
  },
  {
    id: 'C-03c',
    title: 'Vomiting with high ketones is an emergency',
    reviewRow: 'C-03',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 2.0, glucoseMmol: 18, symptoms: { ...EMPTY_SYMPTOMS, vomiting: true } }),
    now: GOLDEN_NOW,
    expect: { triage: 'emergency', disposition: 'none' },
  },
  {
    id: 'C-03d',
    title: 'Vomiting and unable to keep fluids with raised ketones is an emergency',
    reviewRow: 'C-03',
    profile: goldenProfile(),
    input: goldenInput({
      bloodKetoneMmol: 0.8,
      glucoseMmol: 12,
      symptoms: { ...EMPTY_SYMPTOMS, vomiting: true, cannotKeepFluids: true },
    }),
    now: GOLDEN_NOW,
    expect: { triage: 'emergency', disposition: 'none' },
  },
  {
    id: 'C-03e',
    title: 'Severe dehydration with raised ketones is an emergency',
    reviewRow: 'C-03',
    profile: goldenProfile(),
    input: goldenInput({
      bloodKetoneMmol: 0.8,
      glucoseMmol: 12,
      symptoms: { ...EMPTY_SYMPTOMS, severeDehydration: true },
    }),
    now: GOLDEN_NOW,
    expect: { triage: 'emergency', disposition: 'none' },
  },
  {
    id: 'C-04a',
    title: 'High ketones escalate to urgent review',
    reviewRow: 'C-04',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 1.8, glucoseMmol: 18 }),
    now: GOLDEN_NOW,
    expect: { triage: 'urgent', disposition: 'give', actionIds: ['call-team'] },
  },
  {
    id: 'C-04b',
    title: 'A pump with raised ketones escalates and requires pen correction',
    reviewRow: 'C-04',
    profile: goldenProfile({ regimen: 'pump' }),
    input: goldenInput({ bloodKetoneMmol: 0.8, glucoseMmol: 12 }),
    now: GOLDEN_NOW,
    expect: { triage: 'urgent', actionIds: ['call-team', 'pump-site'] },
  },
  {
    id: 'C-04c',
    title: 'Vomiting without raised ketones is still urgent',
    reviewRow: 'C-04',
    profile: goldenProfile(),
    input: goldenInput({ symptoms: { ...EMPTY_SYMPTOMS, vomiting: true } }),
    now: GOLDEN_NOW,
    expect: { triage: 'urgent', disposition: 'none', actionIds: ['call-team'] },
  },
  {
    id: 'C-04d',
    title: 'Glucose below 3.9 mmol/L is urgent and withholds correction insulin',
    reviewRow: 'C-04',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 0.8, glucoseMmol: 3.2 }),
    now: GOLDEN_NOW,
    expect: { triage: 'urgent', disposition: 'none', actionIds: ['hypo'], glucoseMinutes: 15 },
  },
  {
    id: 'C-04e',
    title: 'A missed basal dose with raised ketones is urgent',
    reviewRow: 'C-04',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 0.8, glucoseMmol: 12, basalGiven: false }),
    now: GOLDEN_NOW,
    expect: { triage: 'urgent', actionIds: ['basal'] },
  },
  {
    id: 'C-05',
    title: 'Mild ketones use 5–10% of TDD',
    reviewRow: 'C-05',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 0.8, glucoseMmol: 14 }),
    now: GOLDEN_NOW,
    expect: {
      unitsLow: 1,
      unitsHigh: 2,
      explanationIncludes: '20 U TDD × 5%',
      summaryIncludes: '1.00–2.00 U',
    },
  },
  {
    id: 'C-06',
    title: 'Moderate ketones use 10% of TDD',
    reviewRow: 'C-06',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 1.2, glucoseMmol: 16 }),
    now: GOLDEN_NOW,
    expect: { unitsLow: 2, unitsHigh: 2, summaryIncludes: '2.00 U' },
  },
  {
    id: 'C-07',
    title: 'High ketones use 20% of TDD',
    reviewRow: 'C-07',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 2.0, glucoseMmol: 18 }),
    now: GOLDEN_NOW,
    expect: { unitsLow: 4, unitsHigh: 4, triage: 'urgent' },
  },
  {
    id: 'C-08',
    title: 'Critical ketones never produce a home dose',
    reviewRow: 'C-08',
    profile: goldenProfile({ tddUnits: 40, weightKg: 40 }),
    input: goldenInput({ bloodKetoneMmol: 3.4, glucoseMmol: 24 }),
    now: GOLDEN_NOW,
    expect: { triage: 'emergency', disposition: 'none', unitsLow: null, unitsHigh: null },
  },
  {
    id: 'C-09',
    title: 'Pump dosing keeps 0.05 U steps and two decimals',
    reviewRow: 'C-09',
    profile: goldenProfile({ regimen: 'pump', tddUnits: 25 }),
    input: goldenInput({ bloodKetoneMmol: 0.8, glucoseMmol: 15 }),
    now: GOLDEN_NOW,
    expect: { unitsLow: 1.25, unitsHigh: 2.5, summaryIncludes: '1.25–2.50 U' },
  },
  {
    id: 'C-10',
    title: 'A dose inside the 2-hour window is withheld with an earliest repeat time',
    reviewRow: 'C-10',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 1.2, glucoseMmol: 16, minutesSinceRapidInsulin: 30 }),
    now: GOLDEN_NOW,
    expect: {
      disposition: 'wait',
      canGiveNow: false,
      earliestRepeatAt: new Date(
        new Date(GOLDEN_NOW).getTime() + (SUPPLEMENT_INTERVAL_MINUTES - 30) * 60000,
      ).toISOString(),
      absentActionIds: ['supplemental-dose'],
      actionIds: ['hold-dose'],
    },
  },
  {
    id: 'C-11',
    title: 'A usual correction from ISF uses the fixed 7.0 mmol/L target',
    reviewRow: 'C-11',
    profile: goldenProfile({ isfMmolPerUnit: 3 }),
    input: goldenInput({ bloodKetoneMmol: 0.3, glucoseMmol: 15 }),
    now: GOLDEN_NOW,
    expect: {
      disposition: 'give',
      unitsLow: 2.5,
      unitsHigh: 2.5,
      explanationIncludes: '(15 − 7) ÷ 3 = 2.67 U',
    },
  },
  {
    id: 'C-12',
    title: 'Hypoglycaemia is treated before any correction dose',
    reviewRow: 'C-12',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 0.8, glucoseMmol: 3.2 }),
    now: GOLDEN_NOW,
    expect: { disposition: 'none', actionIds: ['hypo'], glucoseMinutes: 15 },
  },
  {
    id: 'C-13',
    title: 'A missed basal dose is escalated when ketones are raised',
    reviewRow: 'C-13',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 0.8, glucoseMmol: 12, basalGiven: false }),
    now: GOLDEN_NOW,
    expect: { triage: 'urgent', actionIds: ['basal'] },
  },
  {
    id: 'C-14',
    title: 'A pump user with raised ketones gets site-failure advice',
    reviewRow: 'C-14',
    profile: goldenProfile({ regimen: 'pump' }),
    input: goldenInput({ bloodKetoneMmol: 0.8, glucoseMmol: 12 }),
    now: GOLDEN_NOW,
    expect: { actionIds: ['pump-site'], warningIncludes: 'give correction insulin by pen' },
  },
  {
    id: 'C-15a',
    title: 'High ketones are rechecked every hour',
    reviewRow: 'C-15',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 2.4, glucoseMmol: 18 }),
    now: GOLDEN_NOW,
    expect: { ketoneMinutes: 60, glucoseMinutes: 60 },
  },
  {
    id: 'C-15b',
    title: 'Normal ketones at a normal glucose are rechecked every 4 hours',
    reviewRow: 'C-15',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 0.2, glucoseMmol: 8 }),
    now: GOLDEN_NOW,
    expect: { ketoneMinutes: 240, glucoseMinutes: 240 },
  },
  {
    id: 'C-15c',
    title: 'Normal ketones with glucose 14 mmol/L or higher are checked every 2 hours',
    reviewRow: 'C-15',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 0.2, glucoseMmol: 15 }),
    now: GOLDEN_NOW,
    expect: { ketoneMinutes: 120, glucoseMinutes: 120 },
  },
  {
    id: 'C-16',
    title: 'Fluid volume uses maintenance with a paediatric hourly range',
    reviewRow: 'C-16',
    profile: goldenProfile({ weightKg: 30 }),
    input: goldenInput({ bloodKetoneMmol: 0.8, glucoseMmol: 15 }),
    now: GOLDEN_NOW,
    expect: { fluidsLow: 100, fluidsHigh: 150 },
  },
  {
    id: 'C-17a',
    title: 'Glucose below 4.5 mmol/L uses sugar-containing fluids',
    reviewRow: 'C-17',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 0.8, glucoseMmol: 4 }),
    now: GOLDEN_NOW,
    expect: { fluidsLabel: 'Sugar-containing fluids' },
  },
  {
    id: 'C-17b',
    title: 'Glucose in target uses sugar-free fluids plus carbohydrate if not eating',
    reviewRow: 'C-17',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 0.8, glucoseMmol: 8 }),
    now: GOLDEN_NOW,
    expect: { fluidsLabel: 'Sugar-free fluids, plus carbohydrate if eating' },
  },
  {
    id: 'C-17c',
    title: 'High glucose uses sugar-free fluids',
    reviewRow: 'C-17',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 0.8, glucoseMmol: 15 }),
    now: GOLDEN_NOW,
    expect: { fluidsLabel: 'Sugar-free fluids' },
  },
  {
    id: 'C-18',
    title: 'A dose above 0.2 U/kg requires explicit confirmation',
    reviewRow: 'C-18',
    profile: goldenProfile({ tddUnits: 100, weightKg: 30 }),
    input: goldenInput({ bloodKetoneMmol: 2.0, glucoseMmol: 20 }),
    now: GOLDEN_NOW,
    expect: {
      unitsHigh: 20,
      requiresConfirmation: true,
      warningIncludes: 'above 0.2 U/kg',
    },
  },
  {
    id: 'C-19',
    title: 'TDD and weight methods that disagree raise a warning',
    reviewRow: 'C-19',
    profile: goldenProfile({ tddUnits: 30, weightKg: 20 }),
    input: goldenInput({ bloodKetoneMmol: 2.0, glucoseMmol: 20 }),
    now: GOLDEN_NOW,
    expect: { warningIncludes: 'give different doses' },
  },
  {
    id: 'C-20a',
    title: 'Disposition is give for an available dose that can be given now',
    reviewRow: 'C-20',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 0.8, glucoseMmol: 14 }),
    now: GOLDEN_NOW,
    expect: { disposition: 'give' },
  },
  {
    id: 'C-20b',
    title: 'Disposition is wait inside the 2-hour window',
    reviewRow: 'C-20',
    profile: goldenProfile(),
    input: goldenInput({ bloodKetoneMmol: 0.8, glucoseMmol: 14, minutesSinceRapidInsulin: 30 }),
    now: GOLDEN_NOW,
    expect: { disposition: 'wait' },
  },
  {
    id: 'C-20c',
    title: 'Disposition is none when the engine will not size a dose',
    reviewRow: 'C-20',
    profile: goldenProfile({ tddUnits: null, weightKg: null }),
    input: goldenInput({ bloodKetoneMmol: 1.2, glucoseMmol: 16 }),
    now: GOLDEN_NOW,
    expect: { disposition: 'none', actionIds: ['missing-dose-input'] },
  },
  {
    id: 'C-21a',
    title: 'Age band caps the fluid target for a child',
    reviewRow: 'C-21',
    profile: goldenProfile({ ageBand: 'child', weightKg: 200 }),
    input: goldenInput({ bloodKetoneMmol: 0.2, glucoseMmol: 15 }),
    now: GOLDEN_NOW,
    expect: { fluidsLow: 200, fluidsHigh: 250 },
  },
  {
    id: 'C-21b',
    title: 'The adult fluid cap is higher than the child cap',
    reviewRow: 'C-21',
    profile: goldenProfile({ ageBand: 'adult', weightKg: 200 }),
    input: goldenInput({ bloodKetoneMmol: 0.2, glucoseMmol: 15 }),
    now: GOLDEN_NOW,
    expect: { fluidsLow: 240, fluidsHigh: 360 },
  },
  {
    id: 'C-22',
    title: 'A saved emergency number appears on the emergency action only',
    reviewRow: 'C-22',
    profile: goldenProfile({ emergencyNumber: '112' }),
    input: goldenInput({ bloodKetoneMmol: 3.2, glucoseMmol: 20 }),
    now: GOLDEN_NOW,
    expect: {
      triage: 'emergency',
      contactActionId: 'call-emergency',
      contactPhone: '112',
    },
  },
  {
    id: 'C-23a',
    title: 'Raised ketones that have not fallen after two doses escalate and withhold dosing',
    reviewRow: 'C-23',
    profile: goldenProfile(),
    input: goldenInput({
      bloodKetoneMmol: 1.2,
      previousKetoneMmol: 1.2,
      supplementalDosesGiven: 2,
      glucoseMmol: 16,
    }),
    now: GOLDEN_NOW,
    expect: {
      ketoneTrend: 'steady',
      ketonesNotFalling: true,
      triage: 'urgent',
      disposition: 'wait',
      unitsLow: 2,
      unitsHigh: 2,
      actionIds: ['ketones-not-falling'],
      absentActionIds: ['supplemental-dose'],
      warningIncludes: 'not fallen after two',
      summaryIncludes: 'do not give it yet',
    },
  },
  {
    id: 'C-23b',
    title: 'Falling ketones after two doses stay on the standard plan',
    reviewRow: 'C-23',
    profile: goldenProfile(),
    input: goldenInput({
      bloodKetoneMmol: 1.2,
      previousKetoneMmol: 2.0,
      supplementalDosesGiven: 2,
      glucoseMmol: 16,
    }),
    now: GOLDEN_NOW,
    expect: {
      ketoneTrend: 'falling',
      ketonesNotFalling: false,
      triage: 'caution',
      disposition: 'give',
    },
  },
  {
    id: 'C-23c',
    title: 'Rising ketones after two doses escalate',
    reviewRow: 'C-23',
    profile: goldenProfile(),
    input: goldenInput({
      bloodKetoneMmol: 1.2,
      previousKetoneMmol: 0.8,
      supplementalDosesGiven: 2,
      glucoseMmol: 16,
    }),
    now: GOLDEN_NOW,
    expect: { ketoneTrend: 'rising', ketonesNotFalling: true, triage: 'urgent', disposition: 'wait' },
  },
  {
    id: 'C-23d',
    title: 'One previous dose does not trigger the two-dose escalation',
    reviewRow: 'C-23',
    profile: goldenProfile(),
    input: goldenInput({
      bloodKetoneMmol: 1.2,
      previousKetoneMmol: 1.2,
      supplementalDosesGiven: 1,
      glucoseMmol: 16,
    }),
    now: GOLDEN_NOW,
    expect: { ketonesNotFalling: false, triage: 'caution', disposition: 'give' },
  },
  {
    id: 'C-24',
    title: 'Two doses with normal ketones do not trigger the escalation',
    reviewRow: 'C-23',
    profile: goldenProfile(),
    input: goldenInput({
      bloodKetoneMmol: 0.3,
      previousKetoneMmol: 0.3,
      supplementalDosesGiven: 2,
      glucoseMmol: 8,
    }),
    now: GOLDEN_NOW,
    expect: { ketonesNotFalling: false, triage: 'stable', disposition: 'none' },
  },
  {
    id: 'C-25a',
    title: 'Urine ketones leave the trend unknown instead of using an older blood reading',
    reviewRow: 'C-25',
    profile: goldenProfile(),
    input: goldenInput({
      ketoneType: 'urine',
      bloodKetoneMmol: null,
      urineKetone: 'small',
      // An older blood-ketone check exists in this episode, but the form leaves
      // the previous value empty because the last check used urine ketones.
      previousKetoneMmol: null,
      supplementalDosesGiven: 2,
      glucoseMmol: 16,
    }),
    now: GOLDEN_NOW,
    expect: {
      ketoneTrend: 'unknown',
      ketonesNotFalling: true,
      triage: 'urgent',
      disposition: 'wait',
    },
  },
];

export interface GoldenCaseFailure {
  caseId: string;
  title: string;
  failures: string[];
}

export interface GoldenCaseResult {
  id: string;
  title: string;
  reviewRow: string;
  passed: boolean;
  failures: string[];
}

function checkNumber(
  failures: string[],
  label: string,
  actual: number | null,
  expected: number | null | undefined,
) {
  if (expected === undefined) return;
  if (actual === null || expected === null) {
    if (actual !== expected) failures.push(`${label}: expected ${String(expected)}, got ${String(actual)}`);
    return;
  }
  if (Math.abs(actual - expected) > 0.0001) {
    failures.push(`${label}: expected ${expected}, got ${actual}`);
  }
}

export function evaluateGoldenCase(testCase: GoldenCase): GoldenCaseResult {
  const failures: string[] = [];
  const result = assess(testCase.input, testCase.profile, new Date(testCase.now));
  const expect = testCase.expect;

  if (expect.triage && result.triage !== expect.triage) {
    failures.push(`triage: expected ${expect.triage}, got ${result.triage}`);
  }
  if (expect.ketoneBand && result.ketoneBand !== expect.ketoneBand) {
    failures.push(`ketoneBand: expected ${expect.ketoneBand}, got ${result.ketoneBand}`);
  }
  if (expect.disposition && doseDisposition(result.dose) !== expect.disposition) {
    failures.push(
      `disposition: expected ${expect.disposition}, got ${doseDisposition(result.dose)}`,
    );
  }
  if (expect.ketoneTrend && result.ketoneTrend !== expect.ketoneTrend) {
    failures.push(`ketoneTrend: expected ${expect.ketoneTrend}, got ${result.ketoneTrend}`);
  }
  if (expect.ketonesNotFalling !== undefined && result.ketonesNotFalling !== expect.ketonesNotFalling) {
    failures.push(
      `ketonesNotFalling: expected ${expect.ketonesNotFalling}, got ${result.ketonesNotFalling}`,
    );
  }
  if (expect.canGiveNow !== undefined && result.dose.canGiveNow !== expect.canGiveNow) {
    failures.push(`canGiveNow: expected ${expect.canGiveNow}, got ${result.dose.canGiveNow}`);
  }
  if (
    expect.requiresConfirmation !== undefined &&
    result.dose.requiresConfirmation !== expect.requiresConfirmation
  ) {
    failures.push(
      `requiresConfirmation: expected ${expect.requiresConfirmation}, got ${result.dose.requiresConfirmation}`,
    );
  }
  if (expect.earliestRepeatAt !== undefined && result.dose.earliestRepeatAt !== expect.earliestRepeatAt) {
    failures.push(
      `earliestRepeatAt: expected ${String(expect.earliestRepeatAt)}, got ${String(result.dose.earliestRepeatAt)}`,
    );
  }

  checkNumber(failures, 'dose.unitsLow', result.dose.unitsLow, expect.unitsLow);
  checkNumber(failures, 'dose.unitsHigh', result.dose.unitsHigh, expect.unitsHigh);
  checkNumber(failures, 'fluids.mlPerHourLow', result.fluids.mlPerHourLow, expect.fluidsLow);
  checkNumber(failures, 'fluids.mlPerHourHigh', result.fluids.mlPerHourHigh, expect.fluidsHigh);
  checkNumber(failures, 'monitoring.glucoseMinutes', result.monitoring.glucoseMinutes, expect.glucoseMinutes);
  checkNumber(failures, 'monitoring.ketoneMinutes', result.monitoring.ketoneMinutes, expect.ketoneMinutes);

  if (expect.fluidsLabel && result.fluids.label !== expect.fluidsLabel) {
    failures.push(`fluids.label: expected "${expect.fluidsLabel}", got "${result.fluids.label}"`);
  }
  for (const id of expect.actionIds ?? []) {
    if (!result.actions.some((action) => action.id === id)) {
      failures.push(`missing action ${id}`);
    }
  }
  for (const id of expect.absentActionIds ?? []) {
    if (result.actions.some((action) => action.id === id)) {
      failures.push(`unexpected action ${id}`);
    }
  }
  if (expect.warningIncludes && !result.warnings.join(' ').includes(expect.warningIncludes)) {
    failures.push(`warnings do not include "${expect.warningIncludes}"`);
  }
  if (expect.summaryIncludes && !result.summary.includes(expect.summaryIncludes)) {
    failures.push(`summary does not include "${expect.summaryIncludes}"`);
  }
  if (
    expect.explanationIncludes &&
    !result.dose.explanation.join(' ').includes(expect.explanationIncludes)
  ) {
    failures.push(`explanation does not include "${expect.explanationIncludes}"`);
  }
  if (expect.contactActionId) {
    const action = result.actions.find((item) => item.id === expect.contactActionId);
    if (!action?.contact) {
      failures.push(`action ${expect.contactActionId} has no contact`);
    } else if (expect.contactPhone && action.contact.phone !== expect.contactPhone) {
      failures.push(
        `contact phone: expected ${expect.contactPhone}, got ${action.contact.phone}`,
      );
    }
  }

  return {
    id: testCase.id,
    title: testCase.title,
    reviewRow: testCase.reviewRow,
    passed: failures.length === 0,
    failures,
  };
}

export function evaluateGoldenCases(cases: GoldenCase[] = GOLDEN_CASES): GoldenCaseResult[] {
  return cases.map(evaluateGoldenCase);
}
