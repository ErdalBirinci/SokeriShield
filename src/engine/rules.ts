import {
  KETONE_THRESHOLDS,
  URINE_KETONE_EQUIVALENT,
  URINE_KETONE_LABEL,
  type Action,
  type AssessmentInput,
  type AssessmentResult,
  type DosePlan,
  type GlucoseTrend,
  type KetoneBand,
  type KetoneTrend,
  type MonitoringPlan,
  type Profile,
  type Rationale,
  type Triage,
} from './types';
import { buildFluidPlan } from './fluids';
import {
  formatClock,
  formatDoseValue,
  formatGlucose,
  formatMinutes,
  formatNumber,
  formatPercentRange,
  formatRange,
  formatUnits,
  roundTo,
} from './units';

export const RULE_VERSION = '1.3.0';
export const SUPPLEMENT_INTERVAL_MINUTES = 120;
/** Two supplemental doses without falling ketones is the published escalation point. */
export const SUPPLEMENTAL_DOSE_ESCALATION_COUNT = 2;
/** Blood-ketone meters report one decimal place; a smaller change is treated as unchanged. */
export const KETONE_TREND_EPSILON = 0.1;
const USUAL_CORRECTION_TARGET_MMOL = 7.0;
const NOT_FALLING_HOLD_REASON =
  'Ketones have not fallen after two supplemental doses. Do not give another dose without advice from your diabetes team.';

export type DoseDisposition = 'give' | 'wait' | 'none';

export function doseDisposition(dose: Pick<DosePlan, 'available' | 'canGiveNow'>): DoseDisposition {
  if (!dose.available) return 'none';
  return dose.canGiveNow ? 'give' : 'wait';
}

const KETONE_LABELS: Record<KetoneBand, string> = {
  normal: 'Normal',
  mild: 'Slightly raised',
  moderate: 'Raised',
  high: 'High — DKA risk',
  critical: 'DKA risk — emergency',
};

const SUPPLEMENT_PERCENT: Record<
  'mild' | 'moderate' | 'high',
  { low: number; high: number; weightLow: number; weightHigh: number }
> = {
  mild: { low: 5, high: 10, weightLow: 0.05, weightHigh: 0.1 },
  moderate: { low: 10, high: 10, weightLow: 0.1, weightHigh: 0.1 },
  high: { low: 20, high: 20, weightLow: 0.2, weightHigh: 0.2 },
};

export const RED_FLAGS = [
  'Fast, deep or laboured breathing',
  'Fruity or acetone-smelling breath',
  'Confusion, unusual drowsiness or difficulty waking',
  'Vomiting that will not stop, or inability to keep fluids down',
  'Blood ketones of 3.0 mmol/L or more',
  'Large urine ketones (3+ to 4+)',
  'Severe abdominal pain',
  'Signs of severe dehydration: sunken eyes, no urine for 8 hours, cold or mottled skin',
];

const SOURCES = {
  ispad:
    'ISPAD Clinical Practice Consensus Guidelines 2022: Sick day management in children and adolescents with diabetes (Phelan et al., Pediatric Diabetes 23:912–925)',
  nhs:
    'Association of Children’s Diabetes Clinicians: sick-day rules for children and young people with type 1 diabetes, version 6, 2026 (BSPED, National Children and Young People’s Diabetes Network)',
  nice: 'NICE NG18: Diabetes (type 1 and type 2) in children and young people',
};

function bandForKetones(mmol: number): KetoneBand {
  if (mmol < KETONE_THRESHOLDS.normalBelow) return 'normal';
  if (mmol < KETONE_THRESHOLDS.elevatedBelow) return 'mild';
  if (mmol < KETONE_THRESHOLDS.highBelow) return 'moderate';
  if (mmol < KETONE_THRESHOLDS.dkaAt) return 'high';
  return 'critical';
}

export function ketoneLabelForBand(band: KetoneBand): string {
  return KETONE_LABELS[band];
}

export function resolveKetoneMmol(input: AssessmentInput): number {
  if (input.ketoneType === 'urine') {
    return input.urineKetone ? URINE_KETONE_EQUIVALENT[input.urineKetone] : 0;
  }
  return input.bloodKetoneMmol ?? 0;
}

function ketoneDisplay(input: AssessmentInput, mmol: number): string {
  if (input.ketoneType === 'urine' && input.urineKetone) {
    return `Urine ketones: ${URINE_KETONE_LABEL[input.urineKetone]}`;
  }
  return `Blood ketones: ${formatNumber(mmol, 1)} mmol/L`;
}

