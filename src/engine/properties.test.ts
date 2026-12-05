import { describe, expect, it } from 'vitest';
import {
  EMPTY_SYMPTOMS,
  assess,
  doseDisposition,
  formatUnits,
  type AgeBand,
  type AssessmentInput,
  type Profile,
  type Symptoms,
} from './index';

/**
 * Seeded property-based checks. The generator is a small deterministic PRNG so
 * failures are reproducible from the printed seed; no new dependency is needed.
 */

const NOW = new Date('2026-12-05T03:00:00.000Z');
const ITERATIONS = 400;

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(random: () => number, values: readonly T[]): T {
  return values[Math.floor(random() * values.length)];
}

function between(random: () => number, low: number, high: number, digits = 1): number {
  const value = low + random() * (high - low);
  return Number(value.toFixed(digits));
}

function randomSymptoms(random: () => number): Symptoms {
  const symptoms: Symptoms = { ...EMPTY_SYMPTOMS };
  (Object.keys(symptoms) as (keyof Symptoms)[]).forEach((key) => {
    symptoms[key] = random() < 0.08;
  });
  return symptoms;
}

function randomInput(random: () => number): AssessmentInput {
  const useUrine = random() < 0.25;
  const urineOptions = ['negative', 'trace', 'small', 'moderate', 'large'] as const;
  const ketone = between(random, 0, 7, 1);
  return {
    glucoseMmol: between(random, 1.1, 30, 1),
    ketoneType: useUrine ? 'urine' : 'blood',
    bloodKetoneMmol: useUrine ? null : ketone,
    urineKetone: useUrine ? pick(random, urineOptions) : null,
    trend: pick(random, ['falling', 'steady', 'rising', 'unknown'] as const),
    symptoms: randomSymptoms(random),
    basalGiven: random() > 0.15,
    minutesSinceRapidInsulin: random() < 0.15 ? null : Math.floor(random() * 300),
    cgmInUse: random() < 0.4,
    previousKetoneMmol: random() < 0.5 ? null : between(random, 0, 7, 1),
    supplementalDosesGiven: Math.floor(random() * 4),
  };
}

function randomProfile(random: () => number): Profile {
  return {
    ageBand: pick(random, ['under5', 'child', 'teen', 'adult'] as AgeBand[]),
    weightKg: random() < 0.2 ? null : between(random, 8, 120, 1),
    tddUnits: random() < 0.2 ? null : between(random, 3, 140, 1),
    isfMmolPerUnit: random() < 0.5 ? null : between(random, 0.4, 8, 2),
    regimen: pick(random, ['mdi', 'pump'] as const),
    doseBasis: pick(random, ['tdd', 'weight'] as const),
    glucoseUnit: 'mmol',
    ketoneType: 'blood',
    targetLowMmol: 3.9,
    targetHighMmol: 10,
    emergencyNumber: '',
    diabetesTeamPhone: '',
  };
}

