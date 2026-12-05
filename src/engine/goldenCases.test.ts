import { describe, expect, it } from 'vitest';
import { GOLDEN_CASES, evaluateGoldenCase } from './goldenCases';

describe('golden clinical cases', () => {
  it('has a unique id for every case', () => {
    const ids = GOLDEN_CASES.map((testCase) => testCase.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('covers every traceability row from C-01 to C-23', () => {
    const rows = new Set(GOLDEN_CASES.map((testCase) => testCase.reviewRow));
    for (let index = 1; index <= 23; index += 1) {
      expect(rows.has(`C-${String(index).padStart(2, '0')}`)).toBe(true);
    }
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