export function resolveKetoneTrend(
  currentMmol: number,
  previousMmol: number | null | undefined,
): KetoneTrend {
  if (previousMmol === null || previousMmol === undefined || !Number.isFinite(previousMmol)) {
    return 'unknown';
  }
  const change = currentMmol - previousMmol;
  if (change <= -KETONE_TREND_EPSILON) return 'falling';
  if (change >= KETONE_TREND_EPSILON) return 'rising';
  return 'steady';
}

function roundDose(value: number, regimen: Profile['regimen']): number {
  return Math.max(0, roundTo(value, regimen === 'pump' ? 0.05 : 0.5));
}

interface DoseContext {
  band: KetoneBand;
  triage: Triage;
  glucoseMmol: number;
  profile: Profile;
  input: AssessmentInput;
  now: Date;
  ketonesNotFalling: boolean;
}

function buildDose({
  band,
  triage,
  glucoseMmol,
  profile,
  input,
  now,
  ketonesNotFalling,
}: DoseContext): DosePlan {
  const plan: DosePlan = {
    available: false,
    basis: profile.doseBasis,
    percentLow: 0,
    percentHigh: 0,
    unitsLow: null,
    unitsHigh: null,
    weightUnitsLow: null,
    weightUnitsHigh: null,
    tddUnitsLow: null,
    tddUnitsHigh: null,
    earliestRepeatAt: null,
    canGiveNow: true,
    holdReason: null,
    usualCorrectionUnits: null,
    label: 'No supplemental dose',
    explanation: [],
    requiresConfirmation: false,
    confirmationReason: null,
  };

  if (triage === 'emergency') {
    return {
      ...plan,
      canGiveNow: false,
      holdReason: 'This needs emergency care. Do not delay calling for help to calculate a home dose.',
      label: 'Emergency care first',
    };
  }

  if (glucoseMmol < 3.9) {
    return {
      ...plan,
      canGiveNow: false,
      holdReason: 'Treat the low glucose first. Do not give correction insulin while glucose is below 3.9 mmol/L.',
      label: 'Treat low glucose first',
    };
  }

  if (band === 'critical') {
    return { ...plan, canGiveNow: false, label: 'Emergency care first' };
  }

  const minutesSince = input.minutesSinceRapidInsulin;
  const canGiveNow = minutesSince === null || minutesSince >= SUPPLEMENT_INTERVAL_MINUTES;
  const earliestRepeatAt = canGiveNow
    ? null
    : new Date(now.getTime() + (SUPPLEMENT_INTERVAL_MINUTES - (minutesSince ?? 0)) * 60000).toISOString();
  const blockedReason =
    'A rapid-acting dose was given less than 2 hours ago. Do not stack insulin; wait until the earliest repeat time or call your team.';

  if (band === 'normal') {
    if (glucoseMmol <= profile.targetHighMmol) {
      return plan;
    }
    if (profile.isfMmolPerUnit && profile.isfMmolPerUnit > 0) {
      const raw = (glucoseMmol - USUAL_CORRECTION_TARGET_MMOL) / profile.isfMmolPerUnit;
      const units = roundDose(raw, profile.regimen);
      if (units > 0) {
        const step = profile.regimen === 'pump' ? 0.05 : 0.5;
        return {
          ...plan,
          available: true,
          unitsLow: units,
          unitsHigh: units,
          canGiveNow,
          earliestRepeatAt,
          holdReason: canGiveNow ? null : blockedReason,
          usualCorrectionUnits: units,
          label: 'Estimated usual correction dose',
          explanation: [
            `(${formatNumber(glucoseMmol, 1)} − ${formatNumber(USUAL_CORRECTION_TARGET_MMOL, 1)}) ÷ ${formatNumber(profile.isfMmolPerUnit, 2)} = ${formatDoseValue(raw)} U`,
            `Rounded to ${formatUnits(units)} in ${step} U steps.`,
          ],
        };
      }
    }
    return {
      ...plan,
      canGiveNow,
      earliestRepeatAt,
      holdReason: canGiveNow
        ? 'Use your usual correction dose for high glucose, then recheck in 2 hours.'
        : `${blockedReason} Do not give the usual correction dose yet.`,
      label: canGiveNow ? 'Usual correction dose' : 'Usual correction — do not give yet',
    };
  }

  const table = SUPPLEMENT_PERCENT[band];
  const tdd = profile.tddUnits;
  const weight = profile.weightKg;

  const tddLow = tdd ? roundDose((tdd * table.low) / 100, profile.regimen) : null;
  const tddHigh = tdd ? roundDose((tdd * table.high) / 100, profile.regimen) : null;
  const weightLow = weight ? roundDose(weight * table.weightLow, profile.regimen) : null;
  const weightHigh = weight ? roundDose(weight * table.weightHigh, profile.regimen) : null;

  const useWeight =
    (profile.doseBasis === 'weight' && weightLow !== null) || (tddLow === null && weightLow !== null);
  const unitsLow = useWeight ? weightLow : (tddLow ?? weightLow);
  const unitsHigh = useWeight ? weightHigh : (tddHigh ?? weightHigh);
  const step = profile.regimen === 'pump' ? 0.05 : 0.5;
  const explanation: string[] = [];

  if (unitsLow !== null && unitsHigh !== null) {
    if (useWeight && weight !== null) {
      explanation.push(
        `${formatNumber(weight, 1)} kg × ${table.weightLow} U/kg = ${formatDoseValue(weight * table.weightLow)} U`,
      );
      if (table.weightHigh !== table.weightLow) {
        explanation.push(
          `${formatNumber(weight, 1)} kg × ${table.weightHigh} U/kg = ${formatDoseValue(weight * table.weightHigh)} U`,
        );
      }
    } else if (tdd !== null) {
      explanation.push(
        `${tdd} U TDD × ${table.low}% = ${formatDoseValue((tdd * table.low) / 100)} U`,
      );
      if (table.high !== table.low) {
        explanation.push(
          `${tdd} U TDD × ${table.high}% = ${formatDoseValue((tdd * table.high) / 100)} U`,
        );
      }
    }
    explanation.push(`Rounded to ${formatRange(unitsLow, unitsHigh)} in ${step} U steps.`);
  }

  return {
    ...plan,
    available: unitsLow !== null && unitsHigh !== null,
    basis: useWeight ? 'weight' : 'tdd',
    percentLow: table.low,
    percentHigh: table.high,
    unitsLow,
    unitsHigh,
    weightUnitsLow: weightLow,
    weightUnitsHigh: weightHigh,
    tddUnitsLow: tddLow,
    tddUnitsHigh: tddHigh,
    canGiveNow: ketonesNotFalling ? false : canGiveNow,
    earliestRepeatAt: ketonesNotFalling ? null : earliestRepeatAt,
    holdReason: ketonesNotFalling ? NOT_FALLING_HOLD_REASON : canGiveNow ? null : blockedReason,
    usualCorrectionUnits: null,
    label: useWeight ? 'Supplemental insulin (weight-based)' : 'Supplemental insulin (% of TDD)',
    explanation,
  };
}

