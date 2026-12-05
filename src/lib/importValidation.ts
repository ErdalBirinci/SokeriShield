import {
  DEFAULT_PROFILE,
  type AssessmentInput,
  type AssessmentResult,
  type DosePlan,
  type FluidPlan,
  type KetoneBand,
  type KetoneTrend,
  type MonitoringPlan,
  type Profile,
  type ProfileSnapshot,
  type Rationale,
  type Triage,
} from '../engine';

/**
 * Import validation for JSON backups.
 *
 * A backup can be old, hand-edited or truncated. Importing it must never crash
 * the result screen or feed implausible values back into the rule engine, so
 * every field is checked here instead of trusting the file shape.
 */

type Json = Record<string, unknown>;

const TRIAGES: readonly Triage[] = ['stable', 'caution', 'urgent', 'emergency'];
const KETONE_BANDS: readonly KetoneBand[] = ['normal', 'mild', 'moderate', 'high', 'critical'];
const KETONE_TRENDS: readonly KetoneTrend[] = ['falling', 'steady', 'rising', 'unknown'];
const ACTION_TONES = ['critical', 'warning', 'info', 'success'] as const;

const LIMITS = {
  glucoseMmol: [1.1, 40],
  ketoneMmol: [0, 8],
  weightKg: [2, 250],
  tddUnits: [1, 300],
  isf: [0.1, 30],
  target: [2, 15],
} as const;

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0 ? value : fallback;
}

function readNumberIn(value: unknown, range: readonly [number, number]): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (value < range[0] || value > range[1]) return null;
  return value;
}

function readIso(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? value : null;
}

function readStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

function readEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

export interface ProfileValidation {
  profile: Profile;
  repairs: string[];
}

export function validateImportedProfile(raw: unknown): ProfileValidation {
  const repairs: string[] = [];
  if (!isObject(raw)) {
    return { profile: { ...DEFAULT_PROFILE }, repairs: ['The profile was missing; defaults were used.'] };
  }

  const next: Profile = { ...DEFAULT_PROFILE };
  next.ageBand = readEnum(raw.ageBand, ['under5', 'child', 'teen', 'adult'] as const, next.ageBand);
  next.regimen = readEnum(raw.regimen, ['mdi', 'pump'] as const, next.regimen);
  next.doseBasis = readEnum(raw.doseBasis, ['tdd', 'weight'] as const, next.doseBasis);
  next.glucoseUnit = readEnum(raw.glucoseUnit, ['mmol', 'mgdl'] as const, next.glucoseUnit);
  next.ketoneType = readEnum(raw.ketoneType, ['blood', 'urine'] as const, next.ketoneType);

  const weight = raw.weightKg === null ? null : readNumberIn(raw.weightKg, LIMITS.weightKg);
  if (weight !== null) next.weightKg = weight;
  else if (raw.weightKg !== undefined && raw.weightKg !== null) {
    repairs.push('Weight was outside 2–250 kg and was cleared.');
  }

  const tdd = raw.tddUnits === null ? null : readNumberIn(raw.tddUnits, LIMITS.tddUnits);
  if (tdd !== null) next.tddUnits = tdd;
  else if (raw.tddUnits !== undefined && raw.tddUnits !== null) {
    repairs.push('Total daily dose was outside 1–300 U and was cleared.');
  }

  const isf = raw.isfMmolPerUnit === null ? null : readNumberIn(raw.isfMmolPerUnit, LIMITS.isf);
  if (isf !== null) next.isfMmolPerUnit = isf;
  else if (raw.isfMmolPerUnit !== undefined && raw.isfMmolPerUnit !== null) {
    repairs.push('Insulin sensitivity factor was outside 0.1–30 and was cleared.');
  }

  const low = readNumberIn(raw.targetLowMmol, LIMITS.target);
  const high = readNumberIn(raw.targetHighMmol, LIMITS.target);
  if (low !== null && high !== null && low < high) {
    next.targetLowMmol = low;
    next.targetHighMmol = high;
  } else if (raw.targetLowMmol !== undefined || raw.targetHighMmol !== undefined) {
    repairs.push('The target glucose range was invalid and the default 3.9–10 mmol/L was used.');
  }

  const emergency = typeof raw.emergencyNumber === 'string' ? raw.emergencyNumber.slice(0, 30) : '';
  const team = typeof raw.diabetesTeamPhone === 'string' ? raw.diabetesTeamPhone.slice(0, 30) : '';
  const phonePattern = /^[0-9+()\- ]*$/;
  if (phonePattern.test(emergency)) next.emergencyNumber = emergency;
  else repairs.push('The emergency number contained invalid characters and was cleared.');
  if (phonePattern.test(team)) next.diabetesTeamPhone = team;
  else repairs.push('The diabetes team phone contained invalid characters and was cleared.');

  return { profile: next, repairs };
}