describe('rule engine invariants (property-based)', () => {
  it('never gives a home dose in an emergency or during hypoglycaemia', () => {
    const random = mulberry32(1001);
    for (let index = 0; index < ITERATIONS; index += 1) {
      const result = assess(randomInput(random), randomProfile(random), NOW);
      expect(result.triage).toBeDefined();
      if (result.triage === 'emergency' || result.input.glucoseMmol < 3.9) {
        expect(doseDisposition(result.dose)).not.toBe('give');
        expect(result.dose.canGiveNow).toBe(false);
      }
    }
  });

  it('applies the 2-hour rule to every available rapid-acting dose', () => {
    const random = mulberry32(2002);
    for (let index = 0; index < ITERATIONS; index += 1) {
      const input = randomInput(random);
      const profile = randomProfile(random);
      const result = assess(input, profile, NOW);
      if (
        result.dose.available &&
        input.minutesSinceRapidInsulin !== null &&
        input.minutesSinceRapidInsulin < 120 &&
        !result.ketonesNotFalling
      ) {
        expect(result.dose.canGiveNow).toBe(false);
        expect(result.dose.earliestRepeatAt).toBe(
          new Date(NOW.getTime() + (120 - input.minutesSinceRapidInsulin) * 60000).toISOString(),
        );
        expect(doseDisposition(result.dose)).toBe('wait');
        expect(result.actions.some((action) => action.id === 'supplemental-dose')).toBe(false);
      }
    }
  });

  it('keeps doses on the regimen grid, ordered and two-decimal formatted', () => {
    const random = mulberry32(3003);
    for (let index = 0; index < ITERATIONS; index += 1) {
      const profile = randomProfile(random);
      const result = assess(randomInput(random), profile, NOW);
      const { unitsLow, unitsHigh } = result.dose;
      if (unitsLow === null || unitsHigh === null) continue;

      const step = profile.regimen === 'pump' ? 0.05 : 0.5;
      expect(unitsLow).toBeGreaterThanOrEqual(0);
      expect(unitsHigh).toBeGreaterThanOrEqual(unitsLow);
      expect(Math.abs(unitsLow / step - Math.round(unitsLow / step))).toBeLessThan(1e-6);
      expect(Math.abs(unitsHigh / step - Math.round(unitsHigh / step))).toBeLessThan(1e-6);
      expect(formatUnits(unitsLow)).toMatch(/^\d+\.\d{2} U$/);
      expect(formatUnits(unitsHigh)).toMatch(/^\d+\.\d{2} U$/);
    }
  });

  it('is deterministic for identical inputs and clock time', () => {
    const random = mulberry32(4004);
    for (let index = 0; index < 100; index += 1) {
      const input = randomInput(random);
      const profile = randomProfile(random);
      expect(JSON.stringify(assess(input, profile, NOW))).toBe(
        JSON.stringify(assess(input, profile, NOW)),
      );
    }
  });

  it('produces complete, human-readable results without NaN or undefined', () => {
    const random = mulberry32(5005);
    for (let index = 0; index < ITERATIONS; index += 1) {
      const result = assess(randomInput(random), randomProfile(random), NOW);
      const text = [
        result.headline,
        result.summary,
        result.triageLabel,
        result.glucoseDisplay,
        result.ketoneDisplay,
        result.warnings.join(' '),
        result.actions.map((action) => `${action.title} ${action.detail}`).join(' '),
        result.rationale.map((item) => item.rule).join(' '),
      ].join(' ');
      expect(text).not.toMatch(/NaN|undefined|Infinity|\[object Object\]/);
      expect(result.summary.length).toBeGreaterThan(10);
      expect(result.actions.length).toBeGreaterThan(0);
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.redFlags.length).toBeGreaterThan(0);
    }
  });

  it('uses unique action ids and a valid recheck time', () => {
    const random = mulberry32(6006);
    for (let index = 0; index < ITERATIONS; index += 1) {
      const result = assess(randomInput(random), randomProfile(random), NOW);
      const ids = result.actions.map((action) => action.id);
      expect(new Set(ids).size).toBe(ids.length);
      const next = new Date(result.monitoring.nextCheckAt).getTime();
      expect(Number.isFinite(next)).toBe(true);
      expect(next).toBeGreaterThan(new Date(result.createdAt).getTime());
      expect(result.monitoring.glucoseMinutes).toBeGreaterThan(0);
      expect(result.monitoring.ketoneMinutes).toBeGreaterThan(0);
    }
  });

  it('escalates without offering a dose when ketones have not fallen after two doses', () => {
    const random = mulberry32(7007);
    for (let index = 0; index < ITERATIONS; index += 1) {
      const result = assess(randomInput(random), randomProfile(random), NOW);
      if (!result.ketonesNotFalling) continue;
      expect(result.ketoneBand).not.toBe('normal');
      expect(result.triage === 'urgent' || result.triage === 'emergency').toBe(true);
      expect(doseDisposition(result.dose)).not.toBe('give');
      if (result.triage === 'urgent') {
        expect(result.actions.some((action) => action.id === 'ketones-not-falling')).toBe(true);
      } else {
        expect(result.triage).toBe('emergency');
        expect(result.actions.some((action) => action.id === 'call-emergency')).toBe(true);
      }
      expect(result.warnings.join(' ')).toContain('not fallen');
    }
  });

  it('always protects a pump user with raised ketones', () => {
    const random = mulberry32(8008);
    for (let index = 0; index < ITERATIONS; index += 1) {
      const profile = { ...randomProfile(random), regimen: 'pump' as const };
      const input = { ...randomInput(random), ketoneType: 'blood' as const, urineKetone: null };
      if ((input.bloodKetoneMmol ?? 0) < 0.6) continue;
      const result = assess(input, profile, NOW);
      expect(result.actions.some((action) => action.id === 'pump-site')).toBe(true);
      expect(result.triage === 'urgent' || result.triage === 'emergency').toBe(true);
    }
  });

  it('keeps percentage-based doses inside the published bands', () => {
    const random = mulberry32(9009);
    for (let index = 0; index < ITERATIONS; index += 1) {
      const profile = { ...randomProfile(random), doseBasis: 'tdd' as const, tddUnits: 40 };
      const result = assess(randomInput(random), profile, NOW);
      if (!result.dose.available) continue;
      if (result.ketoneBand === 'normal' || result.ketoneBand === 'critical') continue;
      const allowed = {
        mild: [5, 10],
        moderate: [10, 10],
        high: [20, 20],
      } as const;
      const band = result.ketoneBand;
      expect(result.dose.percentLow).toBe(allowed[band][0]);
      expect(result.dose.percentHigh).toBe(allowed[band][1]);
    }
  });
});