function applyDoseGuardrails(plan: DosePlan, profile: Profile): DosePlan {
  if (!plan.available || plan.unitsHigh === null) return plan;
  const aboveWeight = profile.weightKg !== null && plan.unitsHigh > profile.weightKg * 0.2 + 0.001;
  const highAbsolute = plan.unitsHigh >= 20;
  if (!aboveWeight && !highAbsolute) return plan;
  return {
    ...plan,
    requiresConfirmation: true,
    confirmationReason: aboveWeight
      ? `This dose is above 0.2 U/kg (${formatUnits(plan.unitsHigh)}). Confirm it with your diabetes team before giving it.`
      : `This is a high supplemental dose (${formatUnits(plan.unitsHigh)}). Confirm it with your diabetes team before giving it.`,
  };
}

function buildMonitoring(band: KetoneBand, glucoseMmol: number, now: Date): MonitoringPlan {
  let glucoseMinutes = 120;
  let ketoneMinutes = 120;

  if (glucoseMmol < 3.9) glucoseMinutes = 15;
  if (band === 'high' || band === 'critical') {
    glucoseMinutes = 60;
    ketoneMinutes = 60;
  }
  if (band === 'normal') {
    ketoneMinutes = glucoseMmol >= 14 ? 120 : 240;
  }
  if (band === 'normal' && glucoseMmol < 14 && glucoseMmol >= 3.9) glucoseMinutes = 240;

  const next = Math.min(glucoseMinutes, ketoneMinutes);
  return {
    glucoseMinutes,
    ketoneMinutes,
    nextCheckAt: new Date(now.getTime() + next * 60000).toISOString(),
  };
}

function trendNote(trend: GlucoseTrend): string | null {
  if (trend === 'falling') return 'Glucose is falling. Recheck sooner and treat low glucose if it drops below 3.9 mmol/L.';
  if (trend === 'rising') return 'Glucose is rising. Ketones can follow, so keep to the recheck schedule.';
  return null;
}

interface RuleContext {
  band: KetoneBand;
  triage: Triage;
  glucoseMmol: number;
  profile: Profile;
  input: AssessmentInput;
  ketonesNotFalling: boolean;
}

interface ActionContext extends RuleContext {
  dose: DosePlan;
  monitoring: MonitoringPlan;
  fluids: ReturnType<typeof buildFluidPlan>;
}

interface RationaleContext extends RuleContext {
  ketoneMmol: number;
  ketoneTrend: KetoneTrend;
}