function validateDose(raw: unknown, repairs: string[]): DosePlan {
  const source = isObject(raw) ? raw : {};
  const unitsLow = typeof source.unitsLow === 'number' && Number.isFinite(source.unitsLow) && source.unitsLow >= 0
    ? source.unitsLow
    : null;
  const unitsHigh = typeof source.unitsHigh === 'number' && Number.isFinite(source.unitsHigh) && source.unitsHigh >= 0
    ? source.unitsHigh
    : null;
  const available =
    typeof source.available === 'boolean' ? source.available : unitsLow !== null && unitsHigh !== null;

  if (available && (unitsLow === null || unitsHigh === null)) {
    repairs.push('A stored dose was incomplete and was marked unavailable.');
  }

  return {
    available: available && unitsLow !== null && unitsHigh !== null,
    basis: readEnum(source.basis, ['tdd', 'weight'] as const, 'tdd'),
    percentLow: readNumberIn(source.percentLow, [0, 100]) ?? 0,
    percentHigh: readNumberIn(source.percentHigh, [0, 100]) ?? 0,
    unitsLow,
    unitsHigh,
    weightUnitsLow:
      typeof source.weightUnitsLow === 'number' && Number.isFinite(source.weightUnitsLow)
        ? source.weightUnitsLow
        : null,
    weightUnitsHigh:
      typeof source.weightUnitsHigh === 'number' && Number.isFinite(source.weightUnitsHigh)
        ? source.weightUnitsHigh
        : null,
    tddUnitsLow:
      typeof source.tddUnitsLow === 'number' && Number.isFinite(source.tddUnitsLow)
        ? source.tddUnitsLow
        : null,
    tddUnitsHigh:
      typeof source.tddUnitsHigh === 'number' && Number.isFinite(source.tddUnitsHigh)
        ? source.tddUnitsHigh
        : null,
    earliestRepeatAt: readIso(source.earliestRepeatAt),
    canGiveNow: typeof source.canGiveNow === 'boolean' ? source.canGiveNow : true,
    holdReason: typeof source.holdReason === 'string' ? source.holdReason : null,
    usualCorrectionUnits:
      typeof source.usualCorrectionUnits === 'number' && Number.isFinite(source.usualCorrectionUnits)
        ? source.usualCorrectionUnits
        : null,
    label: readString(source.label, 'No supplemental dose'),
    explanation: readStringArray(source.explanation),
    requiresConfirmation: source.requiresConfirmation === true,
    confirmationReason:
      typeof source.confirmationReason === 'string' ? source.confirmationReason : null,
  };
}

function validateFluids(raw: unknown, repairs: string[]): FluidPlan {
  const source = isObject(raw) ? raw : {};
  const low = readNumberIn(source.mlPerHourLow, [0, 2000]);
  const high = readNumberIn(source.mlPerHourHigh, [0, 2000]);
  if (low === null || high === null) repairs.push('Stored fluid volumes were invalid and defaults were used.');
  return {
    mlPerHourLow: low ?? 100,
    mlPerHourHigh: high ?? 200,
    sipMlLow: readNumberIn(source.sipMlLow, [1, 100]) ?? 10,
    sipMlHigh: readNumberIn(source.sipMlHigh, [1, 100]) ?? 20,
    sipEveryMinutes: readNumberIn(source.sipEveryMinutes, [1, 120]) ?? 10,
    label: readString(source.label, 'Sugar-free fluids'),
    note: readString(source.note, 'Sip small amounts often.'),
  };
}

