import { describe, expect, it } from 'vitest';
import { GOLDEN_CASES, evaluateGoldenCase } from './goldenCases';

describe('golden clinical cases', () => {
  it('has a unique id for every case', () => {
    const ids = GOLDEN_CASES.map((testCase) => testCase.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('covers every traceability row that has a golden case', () => {
    // C-24 is a storage/UI rule (dose records never change the plan), covered by
    // importValidation.test.ts and episodes.test.ts instead of the engine fixtures.
    const expectedRows = [
      ...Array.from({ length: 23 }, (_, index) => `C-${String(index + 1).padStart(2, '0')}`),
      'C-25',
    ];
    const rows = new Set(GOLDEN_CASES.map((testCase) => testCase.reviewRow));
    expectedRows.forEach((row) => expect(rows.has(row)).toBe(true));
  });

  it.each(GOLDEN_CASES)('$id $title', (testCase) => {
    const outcome = evaluateGoldenCase(testCase);
    expect(outcome.failures).toEqual([]);
    expect(outcome.passed).toBe(true);
  });

  it('is deterministic across repeated runs', () => {
    const first = GOLDEN_CASES.map((testCase) =>
      JSON.stringify(evaluateGoldenCase(testCase).failures),
    );
    const second = GOLDEN_CASES.map((testCase) =>
      JSON.stringify(evaluateGoldenCase(testCase).failures),
    );
    expect(second).toEqual(first);
  });
});
