export type AgeBand = 'under5' | 'child' | 'teen' | 'adult';
export type Regimen = 'mdi' | 'pump';
export type DoseBasis = 'tdd' | 'weight';
export type GlucoseUnit = 'mmol' | 'mgdl';
export type KetoneType = 'blood' | 'urine';
export type UrineKetone = 'negative' | 'trace' | 'small' | 'moderate' | 'large';
export type GlucoseTrend = 'falling' | 'steady' | 'rising' | 'unknown';
export type KetoneTrend = 'falling' | 'steady' | 'rising' | 'unknown';

export type Triage = 'stable' | 'caution' | 'urgent' | 'emergency';
export type KetoneBand = 'normal' | 'mild' | 'moderate' | 'high' | 'critical';

export interface Profile {
  ageBand: AgeBand;
  weightKg: number | null;
  tddUnits: number | null;
  /** mmol/L that one unit of rapid-acting insulin is expected to lower. */
  isfMmolPerUnit: number | null;
  regimen: Regimen;
  doseBasis: DoseBasis;
  glucoseUnit: GlucoseUnit;
  ketoneType: KetoneType;
  targetLowMmol: number;
  targetHighMmol: number;
  /** Optional local emergency number, shown on emergency actions and printouts. */
  emergencyNumber: string;
  /** Optional diabetes team phone number for one-tap calling. */
  diabetesTeamPhone: string;
}

export interface Symptoms {
  fever: boolean;
  vomiting: boolean;
  cannotKeepFluids: boolean;
  abdominalPain: boolean;
  rapidBreathing: boolean;
  fruityBreath: boolean;
  drowsyConfused: boolean;
  severeDehydration: boolean;
  unconsciousOrSeizure: boolean;
}

export interface AssessmentInput {
  glucoseMmol: number;
  ketoneType: KetoneType;
  bloodKetoneMmol: number | null;
  urineKetone: UrineKetone | null;
  trend: GlucoseTrend;
  symptoms: Symptoms;
  basalGiven: boolean;
  /** Minutes since the last rapid-acting insulin dose, if known. */
  minutesSinceRapidInsulin: number | null;
  cgmInUse: boolean;
  /** Previous blood-ketone reading in this illness episode, if the caregiver recorded it. */
  previousKetoneMmol?: number | null;
  /** Supplemental rapid-acting doses already given in this illness episode. */
  supplementalDosesGiven?: number;
}

export interface DosePlan {
  available: boolean;
  basis: DoseBasis;
  percentLow: number;
  percentHigh: number;
  unitsLow: number | null;
  unitsHigh: number | null;
  /** Alternative weight-based calculation, when weight is known. */
  weightUnitsLow: number | null;
  weightUnitsHigh: number | null;
  /** Alternative TDD-based calculation, when TDD is known. */
  tddUnitsLow: number | null;
  tddUnitsHigh: number | null;
  earliestRepeatAt: string | null;
  canGiveNow: boolean;
  holdReason: string | null;
  usualCorrectionUnits: number | null;
  label: string;
  /** Plain-language arithmetic behind the displayed dose. */
  explanation: string[];
  /** A high dose or unusual input needs an explicit second confirmation. */
  requiresConfirmation: boolean;
  confirmationReason: string | null;
}

export interface FluidPlan {
  mlPerHourLow: number;
  mlPerHourHigh: number;
  sipMlLow: number;
  sipMlHigh: number;
  sipEveryMinutes: number;
  label: string;
  note: string;
}

export interface MonitoringPlan {
  glucoseMinutes: number;
  ketoneMinutes: number;
  nextCheckAt: string;
}

export interface Action {
  id: string;
  title: string;
  detail: string;
  tone: 'critical' | 'warning' | 'info' | 'success';
  /** Optional one-tap contact for this action. */
  contact?: { label: string; phone: string };
}

export interface Rationale {
  rule: string;
  source: string;
}

export interface ProfileSnapshot {
  ageBand: AgeBand;
  weightKg: number | null;
  tddUnits: number | null;
  regimen: Regimen;
  doseBasis: DoseBasis;
  isfMmolPerUnit: number | null;
  emergencyNumber: string;
  diabetesTeamPhone: string;
}

export interface AssessmentResult {
  ruleVersion: string;
  triage: Triage;
  triageLabel: string;
  headline: string;
  summary: string;
  ketoneBand: KetoneBand;
  ketoneLabel: string;
  ketoneMmol: number;
  ketoneDisplay: string;
  /** Direction of blood ketones since the previous check, when both readings exist. */
  ketoneTrend: KetoneTrend;
  /** Raised ketones that have not fallen after two supplemental doses. */
  ketonesNotFalling: boolean;
  glucoseDisplay: string;
  dose: DosePlan;
  fluids: FluidPlan;
  monitoring: MonitoringPlan;
  actions: Action[];
  redFlags: string[];
  warnings: string[];
  rationale: Rationale[];
  createdAt: string;
  input: AssessmentInput;
  profile: ProfileSnapshot;
}

export const KETONE_THRESHOLDS = {
  normalBelow: 0.6,
  elevatedBelow: 1.0,
  highBelow: 1.5,
  dkaAt: 3.0,
} as const;

/** Conservative blood-ketone equivalents for urine dipstick results. */
export const URINE_KETONE_EQUIVALENT: Record<UrineKetone, number> = {
  negative: 0.1,
  trace: 0.4,
  small: 0.8,
  moderate: 2.0,
  large: 4.0,
};

export const URINE_KETONE_LABEL: Record<UrineKetone, string> = {
  negative: 'Negative',
  trace: 'Trace',
  small: 'Small (1+)',
  moderate: 'Moderate (2+)',
  large: 'Large (3+ to 4+)',
};

export const DEFAULT_PROFILE: Profile = {
  ageBand: 'child',
  weightKg: null,
  tddUnits: null,
  isfMmolPerUnit: null,
  regimen: 'mdi',
  doseBasis: 'tdd',
  glucoseUnit: 'mmol',
  ketoneType: 'blood',
  targetLowMmol: 3.9,
  targetHighMmol: 10,
  emergencyNumber: '',
  diabetesTeamPhone: '',
};

export const EMPTY_SYMPTOMS: Symptoms = {
  fever: false,
  vomiting: false,
  cannotKeepFluids: false,
  abdominalPain: false,
  rapidBreathing: false,
  fruityBreath: false,
  drowsyConfused: false,
  severeDehydration: false,
  unconsciousOrSeizure: false,
};