function buildActions(ctx: ActionContext): Action[] {
  const { band, triage, glucoseMmol, profile, input, dose, monitoring, fluids, ketonesNotFalling } =
    ctx;
  const actions: Action[] = [];
  const isPump = profile.regimen === 'pump';
  const ketonesRaised = band !== 'normal';
  const emergencyContact = profile.emergencyNumber
    ? { label: 'Call emergency services', phone: profile.emergencyNumber }
    : undefined;
  const teamContact = profile.diabetesTeamPhone
    ? { label: 'Call diabetes team', phone: profile.diabetesTeamPhone }
    : undefined;

  if (triage === 'emergency') {
    actions.push({
      id: 'call-emergency',
      title: 'Call emergency services now',
      detail: `Call your local emergency number (112, 911 or 999). Say that your child has type 1 diabetes and you suspect diabetic ketoacidosis. Do not wait for ketones to fall at home.${
        profile.emergencyNumber ? ` Emergency number: ${profile.emergencyNumber}.` : ''
      }`,
      tone: 'critical',
      contact: emergencyContact,
    });
  } else if (triage === 'urgent' && ketonesNotFalling) {
    actions.push({
      id: 'ketones-not-falling',
      title: 'Ketones have not fallen after two doses',
      detail: `Contact your diabetes team now for the next step. Do not give another supplemental dose without their advice. If you cannot reach them within 30 minutes, or any red flag appears, go to the emergency department.${
        profile.diabetesTeamPhone ? ` Team: ${profile.diabetesTeamPhone}.` : ''
      }`,
      tone: 'critical',
      contact: teamContact,
    });
  } else if (triage === 'urgent') {
    actions.push({
      id: 'call-team',
      title: 'Contact your diabetes team now',
      detail: `Call the on-call paediatric diabetes team before the next insulin dose. If you cannot reach them within 30 minutes and ketones are 1.5 mmol/L or higher, go to the emergency department.${
        profile.diabetesTeamPhone ? ` Team: ${profile.diabetesTeamPhone}.` : ''
      }`,
      tone: 'critical',
      contact: teamContact,
    });
  }

  if (dose.available && dose.canGiveNow) {
    const range = formatRange(dose.unitsLow, dose.unitsHigh);
    const basisDetail = dose.usualCorrectionUnits
      ? 'Calculated from your insulin sensitivity factor.'
      : dose.basis === 'tdd'
        ? `${formatPercentRange(dose.percentLow, dose.percentHigh)} of total daily dose.`
        : 'Calculated from body weight.';
    actions.push({
      id: 'supplemental-dose',
      title: `Give ${range} rapid-acting insulin`,
      detail: `${basisDetail} Add the usual mealtime bolus for any carbohydrate eaten; this dose is additional.`,
      tone: triage === 'urgent' ? 'warning' : 'success',
    });
  }

  if (dose.holdReason && triage !== 'emergency' && glucoseMmol >= 3.9) {
    const planned = dose.available
      ? `Planned dose: ${formatRange(dose.unitsLow, dose.unitsHigh)} rapid-acting insulin. `
      : '';
    actions.push({
      id: 'hold-dose',
      title: dose.available ? 'Planned dose — do not give yet' : dose.label,
      detail: `${planned}${dose.holdReason}${
        dose.earliestRepeatAt
          ? ` Earliest repeat: ${new Date(dose.earliestRepeatAt).toLocaleTimeString(undefined, {
              hour: '2-digit',
              minute: '2-digit',
            })}.`
          : ''
      }`,
      tone: 'warning',
    });
  }

  if (
    !dose.available &&
    !dose.holdReason &&
    band !== 'normal' &&
    glucoseMmol >= 3.9 &&
    triage !== 'emergency'
  ) {
    actions.push({
      id: 'missing-dose-input',
      title: 'Add TDD or weight before sizing a dose',
      detail:
        'The engine will not guess a supplemental dose. Add a total daily dose or body weight in Settings, or call your diabetes team for the dose. Continue basal insulin, fluids and ketone checks meanwhile.',
      tone: 'warning',
    });
  }

  const trend = trendNote(input.trend);
  if (trend) {
    actions.push({ id: 'trend', title: 'Watch the glucose trend', detail: trend, tone: 'info' });
  }

  if (glucoseMmol < 3.9) {
    actions.push({
      id: 'hypo',
      title: 'Treat the low glucose first',
      detail:
        'Give 15–20 g of fast-acting carbohydrate (juice, glucose tablets or gel). Recheck in 15 minutes. Repeat if still below 3.9 mmol/L, then give a longer-acting carbohydrate snack. Call your team because illness and low glucose together need review.',
      tone: 'critical',
    });
  }

  if (isPump && ketonesRaised) {
    actions.push({
      id: 'pump-site',
      title: 'Assume the pump site is failing',
      detail:
        'Change the infusion set, reservoir and tubing, and give the supplemental dose by insulin pen — not through the pump. Check for occlusions, air in the line, leaks and battery faults.',
      tone: 'critical',
    });
  }

  if (!input.basalGiven) {
    actions.push({
      id: 'basal',
      title: 'Give background insulin now',
      detail:
        'Never stop basal or background insulin during illness, even if your child is not eating. If a dose was missed, give it now or call your team for advice.',
      tone: 'critical',
    });
  } else {
    actions.push({
      id: 'basal',
      title: 'Keep background insulin going',
      detail: 'Continue the usual basal insulin or pump basal rate throughout the illness. Never stop it without clinical advice.',
      tone: 'info',
    });
  }

  actions.push({
    id: 'fluids',
    title: 'Start small, frequent sips',
    detail: `Aim for roughly ${fluids.mlPerHourLow}–${fluids.mlPerHourHigh} mL per hour, or ${fluids.sipMlLow}–${fluids.sipMlHigh} mL every ${fluids.sipEveryMinutes} minutes. ${fluids.label}.`,
    tone: 'info',
  });

  if (glucoseMmol < 5.5) {
    actions.push({
      id: 'carbs',
      title: 'Include carbohydrate',
      detail:
        'Glucose is on the low side. Use sugar-containing fluids and offer carbohydrate if your child can eat. This also helps switch off starvation ketones.',
      tone: 'warning',
    });
  }

  if (
    (band === 'mild' || band === 'moderate') &&
    glucoseMmol < 10 &&
    !input.symptoms.vomiting &&
    input.trend !== 'rising'
  ) {
    actions.push({
      id: 'starvation-ketones',
      title: 'Consider starvation ketones',
      detail:
        'With glucose under 10 mmol/L and no vomiting, these ketones may be from not eating enough rather than illness. Give carbohydrate and the usual insulin, then recheck ketones in 2 hours.',
      tone: 'warning',
    });
  }

  if (input.symptoms.fever) {
    actions.push({
      id: 'fever',
      title: 'Treat the underlying illness',
      detail:
        'Fever and infection increase insulin resistance. Follow your clinician’s advice for fever and hydration, and expect glucose to run higher until the illness settles.',
      tone: 'info',
    });
  }

  if (triage !== 'emergency') {
    actions.push({
      id: 'recheck',
      title: `Recheck glucose in ${formatMinutes(monitoring.glucoseMinutes)} and ketones in ${formatMinutes(
        monitoring.ketoneMinutes,
      )}`,
      detail:
        'Write the values down and repeat this assessment. If ketones are not falling after two supplemental doses, or any red flag appears, seek urgent medical care.',
      tone: 'info',
    });
  }

  if (input.cgmInUse) {
    actions.push({
      id: 'cgm',
      title: 'Confirm highs with a finger prick',
      detail:
        'CGM and flash glucose readings lag behind blood glucose and can be inaccurate during illness. Use a blood glucose meter for dosing decisions when symptoms and sensor readings disagree.',
      tone: 'info',
    });
  }

  actions.push({
    id: 'emergency-threshold',
    title: 'Know when to escalate',
    detail:
      'Go to emergency care for ketones of 3.0 mmol/L or more, large urine ketones, vomiting with raised ketones, laboured breathing, fruity breath, confusion or severe dehydration.',
    tone: 'warning',
  });

  return actions;
}

