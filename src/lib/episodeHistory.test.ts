import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE, EMPTY_SYMPTOMS, type AssessmentResult } from '../engine';
import { recentEpisodeContext } from './episodeHistory';
import type { LogEntry } from './storage';

function makeEntry(
  createdAt: string,
  options: {
    ketoneMmol?: number;
    ketoneType?: 'blood' | 'urine';
    urineKetone?: 'negative' | 'trace' | 'small' | 'moderate' | 'large';
    available?: boolean;
    canGiveNow?: boolean;
    doseGiven?: boolean;
  } = {},
): LogEntry {
  const {
    ketoneMmol = 1.2,
    ketoneType = 'blood',
    urineKetone = 'small',
    available = true,
    canGiveNow = true,
    doseGiven,
  } = options;
  return {
    id: createdAt,
    createdAt,
    triage: 'caution',
    glucoseMmol: 16,
    ketoneMmol,
    ketoneLabel: 'Raised',
    doseUnitsHigh: 2,
    ...(doseGiven === undefined ? {} : { doseGiven }),
    result: {
      createdAt,
      ketoneMmol,
      input: {
        glucoseMmol: 16,
        ketoneType,
        bloodKetoneMmol: ketoneType === 'blood' ? ketoneMmol : null,
        urineKetone: ketoneType === 'urine' ? urineKetone : null,
        trend: 'steady',
        symptoms: { ...EMPTY_SYMPTOMS },
        basalGiven: true,
        minutesSinceRapidInsulin: 180,
        cgmInUse: false,
      },
      profile: { ...DEFAULT_PROFILE },
      dose: { available, canGiveNow, unitsHigh: 2 },
    } as unknown as AssessmentResult,
  };
}

const NOW = new Date('2026-12-05T12:00:00.000Z');

describe('recentEpisodeContext', () => {
  it('returns an empty context with no history', () => {
    const context = recentEpisodeContext([], NOW);
    expect(context.previousKetoneMmol).toBeNull();
    expect(context.supplementalDosesGiven).toBe(0);
    expect(context.lastConfirmedDoseAt).toBeNull();
  });

  it('uses the newest check inside the 12-hour window as the previous reading', () => {
    const context = recentEpisodeContext(
      [
        makeEntry('2026-12-05T11:00:00.000Z', { ketoneMmol: 1.4 }),
        makeEntry('2026-12-04T20:00:00.000Z', { ketoneMmol: 0.8 }),
      ],
      NOW,
    );
    expect(context.previousKetoneMmol).toBe(1.4);
    expect(context.previousAt).toBe('2026-12-05T11:00:00.000Z');
  });

  it('ignores checks older than the episode window', () => {
    const context = recentEpisodeContext(
      [makeEntry('2026-12-04T20:00:00.000Z', { ketoneMmol: 2.4 })],
      NOW,
    );
    expect(context.previousKetoneMmol).toBeNull();
    expect(context.supplementalDosesGiven).toBe(0);
  });

  it('counts give plans in the episode but not a plan recorded as not given', () => {
    const context = recentEpisodeContext(
      [
        makeEntry('2026-12-05T11:00:00.000Z', { doseGiven: true }),
        makeEntry('2026-12-05T09:00:00.000Z', { doseGiven: false }),
        makeEntry('2026-12-05T07:00:00.000Z', { available: false }),
      ],
      NOW,
    );
    expect(context.supplementalDosesGiven).toBe(1);
  });

  it('does not offer a urine dipstick as the previous blood ketone', () => {
    const context = recentEpisodeContext(
      [makeEntry('2026-12-05T11:00:00.000Z', { ketoneType: 'urine', ketoneMmol: 0.8 })],
      NOW,
    );
    expect(context.previousKetoneMmol).toBeNull();
    expect(context.previousAt).toBeNull();
    expect(context.urineKetoneSkippedAt).toBe('2026-12-05T11:00:00.000Z');
  });

  it('does not fall back to an older blood-ketone check when the last check was urine', () => {
    const context = recentEpisodeContext(
      [
        makeEntry('2026-12-05T11:00:00.000Z', { ketoneType: 'urine', ketoneMmol: 0.8 }),
        makeEntry('2026-12-05T09:00:00.000Z', { ketoneMmol: 1.4 }),
      ],
      NOW,
    );
    expect(context.previousKetoneMmol).toBeNull();
    expect(context.previousAt).toBeNull();
    expect(context.urineKetoneSkippedAt).toBe('2026-12-05T11:00:00.000Z');
  });

  it('does not report a skipped urine check when the newest check used blood ketones', () => {
    const context = recentEpisodeContext(
      [
        makeEntry('2026-12-05T11:00:00.000Z', { ketoneMmol: 1.4 }),
        makeEntry('2026-12-05T09:00:00.000Z', { ketoneType: 'urine', ketoneMmol: 0.8 }),
      ],
      NOW,
    );
    expect(context.previousKetoneMmol).toBe(1.4);
    expect(context.urineKetoneSkippedAt).toBeNull();
  });

  it('reports the last confirmed dose time', () => {
    const context = recentEpisodeContext(
      [
        makeEntry('2026-12-05T11:00:00.000Z', { doseGiven: true }),
        makeEntry('2026-12-05T09:00:00.000Z'),
      ],
      NOW,
    );
    expect(context.lastConfirmedDoseAt).toBe('2026-12-05T11:00:00.000Z');
    expect(context.lastConfirmedDoseUnits).toBe(2);
  });
});
