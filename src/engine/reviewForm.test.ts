import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  KETONE_TREND_EPSILON,
  RED_FLAGS,
  RULE_VERSION,
  SUPPLEMENTAL_DOSE_ESCALATION_COUNT,
  SUPPLEMENT_INTERVAL_MINUTES,
} from './rules';

/**
 * The review form is the page a clinician signs, so it has to describe the engine
 * that is actually running. Quoting the constants from the code in a test is the
 * only way to know that the form has not silently drifted from the rules.
 */
const form = readFileSync(new URL('../../docs/clinical-review/review-form.md', import.meta.url), 'utf8');

describe('clinical review form', () => {
  it('names the rule version the reviewer is signing off', () => {
    expect(form).toContain(`Rule table version | ${RULE_VERSION}`);
  });

  it('quotes every constant a reviewer has to approve', () => {
    expect(form).toContain('120 minutes');
    expect(form).toContain(String(SUPPLEMENT_INTERVAL_MINUTES));
    expect(form).toContain('Two supplemental doses');
    expect(form).toContain(String(SUPPLEMENTAL_DOSE_ESCALATION_COUNT));
    expect(form).toContain(`A change of ${KETONE_TREND_EPSILON} mmol/L`);
  });

  it('lists every red flag verbatim, so the family reads what the engine holds', () => {
    for (const flag of RED_FLAGS) expect(form).toContain(flag);
  });

  it('covers every ketone band and every supplemental percentage', () => {
    for (const band of ['normal below 0.6', 'mildly raised 0.6–0.9', 'raised 1.0–1.4', 'high\n1.5–2.9', '3.0 mmol/L and above']) {
      expect(form).toContain(band);
    }
    for (const percent of ['5–10%', '10%', '20%']) expect(form).toContain(percent);
    for (const perKg of ['0.05–0.1', '0.1', '0.2']) expect(form).toContain(perKg);
  });

  it('cannot be approved by the maintainer alone', () => {
    expect(form).toContain('Nothing\nhere may be marked APPROVED by the maintainer');
    for (const role of ['Paediatric diabetes clinician', 'Diabetes specialist nurse or educator', 'Product owner', 'Safety / quality reviewer']) {
      expect(form).toContain(role);
    }
  });
});
