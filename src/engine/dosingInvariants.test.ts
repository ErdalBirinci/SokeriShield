import { describe, expect, it } from 'vitest';
import { assess, SUPPLEMENT_INTERVAL_MINUTES } from './rules';
import { goldenInput, goldenProfile } from './goldenCases';

/**
 * The dosing invariants every Sokeri tool is held to — the same six rules as
 * Sport, Jet and Tune:
 *
 *   1. the same input always produces the same disposition;
 *   2. no dose is negative, NaN or infinite;
 *   3. when an input the calculation needs is missing, no dose is invented;
 *   4. the caps the review form states are the caps the code applies;
 *   5. where the underlying rule is monotone, the output is monotone too;
 *   6. every dose lands on the engine's own rounding step.
 */
const NOW = new Date('2026-12-07T03:00:00.000Z');
const run = (input = {}, profile = {}) =>
  assess(goldenInput(input), goldenProfile(profile), NOW);

describe('dosing invariants', () => {
  it('1 — the same input always produces the same disposition', () => {
    const first = JSON.stringify(run({ bloodKetoneMmol: 1.2, glucoseMmol: 16 }));
    const second = JSON.stringify(run({ bloodKetoneMmol: 1.2, glucoseMmol: 16 }));
    expect(second).toBe(first);
  });

  it('2 — no dose is negative, NaN or infinite', () => {
    for (const ketones of [0, 0.7, 1.2, 2.0, 3.5]) {
      for (const glucose of [3.2, 5.5, 12, 22, 30]) {
        const { dose } = run({ bloodKetoneMmol: ketones, glucoseMmol: glucose });
        if (dose.available) {
          // When a dose is offered, both bounds must be real numbers: a missing
          // half of the range is what "available" is supposed to rule out.
          expect(dose.unitsLow).not.toBeNull();
          expect(dose.unitsHigh).not.toBeNull();
          for (const value of [dose.unitsLow as number, dose.unitsHigh as number]) {
            expect(Number.isFinite(value)).toBe(true);
            expect(value).toBeGreaterThanOrEqual(0);
          }
        } else {
          expect(dose.unitsLow).toBeNull();
          expect(dose.unitsHigh).toBeNull();
        }
        if (dose.unitsLow !== null && dose.unitsHigh !== null) {
          expect(dose.unitsHigh).toBeGreaterThanOrEqual(dose.unitsLow);
        }
      }
    }
  });

  it('3 — without a weight or a TDD the engine refuses to size a dose', () => {
    const { dose } = run(
      { bloodKetoneMmol: 1.8, glucoseMmol: 18 },
      { weightKg: null, tddUnits: null },
    );
    expect(dose.available).toBe(false);
    expect(dose.unitsLow).toBeNull();
    expect(dose.unitsHigh).toBeNull();
  });

  it('3b — nothing is given while glucose is low, or once ketones are critical', () => {
    const low = run({ bloodKetoneMmol: 0.2, glucoseMmol: 3.4 });
    expect(low.dose.canGiveNow).toBe(false);
    expect(low.dose.label).toMatch(/low/i);
    expect(low.dose.unitsHigh).toBeNull();

    const critical = run({ bloodKetoneMmol: 3.4, glucoseMmol: 20 });
    expect(critical.triage).toBe('emergency');
    expect(critical.dose.available).toBe(false);
    expect(critical.dose.canGiveNow).toBe(false);
  });

  it('4 — stacking inside the interval is planned but withheld', () => {
    const { dose } = run({
      bloodKetoneMmol: 1.2,
      glucoseMmol: 18,
      minutesSinceRapidInsulin: SUPPLEMENT_INTERVAL_MINUTES - 60,
    });
    expect(dose.available).toBe(true);
    expect(dose.canGiveNow).toBe(false);
    expect(dose.earliestRepeatAt).not.toBeNull();
    expect(dose.holdReason).toMatch(/2 hours/);
  });

  it('4b — two doses without a fall escalate instead of dosing again', () => {
    const { dose, triage } = run({
      bloodKetoneMmol: 1.2,
      previousKetoneMmol: 1.2,
      supplementalDosesGiven: 2,
      glucoseMmol: 18,
      minutesSinceRapidInsulin: 240,
    });
    expect(triage).toBe('urgent');
    expect(dose.canGiveNow).toBe(false);
    expect(dose.holdReason).toMatch(/diabetes team/);
  });

  it('4c — a large dose always demands confirmation', () => {
    // 20% of a 120 U TDD is 24 U: the precondition is asserted, not assumed, so
    // this test cannot pass by never reaching the guardrail.
    const { dose } = run(
      { bloodKetoneMmol: 2.0, glucoseMmol: 25 },
      { weightKg: 40, tddUnits: 120 },
    );
    expect(dose.available).toBe(true);
    expect(dose.unitsHigh).not.toBeNull();
    expect(dose.unitsHigh as number).toBeGreaterThanOrEqual(20);
    expect(dose.requiresConfirmation).toBe(true);
    expect(dose.confirmationReason).toMatch(/team/i);
    // The guardrail is a request for confirmation, not a clamp: the dose stands.
    expect(dose.unitsHigh as number).toBe(24);
  });

  it('5 — more ketones never mean less insulin', () => {
    const doses = [0.7, 1.2, 2.0].map(
      (bloodKetoneMmol) => run({ bloodKetoneMmol, glucoseMmol: 18 }).dose.unitsHigh ?? 0,
    );
    expect(doses[1]).toBeGreaterThanOrEqual(doses[0]);
    expect(doses[2]).toBeGreaterThanOrEqual(doses[1]);
  });

  it('6 — every dose lands on the regimen step', () => {
    for (const [regimen, step] of [
      ['pump', 0.05],
      ['pen', 0.5],
    ] as const) {
      const { dose } = run({ bloodKetoneMmol: 1.2, glucoseMmol: 19 }, { regimen });
      // A raised-ketone case with a weight and a TDD always produces a dose; if it
      // ever stops doing so, that is a finding, not a reason to skip the assertion.
      expect(dose.available).toBe(true);
      expect(dose.unitsLow).not.toBeNull();
      expect(dose.unitsHigh).not.toBeNull();
      for (const value of [dose.unitsLow as number, dose.unitsHigh as number]) {
        const remainder = Math.abs(value / step - Math.round(value / step));
        expect(remainder).toBeLessThan(1e-9);
      }
    }
  });
});
