/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { RULE_VERSION } from '../engine';

const SOURCES = import.meta.glob(['/src/**/*.ts', '/src/**/*.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const VERSION_LITERAL = /\bv\d+\.\d+\.\d+\b/;
const WRITTEN_ONCE = '/src/engine/rules.ts';

describe('the rule engine version', () => {
  it('is a three-part version', () => {
    expect(RULE_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  // The FAQ says the version and the source date appear on every printed
  // summary. That was false when it was written: the printed care plan and the
  // handover sheet carried neither. This holds the claim to the code.
  it('appears with the source date on every printed summary', () => {
    const printed = [
      '/src/components/AssessmentResult.tsx',
      '/src/pages/Handover.tsx',
      '/src/lib/summary.ts',
      '/src/lib/clinicianSummary.ts',
    ];

    for (const path of printed) {
      expect(SOURCES[path], `${path} should exist`).toBeTruthy();
      expect(SOURCES[path], `${path} should name the source check date`).toContain(
        'SOURCES_VERIFIED_AT',
      );
      expect(SOURCES[path], `${path} should name the rule engine version`).toMatch(
        /RULE_VERSION|ruleVersion/,
      );
    }
  });

  // One screen once typed an older number than another, because each screen
  // wrote the version itself. Every screen reads RULE_VERSION now; this stops the
  // next one from typing it again.
  it('is written once, in the rule engine', () => {
    const offenders = Object.keys(SOURCES)
      .filter((path) => path !== WRITTEN_ONCE && path !== '/src/content/version.test.ts')
      .filter((path) => VERSION_LITERAL.test(SOURCES[path]));

    expect(offenders).toEqual([]);
  });
});
