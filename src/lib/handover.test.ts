import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE, EMPTY_SYMPTOMS, assess, type AssessmentResult } from '../engine';
import { buildHandoverSheet } from './handover';
import type { LogEntry } from './storage';

const NOW = new Date('2026-12-05T12:00:00.000Z');

function makeLog(): LogEntry {
  const result: AssessmentResult = assess(
    {
      glucoseMmol: 16,
      ketoneType: 'blood',
      bloodKetoneMmol: 1.2,
      urineKetone: null,
      trend: 'steady',
      symptoms: { ...EMPTY_SYMPTOMS },
      basalGiven: true,
      minutesSinceRapidInsulin: 180,
      cgmInUse: false,
    },
    {
      ...DEFAULT_PROFILE,
      weightKg: 30,
      tddUnits: 20,
      emergencyNumber: '112',
      diabetesTeamPhone: '555 0100',
    },
    NOW,
  );
  return {
    id: 'log-1',
    createdAt: result.createdAt,
    triage: result.triage,
    glucoseMmol: 16,
    ketoneMmol: 1.2,
    ketoneLabel: result.ketoneLabel,
    doseUnitsHigh: result.dose.unitsHigh,
    result,
  };
}

describe('handover sheet', () => {
  it('includes the plan, contacts, bands and hard rules', () => {
    const profile = {
      ...DEFAULT_PROFILE,
      weightKg: 30,
      tddUnits: 20,
      emergencyNumber: '112',
      diabetesTeamPhone: '555 0100',
    };
    const sheet = buildHandoverSheet(profile, [makeLog()], NOW);

    expect(sheet.hasContacts).toBe(true);
    expect(sheet.text).toContain('Emergency: 112');
    expect(sheet.text).toContain('Diabetes team: 555 0100');
    expect(sheet.text).toContain('Do not repeat rapid-acting insulin within 2 hours');
    expect(sheet.text).toContain('change the infusion set and give correction by pen');
    expect(sheet.text).toContain('Red flags');
    expect(sheet.text).toContain('Fruity or acetone-smelling breath');
    expect(sheet.text).toContain('2.00 U');
    expect(sheet.text).toContain('Glucose: 16 mmol/L');
    expect(sheet.plan?.doseLine).toContain('Give 2.00 U');
  });

  it('leaves identifying fields blank instead of storing a name', () => {
    const sheet = buildHandoverSheet({ ...DEFAULT_PROFILE }, [], NOW);
    expect(sheet.text).toContain('Child: ____________________________');
    expect(sheet.text).toContain('For: ______________________________');
    expect(sheet.text).toContain('Last recorded plan: none on this device.');
    expect(sheet.text).not.toMatch(/NaN|undefined/);
  });

  it('warns when no contacts are saved', () => {
    const sheet = buildHandoverSheet({ ...DEFAULT_PROFILE }, [], NOW);
    expect(sheet.hasContacts).toBe(false);
    expect(sheet.text).toContain('Add the emergency number');
  });
});