function buildRationale(ctx: RationaleContext): Rationale[] {
  const { band, profile, input, ketoneMmol, ketoneTrend, ketonesNotFalling, glucoseMmol } = ctx;
  const items: Rationale[] = [
    {
      rule: 'Glucose and ketones are checked at least every 1–2 hours during illness.',
      source: SOURCES.ispad,
    },
    {
      rule: 'Basal insulin is never stopped during a sick day.',
      source: `${SOURCES.ispad}; ${SOURCES.nhs}`,
    },
  ];

  if (band === 'mild') {
    items.push({
      rule: 'Blood ketones 0.6–0.9 mmol/L: give 5–10% of TDD (or 0.05–0.1 U/kg) as supplemental rapid-acting insulin.',
      source: `${SOURCES.ispad}; ${SOURCES.nhs}`,
    });
  } else if (band === 'moderate') {
    items.push({
      rule: 'Blood ketones 1.0–1.4 mmol/L: give 10% of TDD (or 0.1 U/kg) as supplemental rapid-acting insulin.',
      source: `${SOURCES.nhs}; ${SOURCES.ispad}`,
    });
  } else if (band === 'high') {
    items.push({
      rule: 'Blood ketones 1.5–2.9 mmol/L: give 20% of TDD (or 0.2 U/kg), recheck within 1–2 hours and contact the diabetes team.',
      source: `${SOURCES.nhs}; ${SOURCES.ispad}`,
    });
  } else if (band === 'critical') {
    items.push({
      rule: 'Blood ketones ≥3.0 mmol/L is an emergency and should not be managed at home.',
      source: `${SOURCES.ispad}; ${SOURCES.nhs}`,
    });
  }

  if (profile.regimen === 'pump' && band !== 'normal') {
    items.push({
      rule: 'Pump users with raised ketones should change the infusion set and give correction insulin by pen.',
      source: SOURCES.nhs,
    });
  }

  if (ketonesNotFalling) {
    items.push({
      rule: 'If ketones are not falling after two supplemental doses, contact the diabetes team instead of continuing home dosing.',
      source: `${SOURCES.ispad}; ${SOURCES.nhs}`,
    });
  } else if (ketoneTrend === 'falling' && band !== 'normal') {
    items.push({
      rule: 'Falling ketones are a reassuring sign; keep to the recheck schedule until they are below 0.6 mmol/L.',
      source: SOURCES.ispad,
    });
  }

  if (glucoseMmol < 3.9) {
    items.push({
      rule: 'Hypoglycaemia is treated first; correction insulin is not given while glucose is below 3.9 mmol/L.',
      source: `${SOURCES.ispad}; ${SOURCES.nice}`,
    });
  }

  if (ketoneMmol >= 3) {
    items.push({
      rule: 'Ketones at or above 3.0 mmol/L require emergency assessment, even if glucose is not dramatically high.',
      source: SOURCES.ispad,
    });
  }

  if (input.ketoneType === 'urine') {
    items.push({
      rule: 'Blood ketone measurement is preferred over urine ketones, which lag behind and stay positive for hours.',
      source: SOURCES.ispad,
    });
  }

  return items;
}

