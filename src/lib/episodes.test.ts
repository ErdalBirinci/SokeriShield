import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE, EMPTY_SYMPTOMS, type AssessmentResult } from '../engine';
import { groupEpisodes } from './episodes';
import type { LogEntry } from './storage';

function makeEntry(
  createdAt: string,
  options: {
    ketoneMmol?: number;
    triage?: LogEntry['triage'];
    available?: boolean;
    canGiveNow?: boolean;
    unitsHigh?: number | null;
    doseGiven?: boolean;
  } = {},
): LogEntry {
  const {
    ketoneMmol = 0.8,
    triage = 'caution',
    available = true,
    canGiveNow = true,
    unitsHigh = 2,
    doseGiven,
  } = options;

  return {
    id: createdAt,
    createdAt,
    triage,
    glucoseMmol: 15,
    ketoneMmol,
    ketoneLabel: 'Slightly raised',
    doseUnitsHigh: unitsHigh,
    ...(doseGiven === undefined ? {} : { doseGiven }),
    result: {
      createdAt,
      triage,
      glucoseMmol: 15,
      ketoneMmol,
      ketoneLabel: 'Slightly raised',
      input: {
        glucoseMmol: 15,
        ketoneType: 'blood',
        bloodKetoneMmol: ketoneMmol,
        urineKetone: null,
        trend: 'steady',
        symptoms: { ...EMPTY_SYMPTOMS },
        basalGiven: true,
        minutesSinceRapidInsulin: 180,
        cgmInUse: false,
      },
      profile: {
        ...DEFAULT_PROFILE,
        emergencyNumber: '',
        diabetesTeamPhone: '',
      },
      dose: {
        available,
        canGiveNow,
        unitsHigh,
      },
    } as unknown as AssessmentResult,
  };
}

describe('groupEpisodes', () => {
  it('returns no episodes for an empty history', () => {
    expect(groupEpisodes([])).toEqual([]);
  });

  it('joins checks that are 12 hours apart or less', () => {
    const episodes = groupEpisodes([
      makeEntry('2026-01-02T12:00:00.000Z'),
      makeEntry('2026-01-02T00:00:00.000Z'),
    ]);
    expect(episodes).toHaveLength(1);
    expect(episodes[0].count).toBe(2);
  });

  it('starts a new episode when the gap is greater than 12 hours', () => {
    const episodes = groupEpisodes([
      makeEntry('2026-01-02T12:00:01.000Z'),
      makeEntry('2026-01-02T00:00:00.000Z'),
    ]);
    expect(episodes).toHaveLength(2);
    expect(episodes[0].entries[0].createdAt).toBe('2026-01-02T12:00:01.000Z');
  });

  it('totals only doses whose disposition is give', () => {
    const episodes = groupEpisodes([
      makeEntry('2026-01-02T12:00:00.000Z', { unitsHigh: 2.5 }),
      makeEntry('2026-01-02T10:00:00.000Z', { canGiveNow: false, unitsHigh: 3 }),
      makeEntry('2026-01-02T08:00:00.000Z', { available: false, unitsHigh: null }),
    ]);
    expect(episodes[0].totalGivenUnits).toBe(2.5);
  });

  it('excludes a plan the caregiver recorded as not given', () => {
    const episodes = groupEpisodes([
      makeEntry('2026-01-02T12:00:00.000Z', { unitsHigh: 2.5, doseGiven: true }),
      makeEntry('2026-01-02T10:00:00.000Z', { unitsHigh: 3, doseGiven: false }),
      makeEntry('2026-01-02T08:00:00.000Z', { unitsHigh: 2 }),
    ]);
    expect(episodes[0].totalGivenUnits).toBe(4.5);
  });

  it('reports the highest ketone and triage counts for an episode', () => {
    const episodes = groupEpisodes([
      makeEntry('2026-01-02T12:00:00.000Z', { ketoneMmol: 1.2, triage: 'urgent' }),
      makeEntry('2026-01-02T10:00:00.000Z', { ketoneMmol: 2.4, triage: 'emergency' }),
      makeEntry('2026-01-02T08:00:00.000Z', { ketoneMmol: 0.4, triage: 'stable' }),
    ]);
    expect(episodes[0].maxKetone).toBe(2.4);
    expect(episodes[0].triageCounts).toEqual({
      stable: 1,
      caution: 0,
      urgent: 1,
      emergency: 1,
    });
  });
});