function validateMonitoring(raw: unknown, createdAt: string, repairs: string[]): MonitoringPlan {
  const source = isObject(raw) ? raw : {};
  const glucoseMinutes = readNumberIn(source.glucoseMinutes, [1, 1440]) ?? 120;
  const ketoneMinutes = readNumberIn(source.ketoneMinutes, [1, 1440]) ?? 120;
  let nextCheckAt = readIso(source.nextCheckAt);
  if (!nextCheckAt) {
    nextCheckAt = new Date(
      new Date(createdAt).getTime() + Math.min(glucoseMinutes, ketoneMinutes) * 60000,
    ).toISOString();
    repairs.push('A stored recheck time was invalid and was recalculated.');
  }
  return { glucoseMinutes, ketoneMinutes, nextCheckAt };
}

function validateActions(raw: unknown): AssessmentResult['actions'] {
  if (!Array.isArray(raw)) return [];
  const actions = raw.flatMap((item) => {
    if (!isObject(item)) return [];
    const id = readString(item.id, '');
    const title = readString(item.title, '');
    const detail = readString(item.detail, '');
    if (!id || !title) return [];
    const contact = isObject(item.contact)
      ? {
          label: readString(item.contact.label, 'Call'),
          phone: readString(item.contact.phone, ''),
        }
      : undefined;
    return [
      {
        id,
        title,
        detail,
        tone: readEnum(item.tone, ACTION_TONES, 'info'),
        ...(contact && contact.phone ? { contact } : {}),
      },
    ];
  });
  return actions;
}

function validateInput(raw: unknown, glucoseMmol: number, ketoneMmol: number): AssessmentInput {
  const source = isObject(raw) ? raw : {};
  const symptomsSource = isObject(source.symptoms) ? source.symptoms : {};
  const bool = (value: unknown): boolean => value === true;
  const minutes =
    typeof source.minutesSinceRapidInsulin === 'number' &&
    Number.isFinite(source.minutesSinceRapidInsulin) &&
    source.minutesSinceRapidInsulin >= 0
      ? source.minutesSinceRapidInsulin
      : null;
  const previous =
    typeof source.previousKetoneMmol === 'number' && Number.isFinite(source.previousKetoneMmol)
      ? source.previousKetoneMmol
      : null;
  const doses =
    typeof source.supplementalDosesGiven === 'number' &&
    Number.isInteger(source.supplementalDosesGiven) &&
    source.supplementalDosesGiven >= 0
      ? source.supplementalDosesGiven
      : 0;
  return {
    glucoseMmol,
    ketoneType: readEnum(source.ketoneType, ['blood', 'urine'] as const, 'blood'),
    bloodKetoneMmol: readNumberIn(source.bloodKetoneMmol, LIMITS.ketoneMmol) ?? ketoneMmol,
    urineKetone:
      typeof source.urineKetone === 'string' &&
      ['negative', 'trace', 'small', 'moderate', 'large'].includes(source.urineKetone)
        ? (source.urineKetone as AssessmentInput['urineKetone'])
        : null,
    trend: readEnum(source.trend, ['falling', 'steady', 'rising', 'unknown'] as const, 'unknown'),
    symptoms: {
      fever: bool(symptomsSource.fever),
      vomiting: bool(symptomsSource.vomiting),
      cannotKeepFluids: bool(symptomsSource.cannotKeepFluids),
      abdominalPain: bool(symptomsSource.abdominalPain),
      rapidBreathing: bool(symptomsSource.rapidBreathing),
      fruityBreath: bool(symptomsSource.fruityBreath),
      drowsyConfused: bool(symptomsSource.drowsyConfused),
      severeDehydration: bool(symptomsSource.severeDehydration),
      unconsciousOrSeizure: bool(symptomsSource.unconsciousOrSeizure),
    },
    basalGiven: source.basalGiven !== false,
    minutesSinceRapidInsulin: minutes,
    cgmInUse: bool(source.cgmInUse),
    previousKetoneMmol: previous,
    supplementalDosesGiven: doses,
  };
}