export function assess(rawInput: AssessmentInput, profile: Profile, now: Date = new Date()): AssessmentResult {
  const input: AssessmentInput = {
    ...rawInput,
    symptoms: { ...rawInput.symptoms },
  };

  const ketoneMmol = resolveKetoneMmol(input);
  const band = bandForKetones(ketoneMmol);
  // A trend compares like with like: urine dipsticks use conservative
  // equivalents, so they never feed a comparison against a blood-ketone reading.
  const ketoneTrend =
    input.ketoneType === 'blood'
      ? resolveKetoneTrend(ketoneMmol, input.previousKetoneMmol ?? null)
      : 'unknown';
  const ketonesNotFalling =
    band !== 'normal' &&
    (input.supplementalDosesGiven ?? 0) >= SUPPLEMENTAL_DOSE_ESCALATION_COUNT &&
    ketoneTrend !== 'falling';
  const glucoseMmol = input.glucoseMmol;
  const symptoms = input.symptoms;
  const ketonesRaised = band !== 'normal';
  const dkaSymptoms =
    symptoms.rapidBreathing ||
    symptoms.fruityBreath ||
    symptoms.drowsyConfused ||
    (symptoms.abdominalPain && ketonesRaised);

  const emergencyReasons: string[] = [];
  if (symptoms.unconsciousOrSeizure) emergencyReasons.push('unconsciousness, seizure or inability to swallow');
  if (band === 'critical') emergencyReasons.push('blood ketones at or above 3.0 mmol/L');
  if (input.ketoneType === 'urine' && input.urineKetone === 'large') emergencyReasons.push('large urine ketones');
  if (dkaSymptoms) emergencyReasons.push('symptoms that can signal DKA');
  if (symptoms.vomiting && (band === 'high' || band === 'critical'))
    emergencyReasons.push('vomiting with high ketones');
  if (symptoms.vomiting && symptoms.cannotKeepFluids && ketonesRaised)
    emergencyReasons.push('vomiting and inability to keep fluids down with raised ketones');
  if (symptoms.severeDehydration && ketonesRaised) emergencyReasons.push('severe dehydration with raised ketones');

  let triage: Triage = 'stable';

  if (emergencyReasons.length > 0) {
    triage = 'emergency';
  } else if (
    band === 'high' ||
    (ketonesRaised && profile.regimen === 'pump') ||
    symptoms.vomiting ||
    symptoms.cannotKeepFluids ||
    symptoms.severeDehydration ||
    glucoseMmol < 3.9 ||
    (!input.basalGiven && ketonesRaised)
  ) {
    triage = 'urgent';
  } else if (ketonesRaised || glucoseMmol >= 14) {
    triage = 'caution';
  }

  // Raised ketones that have not fallen after two supplemental doses need
  // clinical advice even if the numbers alone would only be "manage at home".
  if (ketonesNotFalling && triage !== 'emergency') {
    triage = 'urgent';
  }

  const context = { band, triage, glucoseMmol, profile, input, ketonesNotFalling };
  const dose = applyDoseGuardrails(buildDose({ ...context, now }), profile);
  const fluids = buildFluidPlan(glucoseMmol, profile.weightKg, profile.ageBand);
  const monitoring = buildMonitoring(band, glucoseMmol, now);
  const actions = buildActions({ ...context, dose, monitoring, fluids });
  const rationale = buildRationale({ ...context, ketoneMmol, ketoneTrend });

  const warnings: string[] = [];
  if (profile.tddUnits === null && profile.weightKg === null && band !== 'normal') {
    warnings.push('Add a total daily dose or body weight in Settings so the engine can calculate the supplemental dose.');
  }
  if (dose.available && dose.unitsHigh !== null && profile.weightKg && dose.unitsHigh > profile.weightKg * 0.2 + 0.001) {
    warnings.push(
      `The calculated upper dose (${formatUnits(dose.unitsHigh)}) is above 0.2 U/kg. Confirm this with your diabetes team before giving it.`,
    );
  }
  if (dose.tddUnitsHigh !== null && dose.weightUnitsHigh !== null && dose.unitsHigh !== null) {
    const alternative = dose.basis === 'tdd' ? dose.weightUnitsHigh : dose.tddUnitsHigh;
    if (Math.abs(dose.unitsHigh - alternative) > Math.max(1, dose.unitsHigh * 0.3)) {
      warnings.push(
        `The TDD method (${formatUnits(dose.tddUnitsHigh)}) and weight method (${formatUnits(
          dose.weightUnitsHigh,
        )}) give different doses. Confirm which method your team uses before giving insulin.`,
      );
    }
  }
  if (input.ketoneType === 'urine') {
    warnings.push('Urine ketones are less precise than blood ketones and can stay positive for hours after blood ketones fall.');
  }
  if (input.minutesSinceRapidInsulin !== null && input.minutesSinceRapidInsulin < 120) {
    warnings.push('A rapid-acting dose was given less than 2 hours ago. Insulin stacking can cause severe low glucose.');
  }
  if (!input.basalGiven) {
    warnings.push('Background insulin has not been given. Basal insulin must continue during illness.');
  }
  if (input.cgmInUse) {
    warnings.push('CGM readings lag during illness; confirm dosing decisions with a finger-prick glucose meter.');
  }
  if (glucoseMmol >= 25) {
    warnings.push('Glucose is very high. If it does not fall after the supplemental dose, contact your team urgently.');
  }
  if (profile.regimen === 'pump' && ketonesRaised) {
    warnings.push('With raised ketones on a pump, give correction insulin by pen and change the infusion set.');
  }
  if (ketonesNotFalling) {
    warnings.push(
      'Ketones have not fallen after two supplemental doses. Do not give another dose without advice from your diabetes team.',
    );
  }
  if (profile.doseBasis === 'tdd' && profile.tddUnits === null && profile.weightKg !== null && ketonesRaised) {
    warnings.push('TDD is not set, so the weight-based calculation was used. Add TDD in Settings to follow a percentage-based plan.');
  }
  warnings.push('SokeriShield supports — but never replaces — your personal sick-day plan and diabetes team.');

  const ketoneText = ketoneDisplay(input, ketoneMmol);
  const glucoseText = formatGlucose(glucoseMmol, profile.glucoseUnit);
  const doseText = dose.available
    ? `${formatRange(dose.unitsLow, dose.unitsHigh)} of rapid-acting insulin`
    : null;
  const earliestDoseClock = dose.earliestRepeatAt ? formatClock(dose.earliestRepeatAt) : null;
  const doseInstruction =
    dose.available && doseText
      ? dose.canGiveNow
        ? `Give ${doseText}`
        : earliestDoseClock
          ? `The planned dose is ${doseText}, but do not give it yet — wait until ${earliestDoseClock}`
          : `The planned dose is ${doseText}, but do not give it yet — ${
              dose.holdReason ?? 'wait for advice from your diabetes team'
            }`
      : null;

  let triageLabel: string;
  let headline: string;
  let summary: string;

  switch (triage) {
    case 'emergency':
      triageLabel = 'Emergency — get help now';
      headline = 'This needs emergency care';
      summary = `${ketoneText} with glucose ${glucoseText}. ${
        emergencyReasons.length > 0 ? `Concerning findings: ${emergencyReasons.join(', ')}. ` : ''
      }Call emergency services now. Do not try to manage this at home.`;
      break;
    case 'urgent':
      triageLabel = 'Contact your diabetes team now';
      headline = 'Call your diabetes team now';
      summary = `${ketoneText} with glucose ${glucoseText}. ${
        doseInstruction ? `${doseInstruction}. ` : ''
      }Contact the on-call diabetes team before the next dose and recheck glucose and ketones within ${formatMinutes(
        monitoring.ketoneMinutes,
      )}.`;
      break;
    case 'caution':
      triageLabel = 'Manage at home — extra insulin needed';
      headline = 'Follow the sick-day plan at home';
      summary = `${ketoneText} with glucose ${glucoseText}. ${
        doseInstruction
          ? dose.canGiveNow
            ? `${doseInstruction} in addition to the usual mealtime bolus. `
            : `${doseInstruction}. `
          : ''
      }Start fluids and recheck glucose and ketones in ${formatMinutes(monitoring.ketoneMinutes)}.`;
      break;
    case 'stable':
    default:
      triageLabel = 'Manage at home — routine sick-day care';
      headline = 'Keep the sick-day routine going';
      summary = `${ketoneText} with glucose ${glucoseText}. ${
        doseInstruction
          ? dose.canGiveNow
            ? `${doseInstruction} as the usual correction, then recheck in 2 hours. `
            : `${doseInstruction}. `
          : 'No supplemental insulin is needed from this reading. '
      }Continue basal insulin, fluids and the recheck schedule.`;
      break;
  }

  const result: AssessmentResult = {
    ruleVersion: RULE_VERSION,
    triage,
    triageLabel,
    headline,
    summary,
    ketoneBand: band,
    ketoneLabel: ketoneLabelForBand(band),
    ketoneMmol,
    ketoneDisplay: ketoneText,
    ketoneTrend,
    ketonesNotFalling,
    glucoseDisplay: glucoseText,
    dose,
    fluids,
    monitoring,
    actions,
    redFlags: RED_FLAGS,
    warnings,
    rationale,
    createdAt: now.toISOString(),
    input,
        profile: {
      ageBand: profile.ageBand,
      weightKg: profile.weightKg,
      tddUnits: profile.tddUnits,
      regimen: profile.regimen,
      doseBasis: profile.doseBasis,
      isfMmolPerUnit: profile.isfMmolPerUnit,
      emergencyNumber: profile.emergencyNumber,
      diabetesTeamPhone: profile.diabetesTeamPhone,
    },
  };

  return result;
}

