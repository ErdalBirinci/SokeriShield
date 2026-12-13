import { useEffect, useRef, useState } from 'react';
import {
  EMPTY_SYMPTOMS,
  URINE_KETONE_LABEL,
  assess,
  formatDateTime,
  formatGlucose,
  mgdlToMmol,
  mmolToMgdl,
  validateAssessment,
  type AssessmentInput,
  type AssessmentResult,
  type GlucoseTrend,
  type GlucoseUnit,
  type KetoneType,
  type Profile,
  type Symptoms,
  type UrineKetone,
  type ValidationIssue,
} from '../engine';
import { AssessmentResultView } from '../components/AssessmentResult';
import { ChoiceGroup, CheckRow, Field, InputWithSuffix, SwitchRow } from '../components/Form';
import { AGE_OPTIONS, DOSE_BASIS_OPTIONS, REGIMEN_OPTIONS } from '../content/profile';
import { Icon } from '../components/Icon';
import { TriageBadge } from '../components/Status';
import {
  addLog,
  clearDraft,
  loadActiveCheck,
  loadDraft,
  loadLastResult,
  loadProfile,
  requestPersistentStorage,
  saveActiveCheck,
  saveDraft,
  saveLastResult,
  saveProfile,
} from '../lib/storage';
import { convertIsfText, isfTextFor, parseDecimal } from '../lib/profile';
import { clockTimeNow, minutesSinceClock } from '../lib/insulinTime';
import { recentEpisodeContext } from '../lib/episodeHistory';

const STEP_LABELS = ['Your plan', 'Readings', 'Symptoms'];

const TREND_LABELS: Record<GlucoseTrend, string> = {
  falling: 'Falling',
  steady: 'Steady',
  rising: 'Rising',
  unknown: 'Not sure',
};

const SYMPTOM_LABELS: Record<keyof Symptoms, string> = {
  fever: 'Fever',
  vomiting: 'Vomiting',
  cannotKeepFluids: 'Cannot keep fluids down',
  abdominalPain: 'Severe abdominal pain',
  rapidBreathing: 'Fast or laboured breathing',
  fruityBreath: 'Fruity or acetone breath',
  drowsyConfused: 'Drowsy, confused or hard to wake',
  severeDehydration: 'Severe dehydration',
  unconsciousOrSeizure: 'Unconscious, seizure or cannot swallow',
};

interface PendingAssessment {
  input: AssessmentInput;
  profile: Profile;
}

function scrollTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export function Assess() {
  const [draft] = useState(() => loadDraft());
  const [profile, setProfile] = useState<Profile>(() => loadProfile());
  const [step, setStep] = useState(() => (draft ? Math.min(Math.max(draft.step, 0), 2) : 0));
  const [lastResult, setLastResult] = useState<AssessmentResult | null>(() => loadLastResult());
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [history] = useState(() => recentEpisodeContext());

  const [ageBand, setAgeBand] = useState(profile.ageBand);
  const [regimen, setRegimen] = useState(profile.regimen);
  const [doseBasis, setDoseBasis] = useState(profile.doseBasis);
  const [weightText, setWeightText] = useState(profile.weightKg ? String(profile.weightKg) : '');
  const [tddText, setTddText] = useState(profile.tddUnits ? String(profile.tddUnits) : '');
  const [isfText, setIsfText] = useState(() => isfTextFor(profile));

  const [glucoseText, setGlucoseText] = useState(draft?.glucose ?? '');
  const [ketoneType, setKetoneType] = useState<KetoneType>(draft?.ketoneType ?? profile.ketoneType);
  const [bloodKetoneText, setBloodKetoneText] = useState(draft?.bloodKetone ?? '');
  const [previousKetoneText, setPreviousKetoneText] = useState(() =>
    history.previousKetoneMmol !== null ? String(history.previousKetoneMmol) : '',
  );
  const [dosesGivenText, setDosesGivenText] = useState(() =>
    String(Math.min(history.supplementalDosesGiven, 2)),
  );
  const [urineKetone, setUrineKetone] = useState<UrineKetone | ''>(
    (draft?.urineKetone as UrineKetone) ?? '',
  );
  const [trend, setTrend] = useState<GlucoseTrend>('unknown');

  const [symptoms, setSymptoms] = useState<Symptoms>({ ...EMPTY_SYMPTOMS });
  const [basalGiven, setBasalGiven] = useState(true);
  const [insulinTime, setInsulinTime] = useState(() => {
    if (!history.lastConfirmedDoseAt) return '';
    const at = new Date(history.lastConfirmedDoseAt);
    if (!Number.isFinite(at.getTime())) return '';
    if (Date.now() - at.getTime() > 24 * 60 * 60 * 1000) return '';
    return clockTimeNow(at);
  });
  const [cgmInUse, setCgmInUse] = useState(false);
  const [pending, setPending] = useState<PendingAssessment | null>(null);
  const [saveWarning, setSaveWarning] = useState(false);
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const dialogHeadingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  useEffect(() => {
    void requestPersistentStorage();
  }, []);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (pending || step >= 3) return;
    stepHeadingRef.current?.focus();
  }, [step, pending]);

  useEffect(() => {
    if (!pending) return;
    dialogHeadingRef.current?.focus();
    const dialog = document.querySelector<HTMLElement>('.readback-dialog');
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPending(null);
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;
      const items = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((item) => item.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!dialog.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && (active === first || active === dialogHeadingRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [pending]);

  useEffect(() => {
    if (step >= 3) return;
    saveDraft({
      glucose: glucoseText,
      bloodKetone: bloodKetoneText,
      urineKetone,
      ketoneType,
      step,
    });
  }, [glucoseText, bloodKetoneText, urineKetone, ketoneType, step]);

  const errorFor = (field: string) => issues.find((issue) => issue.field === field)?.message;

  const setSymptom = (key: keyof Symptoms) => (value: boolean) =>
    setSymptoms((previous) => ({ ...previous, [key]: value }));

  const handleUnitChange = (unit: GlucoseUnit) => {
    if (unit === profile.glucoseUnit) return;
    const current = parseDecimal(glucoseText);
    if (current !== null && current > 0) {
      setGlucoseText(
        unit === 'mgdl'
          ? String(Math.round(mmolToMgdl(current)))
          : String(Number(mgdlToMmol(current).toFixed(1))),
      );
    }
    setIsfText(convertIsfText(isfText, unit));
    setProfile((previous) => ({ ...previous, glucoseUnit: unit }));
  };

  const planIssue = (): ValidationIssue | null => {
    const weight = parseDecimal(weightText);
    if (weightText.trim() && (weight === null || weight < 2 || weight > 250)) {
      return { field: 'weight', message: 'Enter a weight between 2 and 250 kg, or leave it blank.' };
    }
    const tdd = parseDecimal(tddText);
    if (tddText.trim() && (tdd === null || tdd < 1 || tdd > 300)) {
      return { field: 'tdd', message: 'Enter a total daily dose between 1 and 300 units.' };
    }
    const isf = parseDecimal(isfText);
    if (isfText.trim() && (isf === null || isf <= 0)) {
      return { field: 'isf', message: 'Enter a positive insulin sensitivity factor, or leave it blank.' };
    }
    return null;
  };

  const readingsIssue = (): ValidationIssue | null => {
    const glucose = parseDecimal(glucoseText);
    if (glucose === null) {
      return { field: 'glucose', message: 'Enter the current glucose value.' };
    }
    const glucoseMmol = profile.glucoseUnit === 'mgdl' ? mgdlToMmol(glucose) : glucose;
    if (glucoseMmol < 1.1 || glucoseMmol > 40) {
      return {
        field: 'glucose',
        message:
          profile.glucoseUnit === 'mgdl'
            ? 'Enter a glucose between 20 and 720 mg/dL.'
            : 'Enter a glucose between 1.1 and 40 mmol/L.',
      };
    }
    if (ketoneType === 'blood') {
      const ketone = parseDecimal(bloodKetoneText);
      if (ketone === null) {
        return { field: 'ketones', message: 'Enter the blood ketone value.' };
      }
      if (ketone < 0 || ketone > 8) {
        return { field: 'ketones', message: 'Blood ketones should be between 0 and 8 mmol/L.' };
      }
    } else if (!urineKetone) {
      return { field: 'ketones', message: 'Choose the urine ketone result.' };
    }
    if (ketoneType === 'blood' && previousKetoneText.trim()) {
      const previous = parseDecimal(previousKetoneText);
      if (previous === null || previous < 0 || previous > 8) {
        return {
          field: 'previousKetones',
          message: 'Enter the previous blood ketone value between 0 and 8 mmol/L, or leave it blank.',
        };
      }
    }
    return null;
  };

  const goNext = () => {
    const issue = step === 0 ? planIssue() : readingsIssue();
    if (issue) {
      setIssues([issue]);
      return;
    }
    setIssues([]);
    setStep((value) => Math.min(value + 1, 2));
    scrollTop();
  };

  const goBack = () => {
    setIssues([]);
    setStep((value) => Math.max(value - 1, 0));
    scrollTop();
  };

  const preparedAssessment = (): PendingAssessment | null => {
    const plan = planIssue();
    if (plan) {
      setIssues([plan]);
      setStep(0);
      return null;
    }

    const minutes = insulinTime ? minutesSinceClock(insulinTime) : null;
    if (insulinTime && minutes === null) {
      setIssues([{ field: 'insulin', message: 'Enter a valid clock time, or leave it blank.' }]);
      setStep(2);
      return null;
    }

    const glucose = parseDecimal(glucoseText) ?? 0;
    const glucoseMmol = profile.glucoseUnit === 'mgdl' ? mgdlToMmol(glucose) : glucose;
    const bloodKetone = parseDecimal(bloodKetoneText);
    const previousKetone = previousKetoneText.trim() ? parseDecimal(previousKetoneText) : null;
    const isf = parseDecimal(isfText);

    const nextProfile: Profile = {
      ...profile,
      ageBand,
      regimen,
      doseBasis,
      weightKg: parseDecimal(weightText),
      tddUnits: parseDecimal(tddText),
      isfMmolPerUnit:
        isf === null || isf <= 0 ? null : profile.glucoseUnit === 'mgdl' ? mgdlToMmol(isf) : isf,
      ketoneType,
    };

    const input: AssessmentInput = {
      glucoseMmol,
      ketoneType,
      bloodKetoneMmol: ketoneType === 'blood' ? bloodKetone : null,
      urineKetone: ketoneType === 'urine' && urineKetone ? urineKetone : null,
      trend,
      symptoms,
      basalGiven,
      minutesSinceRapidInsulin: minutes,
      cgmInUse,
      previousKetoneMmol: ketoneType === 'blood' ? previousKetone : null,
      supplementalDosesGiven: Number(dosesGivenText),
    };

    const nextIssues = validateAssessment(input, nextProfile);
    if (nextIssues.length > 0) {
      setIssues(nextIssues);
      const fields = nextIssues.map((issue) => issue.field);
      setStep(
        fields.some((field) => field === 'glucose' || field === 'ketones')
          ? 1
          : fields.some((field) => field === 'insulin')
            ? 2
            : 0,
      );
      return null;
    }

    return { input, profile: nextProfile };
  };

  const calculate = () => {
    const prepared = preparedAssessment();
    if (!prepared) return;
    setIssues([]);
    setPending(prepared);
    scrollTop();
  };

  const confirmAssessment = () => {
    if (!pending) return;
    const nextResult = assess(pending.input, pending.profile);
    setProfile(pending.profile);

    const profileSaved = saveProfile(pending.profile);
    const lastSaved = saveLastResult(nextResult);
    const logSaved = addLog(nextResult).saved;
    const active = saveActiveCheck(nextResult);
    const activeSaved = loadActiveCheck()?.createdAt === active.createdAt;
    setSaveWarning(!(profileSaved && lastSaved && logSaved && activeSaved));

    clearDraft();
    setLastResult(nextResult);
    setIssues([]);
    setPending(null);
    setStep(3);
    scrollTop();
  };

  const newCheck = () => {
    clearDraft();
    const fresh = recentEpisodeContext();
    setGlucoseText('');
    setBloodKetoneText('');
    setUrineKetone('');
    setTrend('unknown');
    setSymptoms({ ...EMPTY_SYMPTOMS });
    setBasalGiven(true);
    setPreviousKetoneText(
      fresh.previousKetoneMmol !== null ? String(fresh.previousKetoneMmol) : '',
    );
    setDosesGivenText(String(Math.min(fresh.supplementalDosesGiven, 2)));
    setInsulinTime(
      fresh.lastConfirmedDoseAt ? clockTimeNow(new Date(fresh.lastConfirmedDoseAt)) : '',
    );
    setCgmInUse(false);
    setPending(null);
    setSaveWarning(false);
    setIssues([]);
    setStep(1);
    scrollTop();
  };

  const editReadings = () => {
    setStep(1);
    scrollTop();
  };

  const emergencySymptom =
    symptoms.unconsciousOrSeizure ||
    symptoms.rapidBreathing ||
    symptoms.fruityBreath ||
    symptoms.drowsyConfused;

  const pendingSymptoms = pending
    ? (Object.keys(SYMPTOM_LABELS) as (keyof Symptoms)[])
        .filter((key) => pending.input.symptoms[key])
        .map((key) => SYMPTOM_LABELS[key])
    : [];
  const pendingKetone = pending
    ? pending.input.ketoneType === 'blood'
      ? `Blood · ${pending.input.bloodKetoneMmol ?? '—'} mmol/L`
      : `Urine · ${
          pending.input.urineKetone ? URINE_KETONE_LABEL[pending.input.urineKetone] : 'Not recorded'
        }`
    : '';

  const seesResult = step === 3 && lastResult !== null;

  return (
    <div className="app-page assess-page">
      <div className="page-head">
        <span className="eyebrow">Sick-day check</span>
        <h1>{seesResult ? 'Your plan' : 'Build a safe plan.'}</h1>
        <p>
          {seesResult
            ? 'Read the dose, the fluids and the recheck time together. If anything changes, run a new check.'
            : 'Three short steps. The rule engine uses published paediatric sick-day guidance and never guesses a dose.'}
        </p>
        <p className="review-badge" role="note">
          <Icon name="alert" size={15} /> Not clinically reviewed — confirm with your team.
        </p>
      </div>

      {!seesResult && lastResult && (
        <div className="last-check">
          <div className="last-check-copy">
            <span>Previous check · {formatDateTime(lastResult.createdAt)}</span>
            <strong>
              {lastResult.glucoseDisplay} · {lastResult.ketoneLabel}
            </strong>
          </div>
          <TriageBadge triage={lastResult.triage} />
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => {
              setStep(3);
              scrollTop();
            }}
          >
            View
          </button>
        </div>
      )}

      {!seesResult && (
        <ol className="stepper" aria-label="Assessment progress">
          {STEP_LABELS.map((label, index) => {
            const isDone = step > index;
            const isCurrent = step === index;
            return (
              <li
                key={label}
                className={`stepper-item ${isDone ? 'is-done' : ''} ${isCurrent ? 'is-current' : ''}`}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (isDone) {
                      setStep(index);
                      setIssues([]);
                    }
                  }}
                  disabled={!isDone}
                  aria-current={isCurrent ? 'step' : undefined}
                >
                  <span className="stepper-dot">
                    {isDone ? <Icon name="check" size={14} strokeWidth={2.4} /> : index + 1}
                  </span>
                  <span className="stepper-label">{label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {seesResult && lastResult && (
        <>
          {saveWarning && (
            <div className="form-errors save-warning" role="alert">
              <Icon name="alert" size={18} />
              <div>
                <strong>This plan could not be fully saved</strong>
                <p>
                  Browser storage is unavailable or full. Export your data from Settings before
                  closing this tab. The plan is still shown below.
                </p>
              </div>
            </div>
          )}
          <AssessmentResultView result={lastResult} onNewCheck={newCheck} onEditReadings={editReadings} />
        </>
      )}

      {!seesResult && (
        <div className="assess-grid">
          <form
            className="form-card"
            onSubmit={(event) => {
              event.preventDefault();
              if (step === 2) calculate();
              else goNext();
            }}
          >
            {issues.length > 0 && (
              <div className="form-errors" role="alert">
                <Icon name="alert" size={18} />
                <div>
                  <strong>Check these before continuing</strong>
                  <ul>
                    {issues.map((issue) => (
                      <li key={`${issue.field}-${issue.message}`}>{issue.message}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {step === 0 && (
              <div className="form-section">
                <div className="form-section-head">
                  <span className="form-step">01</span>
                                      <div>
                    <h2 ref={stepHeadingRef} tabIndex={-1}>Your insulin plan</h2>
                    <p>Used only to size the supplemental dose. It stays on this device.</p>
                  </div>
                </div>

                <Field label="Age group" hint="Paediatric guidance differs for young children and teenagers.">
                  <ChoiceGroup
                    name="ageBand"
                    label="Age group"
                    value={ageBand}
                    onChange={setAgeBand}
                    columns={4}
                    options={AGE_OPTIONS}
                  />
                </Field>

                <div className="field-row">
                  <Field
                    label="Weight"
                    htmlFor="weight"
                    optional
                    hint="Enables the units-per-kilogram method."
                    error={errorFor('weight')}
                  >
                    <InputWithSuffix
                      id="weight"
                      value={weightText}
                      onChange={setWeightText}
                      suffix="kg"
                      placeholder="e.g. 32"
                      min={2}
                      max={250}
                      invalid={Boolean(errorFor('weight'))}
                    />
                  </Field>
                  <Field
                    label="Total daily insulin dose"
                    htmlFor="tdd"
                    optional
                    hint="All basal and bolus insulin in a usual 24 hours."
                    error={errorFor('tdd')}
                  >
                    <InputWithSuffix
                      id="tdd"
                      value={tddText}
                      onChange={setTddText}
                      suffix="U/day"
                      placeholder="e.g. 24"
                      min={1}
                      max={300}
                      invalid={Boolean(errorFor('tdd'))}
                    />
                  </Field>
                </div>

                <div className="inline-info">
                  <Icon name="info" size={15} />
                  <p>
                    Add both if you can. The app will show the TDD percentage and the weight-based
                    alternative side by side.
                  </p>
                </div>

                <Field label="Insulin regimen">
                  <ChoiceGroup
                    name="regimen"
                    label="Insulin regimen"
                    value={regimen}
                    onChange={setRegimen}
                    columns={2}
                    options={REGIMEN_OPTIONS}
                  />
                </Field>

                <Field
                  label="Dose calculation method"
                  hint="Both follow published guidance. Choose the one your team uses."
                >
                  <ChoiceGroup
                    name="doseBasis"
                    label="Dose calculation method"
                    value={doseBasis}
                    onChange={setDoseBasis}
                    columns={2}
                    options={DOSE_BASIS_OPTIONS}
                  />
                </Field>

                <Field
                  label="Insulin sensitivity factor"
                  htmlFor="isf"
                  optional
                  hint={`Used only for an estimated usual correction when ketones are normal and glucose is high (${profile.glucoseUnit === 'mgdl' ? 'mg/dL' : 'mmol/L'} lowered by 1 unit).`}
                  error={errorFor('isf')}
                >
                  <InputWithSuffix
                    id="isf"
                    value={isfText}
                    onChange={setIsfText}
                    suffix={profile.glucoseUnit === 'mgdl' ? 'mg/dL per U' : 'mmol/L per U'}
                    placeholder={profile.glucoseUnit === 'mgdl' ? 'e.g. 54' : 'e.g. 3'}
                    min={0.1}
                    step={0.1}
                    invalid={Boolean(errorFor('isf'))}
                  />
                </Field>
              </div>
            )}

            {step === 1 && (
              <div className="form-section">
                <div className="form-section-head">
                  <span className="form-step">02</span>
                                      <div>
                    <h2 ref={stepHeadingRef} tabIndex={-1}>Right now</h2>
                    <p>Use the freshest readings you have. Blood ketones are preferred.</p>
                  </div>
                </div>

                <Field
                  label="Current glucose"
                  htmlFor="glucose"
                  hint="If CGM and symptoms disagree, use a finger-prick value."
                  error={errorFor('glucose')}
                >
                  <div className="unit-input">
                    <input
                      id="glucose"
                      className="input input-bare"
                      type="number"
                      inputMode="decimal"
                      value={glucoseText}
                      onChange={(event) => setGlucoseText(event.target.value)}
                      placeholder={profile.glucoseUnit === 'mgdl' ? 'e.g. 282' : 'e.g. 15.7'}
                      min={profile.glucoseUnit === 'mgdl' ? 20 : 1.1}
                      max={profile.glucoseUnit === 'mgdl' ? 720 : 40}
                      step={profile.glucoseUnit === 'mgdl' ? 1 : 0.1}
                      aria-invalid={Boolean(errorFor('glucose')) || undefined}
                    />
                    <div className="unit-toggle" role="group" aria-label="Glucose unit">
                      <button
                        type="button"
                        className={profile.glucoseUnit === 'mmol' ? 'is-active' : ''}
                        onClick={() => handleUnitChange('mmol')}
                      >
                        mmol/L
                      </button>
                      <button
                        type="button"
                        className={profile.glucoseUnit === 'mgdl' ? 'is-active' : ''}
                        onClick={() => handleUnitChange('mgdl')}
                      >
                        mg/dL
                      </button>
                    </div>
                  </div>
                </Field>

                <Field label="Glucose trend" optional>
                  <ChoiceGroup
                    name="trend"
                    label="Glucose trend"
                    value={trend}
                    onChange={setTrend}
                    columns={4}
                    options={[
                      { value: 'falling', label: 'Falling' },
                      { value: 'steady', label: 'Steady' },
                      { value: 'rising', label: 'Rising' },
                      { value: 'unknown', label: 'Not sure' },
                    ]}
                  />
                </Field>

                <Field label="Ketone measurement">
                  <ChoiceGroup
                    name="ketoneType"
                    label="Ketone measurement"
                    value={ketoneType}
                    onChange={(value) => {
                      setKetoneType(value);
                      setProfile((previous) => ({ ...previous, ketoneType: value }));
                    }}
                    columns={2}
                    options={[
                      { value: 'blood', label: 'Blood ketones', hint: 'Preferred — mmol/L meter' },
                      { value: 'urine', label: 'Urine ketones', hint: 'Dipstick — slower response' },
                    ]}
                  />
                </Field>

                {ketoneType === 'blood' ? (
                  <>
                  <Field
                    label="Blood ketones"
                    htmlFor="blood-ketone"
                    hint="0.6 is the action threshold. 3.0 or above is an emergency."
                    error={errorFor('ketones')}
                  >
                    <InputWithSuffix
                      id="blood-ketone"
                      value={bloodKetoneText}
                      onChange={setBloodKetoneText}
                      suffix="mmol/L"
                      placeholder="e.g. 1.2"
                      min={0}
                      max={8}
                      step={0.1}
                      invalid={Boolean(errorFor('ketones'))}
                    />
                  </Field>
                  <Field
                    label="Previous blood ketones"
                    htmlFor="previous-ketones"
                    optional
                    hint={
                      history.previousAt
                        ? `Auto-filled from the last blood-ketone check on ${formatDateTime(history.previousAt)}. Used to show whether ketones are falling.`
                        : history.urineKetoneSkippedAt
                          ? `Not auto-filled: the last check on ${formatDateTime(history.urineKetoneSkippedAt)} used urine ketones, which cannot be compared with blood ketones. Enter the last blood-ketone value if you have one.`
                          : 'Optional. Used to show whether ketones are falling since the last check.'
                    }
                    error={errorFor('previousKetones')}
                  >
                    <InputWithSuffix
                      id="previous-ketones"
                      value={previousKetoneText}
                      onChange={setPreviousKetoneText}
                      suffix="mmol/L"
                      placeholder="e.g. 1.4"
                      min={0}
                      max={8}
                      step={0.1}
                      invalid={Boolean(errorFor('previousKetones'))}
                    />
                  </Field>
                  </>
                ) : (
                  <Field label="Urine ketones" error={errorFor('ketones')}>
                    <ChoiceGroup
                      name="urineKetone"
                      label="Urine ketones"
                      value={urineKetone || null}
                      onChange={(value) => setUrineKetone(value)}
                      columns={5}
                      options={[
                        { value: 'negative', label: 'Negative' },
                        { value: 'trace', label: 'Trace' },
                        { value: 'small', label: 'Small 1+' },
                        { value: 'moderate', label: 'Moderate 2+' },
                        { value: 'large', label: 'Large 3–4+' },
                      ]}
                    />
                  </Field>
                )}

                <div className="inline-info">
                  <Icon name="info" size={15} />
                  <p>
                    Check ketones even when glucose looks acceptable. Raised ketones can occur with a
                    normal glucose reading.
                  </p>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="form-section">
                <div className="form-section-head">
                  <span className="form-step">03</span>
                                      <div>
                    <h2 ref={stepHeadingRef} tabIndex={-1}>Symptoms and context</h2>
                    <p>These answers can override the dose. Tick only what is true right now.</p>
                  </div>
                </div>

                <div className="symptom-group is-danger">
                  <div className="symptom-head">
                    <h3>DKA warning signs</h3>
                    <p>Emergency findings escalate the plan regardless of the numbers.</p>
                  </div>
                  <div className="check-grid">
                    <CheckRow
                      checked={symptoms.rapidBreathing}
                      onChange={setSymptom('rapidBreathing')}
                      label="Fast or laboured breathing"
                      tone="danger"
                    />
                    <CheckRow
                      checked={symptoms.fruityBreath}
                      onChange={setSymptom('fruityBreath')}
                      label="Fruity or acetone breath"
                      tone="danger"
                    />
                    <CheckRow
                      checked={symptoms.drowsyConfused}
                      onChange={setSymptom('drowsyConfused')}
                      label="Drowsy, confused or hard to wake"
                      tone="danger"
                    />
                    <CheckRow
                      checked={symptoms.abdominalPain}
                      onChange={setSymptom('abdominalPain')}
                      label="Severe abdominal pain"
                      tone="danger"
                    />
                    <CheckRow
                      checked={symptoms.severeDehydration}
                      onChange={setSymptom('severeDehydration')}
                      label="Severe dehydration"
                      hint="Sunken eyes, no urine for 8 h, cold skin"
                      tone="danger"
                    />
                    <CheckRow
                      checked={symptoms.unconsciousOrSeizure}
                      onChange={setSymptom('unconsciousOrSeizure')}
                      label="Unconscious, seizure or cannot swallow"
                      tone="danger"
                    />
                  </div>
                </div>

                {emergencySymptom && (
                  <div className="emergency-inline" role="alert">
                    <Icon name="alert" size={20} />
                    <div>
                      <strong>This may be an emergency.</strong>
                      <p>
                        Call emergency services now. Do not wait for the calculator — it will confirm
                        the escalation, not replace it.
                      </p>
                    </div>
                  </div>
                )}

                <div className="symptom-group">
                  <div className="symptom-head">
                    <h3>Illness</h3>
                  </div>
                  <div className="check-grid">
                    <CheckRow
                      checked={symptoms.fever}
                      onChange={setSymptom('fever')}
                      label="Fever"
                      hint="Temperature above 38°C / 100.4°F"
                    />
                    <CheckRow
                      checked={symptoms.vomiting}
                      onChange={setSymptom('vomiting')}
                      label="Vomiting"
                      hint="One or more episodes"
                    />
                    <CheckRow
                      checked={symptoms.cannotKeepFluids}
                      onChange={setSymptom('cannotKeepFluids')}
                      label="Cannot keep fluids down"
                    />
                  </div>
                </div>

                <div className="symptom-group">
                  <div className="symptom-head">
                    <h3>Insulin and monitoring</h3>
                  </div>
                  <div className="context-grid">
                    <SwitchRow
                      checked={basalGiven}
                      onChange={setBasalGiven}
                      label="Background insulin given today"
                      hint="Basal injection or pump basal rate"
                    />
                    <SwitchRow
                      checked={cgmInUse}
                      onChange={setCgmInUse}
                      label="Using CGM or flash glucose"
                      hint="Confirm dosing highs with a finger prick"
                    />
                    <Field
                      label="Time of last rapid-acting insulin"
                      htmlFor="insulin-time"
                      optional
                      hint={
                        history.lastConfirmedDoseAt
                          ? 'Auto-filled from your last confirmed dose. Change it if that is wrong; a 2-hour minimum applies between rapid-acting doses.'
                          : 'Use the clock time. Leave blank if unknown. A 2-hour minimum applies between rapid-acting doses.'
                      }
                      error={errorFor('insulin')}
                    >
                      <input
                        id="insulin-time"
                        className="input"
                        type="time"
                        value={insulinTime}
                        onChange={(event) => setInsulinTime(event.target.value)}
                        aria-invalid={Boolean(errorFor('insulin')) || undefined}
                      />
                    </Field>
                    <Field
                      label="Supplemental doses already given"
                      hint="Counts the checks from the last 12 hours. Two or more doses without falling ketones escalates the plan."
                    >
                      <ChoiceGroup
                        name="doses-given"
                        label="Supplemental doses already given"
                        value={dosesGivenText}
                        onChange={setDosesGivenText}
                        columns={3}
                        options={[
                          { value: '0', label: 'None' },
                          { value: '1', label: 'One' },
                          { value: '2', label: 'Two or more' },
                        ]}
                      />
                    </Field>
                  </div>
                </div>
              </div>
            )}

            <div className="form-nav">
              {step > 0 ? (
                <button type="button" className="btn btn-ghost" onClick={goBack}>
                  <Icon name="arrowLeft" size={17} /> Back
                </button>
              ) : (
                <span />
              )}
              {step < 2 ? (
                <button type="submit" className="btn btn-primary">
                  Continue <Icon name="arrowRight" size={17} />
                </button>
              ) : (
                <button type="submit" className="btn btn-primary btn-large">
                  <Icon name="shieldCheck" size={19} /> Review and calculate
                </button>
              )}
            </div>
          </form>

          <aside className="assist-panel">
            <div className="assist-emergency">
              <span className="assist-icon">
                <Icon name="phone" size={20} />
              </span>
              <h3>If this is an emergency</h3>
              <p>
                Unconscious, seizing, struggling to breathe or impossible to wake: call your local
                emergency number now. Do not wait to finish this form.
              </p>
            </div>

            <div className="assist-card">
              <h3>Before you start</h3>
              <ul>
                <li>Blood ketones are more useful than urine ketones.</li>
                <li>Never stop basal or background insulin.</li>
                <li>Supplemental doses add to the usual food bolus.</li>
                <li>Do not repeat rapid-acting insulin within 2 hours.</li>
              </ul>
            </div>

            <div className="assist-card assist-summary">
              <h3>This check uses</h3>
              <dl>
                <div>
                  <dt>Weight</dt>
                  <dd>{weightText ? `${weightText} kg` : 'Not set'}</dd>
                </div>
                <div>
                  <dt>TDD</dt>
                  <dd>{tddText ? `${tddText} U/day` : 'Not set'}</dd>
                </div>
                <div>
                  <dt>Regimen</dt>
                  <dd>{regimen === 'pump' ? 'Insulin pump' : 'Injections'}</dd>
                </div>
                <div>
                  <dt>Dose method</dt>
                  <dd>{doseBasis === 'tdd' ? '% of TDD' : 'Units per kg'}</dd>
                </div>
              </dl>
              {!weightText && !tddText && (
                <p className="assist-warning">
                  Add a TDD or weight, or the app cannot size a supplemental dose.
                </p>
              )}
            </div>

            <p className="assist-disclaimer">
              Decision support only. Your diabetes team’s written sick-day plan takes precedence.
            </p>
          </aside>
        </div>
      )}

      {pending && (
        <div
          className="readback-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPending(null);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 50,
            display: 'grid',
            placeItems: 'center',
            padding: '1rem',
            background: 'rgba(20, 24, 28, 0.55)',
            overflowY: 'auto',
          }}
        >
          <section
            className="panel form-card readback-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="readback-title"
            style={{ width: 'min(42rem, 100%)', maxHeight: '90vh', overflowY: 'auto' }}
          >
            <span className="eyebrow">Before you calculate</span>
            <h2 id="readback-title" ref={dialogHeadingRef} tabIndex={-1}>
              Check the readings
            </h2>
            <p>
              These values will size the plan. Go back if a unit, reading or time is wrong.
            </p>

            <dl className="readback-facts">
              <div>
                <dt>Glucose</dt>
                <dd>{formatGlucose(pending.input.glucoseMmol, pending.profile.glucoseUnit)}</dd>
              </div>
              <div>
                <dt>Ketones</dt>
                <dd>{pendingKetone}</dd>
              </div>
              <div>
                <dt>Previous ketones</dt>
                <dd>
                  {pending.input.previousKetoneMmol !== null &&
                  pending.input.previousKetoneMmol !== undefined
                    ? `${pending.input.previousKetoneMmol} mmol/L`
                    : 'Not recorded'}
                </dd>
              </div>
              <div>
                <dt>Supplemental doses already given</dt>
                <dd>{pending.input.supplementalDosesGiven ?? 0}</dd>
              </div>
              <div>
                <dt>Trend</dt>
                <dd>{TREND_LABELS[pending.input.trend]}</dd>
              </div>
              <div>
                <dt>Last rapid-acting insulin</dt>
                <dd>
                  {insulinTime || 'Unknown'}
                  {pending.input.minutesSinceRapidInsulin !== null
                    ? ` · ${pending.input.minutesSinceRapidInsulin} min ago`
                    : ''}
                </dd>
              </div>
              <div>
                <dt>Weight</dt>
                <dd>{pending.profile.weightKg ? `${pending.profile.weightKg} kg` : 'Not set'}</dd>
              </div>
              <div>
                <dt>TDD</dt>
                <dd>{pending.profile.tddUnits ? `${pending.profile.tddUnits} U/day` : 'Not set'}</dd>
              </div>
              <div>
                <dt>Insulin sensitivity factor</dt>
                <dd>
                  {pending.profile.isfMmolPerUnit
                    ? `${pending.profile.isfMmolPerUnit} ${pending.profile.glucoseUnit === 'mgdl' ? 'mg/dL' : 'mmol/L'} per U`
                    : 'Not set'}
                </dd>
              </div>
              <div>
                <dt>Regimen</dt>
                <dd>{pending.profile.regimen === 'pump' ? 'Insulin pump' : 'Injections'}</dd>
              </div>
              <div>
                <dt>Dose method</dt>
                <dd>
                  {pending.profile.doseBasis === 'tdd' ? 'Percentage of TDD' : 'Units per kg'}
                </dd>
              </div>
              <div>
                <dt>Background insulin</dt>
                <dd>{pending.input.basalGiven ? 'Given' : 'Not given'}</dd>
              </div>
              <div>
                <dt>CGM or flash</dt>
                <dd>{pending.input.cgmInUse ? 'In use' : 'Not in use'}</dd>
              </div>
              <div>
                <dt>Symptoms</dt>
                <dd>{pendingSymptoms.length > 0 ? pendingSymptoms.join(', ') : 'None selected'}</dd>
              </div>
            </dl>

            {pending.input.minutesSinceRapidInsulin !== null &&
              pending.input.minutesSinceRapidInsulin < 120 && (
                <div className="inline-alert" role="status">
                  <Icon name="alert" size={16} /> Less than 2 hours since the last rapid-acting dose.
                  The plan will withhold a repeat dose.
                </div>
              )}

            <div className="form-nav">
              <button type="button" className="btn btn-ghost" onClick={() => setPending(null)}>
                <Icon name="arrowLeft" size={17} /> Back to edit
              </button>
              <button type="button" className="btn btn-primary" onClick={confirmAssessment}>
                <Icon name="shieldCheck" size={18} /> Confirm and calculate
              </button>
            </div>
          </section>
        </div>
      )}

    </div>
  );
}