function validateSnapshot(raw: unknown): ProfileSnapshot {
  const source = isObject(raw) ? raw : {};
  return {
    ageBand: readEnum(source.ageBand, ['under5', 'child', 'teen', 'adult'] as const, 'child'),
    weightKg:
      typeof source.weightKg === 'number' && Number.isFinite(source.weightKg) ? source.weightKg : null,
    tddUnits:
      typeof source.tddUnits === 'number' && Number.isFinite(source.tddUnits) ? source.tddUnits : null,
    regimen: readEnum(source.regimen, ['mdi', 'pump'] as const, 'mdi'),
    doseBasis: readEnum(source.doseBasis, ['tdd', 'weight'] as const, 'tdd'),
    isfMmolPerUnit:
      typeof source.isfMmolPerUnit === 'number' && Number.isFinite(source.isfMmolPerUnit)
        ? source.isfMmolPerUnit
        : null,
    emergencyNumber: typeof source.emergencyNumber === 'string' ? source.emergencyNumber.slice(0, 30) : '',
    diabetesTeamPhone:
      typeof source.diabetesTeamPhone === 'string' ? source.diabetesTeamPhone.slice(0, 30) : '',
  };
}

export interface ResultValidation {
  result: AssessmentResult;
  repairs: string[];
}

export function validateImportedResult(raw: unknown): ResultValidation | null {
  if (!isObject(raw)) return null;
  const repairs: string[] = [];
  const inputSource = isObject(raw.input) ? raw.input : {};
  // Exports made before the input was stored could only carry the reading in
  // one place, so accept either location.
  const glucoseMmol =
    readNumberIn(raw.glucoseMmol, LIMITS.glucoseMmol) ??
    readNumberIn(inputSource.glucoseMmol, LIMITS.glucoseMmol);
  const ketoneMmol = readNumberIn(raw.ketoneMmol, LIMITS.ketoneMmol);
  const createdAt = readIso(raw.createdAt);
  if (glucoseMmol === null || ketoneMmol === null || createdAt === null) return null;

  const triage = readEnum(raw.triage, TRIAGES, 'caution');
  const ketoneBand = readEnum(raw.ketoneBand, KETONE_BANDS, 'normal');

  const actions = validateActions(raw.actions);
  if (actions.length === 0) {
    actions.push({
      id: 'review-plan',
      title: 'Follow your written sick-day plan',
      detail:
        'This imported check did not include an action plan. Use your diabetes team’s written plan and recheck glucose and ketones.',
      tone: 'info',
    });
    repairs.push('An imported check had no action plan; a generic safe action was added.');
  }

  const rationale: Rationale[] = Array.isArray(raw.rationale)
    ? raw.rationale.flatMap((item) =>
        isObject(item) && typeof item.rule === 'string' && typeof item.source === 'string'
          ? [{ rule: item.rule, source: item.source }]
          : [],
      )
    : [];

  const warnings = readStringArray(raw.warnings);
  if (warnings.length === 0) {
    warnings.push('This imported check has no stored safety notes. Recheck the reading and follow your team’s plan.');
    repairs.push('An imported check had no safety notes; a reminder was added.');
  }

  const input = validateInput(raw.input, glucoseMmol, ketoneMmol);
  const fluids = validateFluids(raw.fluids, repairs);
  const monitoring = validateMonitoring(raw.monitoring, createdAt, repairs);
  const dose = validateDose(raw.dose, repairs);

  return {
    result: {
      ruleVersion: readString(raw.ruleVersion, 'imported'),
      triage,
      triageLabel: readString(raw.triageLabel, triage),
      headline: readString(raw.headline, 'Imported sick-day plan'),
      summary: readString(raw.summary, 'Imported plan. Recheck the current readings before acting on it.'),
      ketoneBand,
      ketoneLabel: readString(raw.ketoneLabel, ketoneBand),
      ketoneMmol,
      ketoneDisplay: readString(raw.ketoneDisplay, `${ketoneMmol.toFixed(1)} mmol/L`),
      ketoneTrend: readEnum(raw.ketoneTrend, KETONE_TRENDS, 'unknown'),
      ketonesNotFalling: raw.ketonesNotFalling === true,
      glucoseDisplay: readString(raw.glucoseDisplay, `${glucoseMmol.toFixed(1)} mmol/L`),
      dose,
      fluids,
      monitoring,
      actions,
      redFlags: readStringArray(raw.redFlags),
      warnings,
      rationale,
      createdAt,
      input,
      profile: validateSnapshot(raw.profile),
    },
    repairs,
  };
}