export interface ValidationIssue {
  field: string;
  message: string;
}

export function validateAssessment(input: AssessmentInput, profile: Profile): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!Number.isFinite(input.glucoseMmol) || input.glucoseMmol < 1.1 || input.glucoseMmol > 40) {
    issues.push({ field: 'glucose', message: 'Enter a glucose value between 1.1 and 40 mmol/L (20–720 mg/dL).' });
  }
  if (input.ketoneType === 'blood') {
    if (input.bloodKetoneMmol === null || !Number.isFinite(input.bloodKetoneMmol)) {
      issues.push({ field: 'ketones', message: 'Enter a blood ketone value.' });
    } else if (input.bloodKetoneMmol < 0 || input.bloodKetoneMmol > 8) {
      issues.push({ field: 'ketones', message: 'Blood ketones should be between 0 and 8 mmol/L.' });
    }
  }
  if (input.ketoneType === 'urine' && !input.urineKetone) {
    issues.push({ field: 'ketones', message: 'Choose a urine ketone result.' });
  }
  if (input.minutesSinceRapidInsulin !== null && (input.minutesSinceRapidInsulin < 0 || input.minutesSinceRapidInsulin > 1440)) {
    issues.push({ field: 'insulin', message: 'Minutes since the last dose should be between 0 and 1440.' });
  }
  if (
    input.previousKetoneMmol !== null &&
    input.previousKetoneMmol !== undefined &&
    (!Number.isFinite(input.previousKetoneMmol) || input.previousKetoneMmol < 0 || input.previousKetoneMmol > 8)
  ) {
    issues.push({ field: 'previousKetones', message: 'The previous blood ketone value should be between 0 and 8 mmol/L.' });
  }
  if (
    input.supplementalDosesGiven !== undefined &&
    (!Number.isInteger(input.supplementalDosesGiven) ||
      input.supplementalDosesGiven < 0 ||
      input.supplementalDosesGiven > 10)
  ) {
    issues.push({ field: 'dosesGiven', message: 'Supplemental doses already given should be a whole number from 0 to 10.' });
  }
  if (profile.weightKg !== null && (profile.weightKg < 2 || profile.weightKg > 250)) {
    issues.push({ field: 'weight', message: 'Weight should be between 2 and 250 kg.' });
  }
  if (profile.tddUnits !== null && (profile.tddUnits < 1 || profile.tddUnits > 300)) {
    issues.push({ field: 'tdd', message: 'Total daily dose should be between 1 and 300 units.' });
  }
  if (profile.isfMmolPerUnit !== null && (profile.isfMmolPerUnit < 0.1 || profile.isfMmolPerUnit > 30)) {
    issues.push({ field: 'isf', message: 'Insulin sensitivity factor should be between 0.1 and 30 mmol/L per unit.' });
  }
  return issues;
}
