import { describe, expect, it } from 'vitest';
import sourceData from './sources.json';
import { SOURCES, SOURCES_VERIFIED_AT, sourcesAreStale } from './protocol';

describe('clinical source metadata', () => {
  it('has a verifiable ISO date and a sensible freshness window', () => {
    expect(Number.isFinite(new Date(SOURCES_VERIFIED_AT).getTime())).toBe(true);
    expect(sourceData.maxAgeDays).toBeGreaterThan(0);
    expect(sourceData.maxAgeDays).toBeLessThanOrEqual(730);
  });

  it('exposes every source to the Learn page', () => {
    expect(SOURCES).toHaveLength(sourceData.sources.length);
    SOURCES.forEach((source) => {
      expect(source.label.length).toBeGreaterThan(3);
      expect(source.href.startsWith('https://')).toBe(true);
    });
  });

  it('uses valid DOI links where a DOI is declared', () => {
    for (const source of sourceData.sources) {
      if (!source.doi) continue;
      expect(source.doi).toMatch(/^10\.\d{4,9}\/\S+$/);
      expect(source.url).toBe(`https://doi.org/${source.doi}`);
    }
  });

  it('reports staleness from an injected clock', () => {
    const verified = new Date(SOURCES_VERIFIED_AT);
    const fresh = new Date(verified.getTime() + 30 * 86400000);
    const old = new Date(verified.getTime() + (sourceData.maxAgeDays + 5) * 86400000);
    expect(sourcesAreStale(fresh)).toBe(false);
    expect(sourcesAreStale(old)).toBe(true);
  });
});