export interface ValidatedLogEntry {
  id: string;
  createdAt: string;
  triage: Triage;
  glucoseMmol: number;
  ketoneMmol: number;
  ketoneLabel: string;
  doseUnitsHigh: number | null;
  result: AssessmentResult;
  doseGiven?: boolean | null;
}

function validateLogEntry(raw: unknown): { entry: ValidatedLogEntry | null; repairs: string[] } {
  if (!isObject(raw)) return { entry: null, repairs: [] };
  const createdAt = readIso(raw.createdAt);
  const outcome = validateImportedResult(raw.result);
  if (createdAt === null || outcome === null) return { entry: null, repairs: [] };

  const glucoseMmol = readNumberIn(raw.glucoseMmol, LIMITS.glucoseMmol) ?? outcome.result.input.glucoseMmol;
  const ketoneMmol = readNumberIn(raw.ketoneMmol, LIMITS.ketoneMmol) ?? outcome.result.ketoneMmol;
  const doseGiven =
    raw.doseGiven === true ? true : raw.doseGiven === false ? false : undefined;

  return {
    entry: {
      id: readString(raw.id, `imported-${createdAt}`),
      createdAt,
      triage: readEnum(raw.triage, TRIAGES, outcome.result.triage),
      glucoseMmol,
      ketoneMmol,
      ketoneLabel: readString(raw.ketoneLabel, outcome.result.ketoneLabel),
      doseUnitsHigh:
        typeof raw.doseUnitsHigh === 'number' && Number.isFinite(raw.doseUnitsHigh)
          ? raw.doseUnitsHigh
          : outcome.result.dose.unitsHigh,
      result: outcome.result,
      ...(doseGiven === undefined ? {} : { doseGiven }),
    },
    repairs: outcome.repairs,
  };
}

export interface ImportValidation {
  ok: boolean;
  message: string;
  profile: Profile | null;
  logs: ValidatedLogEntry[];
  skipped: number;
  repairs: string[];
}

export function validateExportBundle(raw: unknown): ImportValidation {
  if (!isObject(raw) || raw.app !== 'SokeriShield') {
    return {
      ok: false,
      message: 'This file is not a SokeriShield export.',
      profile: null,
      logs: [],
      skipped: 0,
      repairs: [],
    };
  }
  if (!Array.isArray(raw.logs)) {
    return {
      ok: false,
      message: 'This export has no readable check history.',
      profile: null,
      logs: [],
      skipped: 0,
      repairs: [],
    };
  }
  if (raw.version !== undefined && typeof raw.version !== 'number') {
    return {
      ok: false,
      message: 'This export has an unknown version stamp.',
      profile: null,
      logs: [],
      skipped: 0,
      repairs: [],
    };
  }

  const profile = validateImportedProfile(raw.profile);
  const logs: ValidatedLogEntry[] = [];
  const repairs = [...profile.repairs];
  let skipped = 0;

  raw.logs.forEach((entry) => {
    const outcome = validateLogEntry(entry);
    if (!outcome.entry) {
      skipped += 1;
      return;
    }
    logs.push(outcome.entry);
    outcome.repairs.forEach((repair) => {
      if (!repairs.includes(repair)) repairs.push(repair);
    });
  });

  const note =
    skipped > 0
      ? ` Skipped ${skipped} unreadable check${skipped === 1 ? '' : 's'}.`
      : '';
  return {
    ok: true,
    message: `Imported profile and ${logs.length} check${logs.length === 1 ? '' : 's'}.${note}`,
    profile: profile.profile,
    logs,
    skipped,
    repairs: repairs.slice(0, 8),
  };
}
