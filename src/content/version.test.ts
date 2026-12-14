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
