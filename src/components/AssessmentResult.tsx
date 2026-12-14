import { useEffect, useRef, useState } from 'react';
import {
  doseDisposition,
  formatClock,
  formatDateTime,
  formatMinutes,
  formatPercentRange,
  formatRange,
  type Action,
  type AssessmentResult,
} from '../engine';
import { SOURCES_VERIFIED_AT } from '../content/protocol';
import { buildSummaryText, copyText } from '../lib/summary';
import { loadDoseRecord, recordDoseGiven } from '../lib/storage';
import { loadPreferences, updatePreferences } from '../lib/preferences';
import { Icon, type IconName } from './Icon';
import { TriageBadge } from './Status';

const TONE_ICON: Record<Action['tone'], IconName> = {
  critical: 'alert',
  warning: 'info',
  info: 'activity',
  success: 'check',
};

const PRIMARY_ACTION_IDS = new Set([
  'call-emergency',
  'call-team',
  'supplemental-dose',
  'hold-dose',
  'hypo',
  'pump-site',
  'recheck',
  'missing-dose-input',
]);

export function AssessmentResultView({
  result,
  onNewCheck,
  onEditReadings,
}: {
  result: AssessmentResult;
  onNewCheck: () => void;
  onEditReadings: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const explanation = result.dose.explanation ?? [];
  const requiresConfirmation = result.dose.requiresConfirmation ?? false;
  const confirmationReason = result.dose.confirmationReason ?? null;
  const [confirmed, setConfirmed] = useState(!requiresConfirmation);
  const [focusMode, setFocusMode] = useState(() => loadPreferences().focusMode);
  const [doseGiven, setDoseGiven] = useState<boolean | null>(() => loadDoseRecord(result.createdAt));
  const [recordError, setRecordError] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const warnings = result.warnings ?? [];
  const redFlags = result.redFlags ?? [];
  const actions = result.actions ?? [];
  const rationale = result.rationale ?? [];

  const disposition = doseDisposition(result.dose);
  const withheld = disposition === 'wait';
  const hasDose = disposition !== 'none';
  const shareBlocked = requiresConfirmation && !confirmed;
  const percentText = formatPercentRange(result.dose.percentLow, result.dose.percentHigh);
  const doseCaption = result.dose.usualCorrectionUnits
    ? 'Estimated usual correction from your insulin sensitivity factor.'
    : result.dose.basis === 'tdd'
      ? `${percentText} of total daily insulin.`
      : 'Calculated from body weight.';
  const earliestRepeat = result.dose.earliestRepeatAt
    ? formatClock(result.dose.earliestRepeatAt)
    : null;

  const primaryActions = actions.filter(
    (action, index) => index < 3 || PRIMARY_ACTION_IDS.has(action.id),
  );
  const moreActions = actions.filter((action) => !primaryActions.includes(action));

  useEffect(() => {
    setConfirmed(!requiresConfirmation);
    setDoseGiven(loadDoseRecord(result.createdAt));
    setRecordError(false);
    headingRef.current?.focus();
  }, [result.createdAt, requiresConfirmation]);

  const toggleFocusMode = () => {
    const next = updatePreferences({ focusMode: !focusMode });
    setFocusMode(next.focusMode);
  };

  const handleDoseRecord = (given: boolean) => {
    const ok = recordDoseGiven(result.createdAt, given);
    setRecordError(!ok);
    if (ok) setDoseGiven(given);
  };

  const handleCopy = async () => {
    const ok = await copyText(buildSummaryText(result));
    setCopied(ok);
    window.setTimeout(() => setCopied(false), 2500);
  };

  const renderAction = (action: Action) => (
    <li key={action.id} className={`action action-${action.tone}`}>
      <span className="action-icon">
        <Icon name={TONE_ICON[action.tone]} size={16} />
      </span>
      <div>
        <strong>{action.title}</strong>
        <p>{action.detail}</p>
        {action.contact && (
          <a
            className="action-contact"
            href={`tel:${action.contact.phone.replace(/[^\d+]/g, '')}`}
          >
            <Icon name="phone" size={14} /> {action.contact.label}: {action.contact.phone}
          </a>
        )}
      </div>
    </li>
  );

  const printDose =
    disposition === 'give'
      ? `GIVE ${formatRange(result.dose.unitsLow, result.dose.unitsHigh)} rapid-acting insulin.`
      : disposition === 'wait'
        ? `DO NOT GIVE YET. Planned dose: ${formatRange(result.dose.unitsLow, result.dose.unitsHigh)}. ${
            result.dose.holdReason ?? ''
          }${earliestRepeat ? ` Earliest repeat: ${earliestRepeat}.` : ''}`
        : `NO SUPPLEMENTAL DOSE. ${result.dose.label}${
            result.dose.holdReason ? ` — ${result.dose.holdReason}` : ''
          }`;

  return (
    <div className={`result-view triage-${result.triage} ${focusMode ? 'is-focus' : ''}`}>
      <p className="review-badge no-print" role="note">
        <Icon name="alert" size={15} /> Not clinically reviewed — confirm with your team.
      </p>
      <section className="triage-hero print-keep">
        <div className="triage-hero-top">
          <TriageBadge triage={result.triage} label={result.triageLabel} />
          <span className="triage-time">{formatDateTime(result.createdAt)}</span>
        </div>
        <h2 ref={headingRef} tabIndex={-1}>
          {result.headline}
        </h2>
        <p>{result.summary}</p>
        <div className="triage-metrics">
          <div>
            <span>Glucose</span>
            <strong>{result.glucoseDisplay}</strong>
          </div>
          <div>
            <span>Ketones</span>
            <strong>{result.ketoneLabel}</strong>
            <small>{result.ketoneDisplay.replace(/^(Blood|Urine) ketones: /, '')}</small>
          </div>
          <div>
            <span>Next check</span>
            <strong>{formatClock(result.monitoring.nextCheckAt)}</strong>
            <small>
              {formatMinutes(Math.min(result.monitoring.glucoseMinutes, result.monitoring.ketoneMinutes))} from now
            </small>
          </div>
        </div>
      </section>

      <div className="result-toolbar no-print">
        <button
          type="button"
          className={`btn btn-secondary btn-small ${focusMode ? 'is-active' : ''}`}
          onClick={toggleFocusMode}
          aria-pressed={focusMode}
          title="Large, dim screen for night checks."
          aria-label={focusMode ? 'Switch to full view' : 'Night view: large, dim screen for night checks'}
        >
          <Icon name="sparkles" size={16} /> {focusMode ? 'Full view' : 'Night view'}
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-small"
          onClick={handleCopy}
          disabled={shareBlocked}
          title={shareBlocked ? 'Confirm the high dose before copying this plan.' : undefined}
        >
          <Icon name={copied ? 'check' : 'copy'} size={16} /> {copied ? 'Copied' : 'Copy plan'}
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-small"
          onClick={() => window.print()}
          disabled={shareBlocked}
          title={shareBlocked ? 'Confirm the high dose before printing this plan.' : undefined}
        >
          <Icon name="printer" size={16} /> Print
        </button>
        <button type="button" className="btn btn-secondary btn-small" onClick={onEditReadings}>
          <Icon name="refresh" size={16} /> Edit readings
        </button>
        <button type="button" className="btn btn-primary btn-small" onClick={onNewCheck}>
          <Icon name="plus" size={16} /> New check
        </button>
      </div>
      {shareBlocked && (
        <p className="share-blocked-note no-print" role="status">
          <Icon name="alert" size={15} /> Confirm the high dose above before copying or printing.
        </p>
      )}

      <div className="result-sticky no-print" aria-label="Plan summary">
        <div>
          <span>Dose</span>
          <strong>
            {hasDose
              ? `${withheld ? 'Hold · ' : ''}${formatRange(result.dose.unitsLow, result.dose.unitsHigh)}`
              : 'None'}
          </strong>
        </div>
        <div>
          <span>Fluids</span>
          <strong>
            {result.fluids.mlPerHourLow}–{result.fluids.mlPerHourHigh} mL/h
          </strong>
        </div>
        <div>
          <span>Next check</span>
          <strong>{formatClock(result.monitoring.nextCheckAt)}</strong>
        </div>
      </div>

      <div className="result-grid">
        <section className={`panel panel-dose ${withheld ? 'is-withheld' : ''}`}>
          <div className="panel-head">
            <div>
              <span className="panel-kicker">Supplemental insulin</span>
              <h3>{result.dose.label}</h3>
            </div>
            <span className={`panel-icon ${hasDose ? 'is-brand' : 'is-muted'}`}>
              <Icon name="syringe" size={22} />
            </span>
          </div>

          <p className="review-badge review-badge--dose" role="note">
            <Icon name="alert" size={14} /> Not clinically reviewed — confirm with your team.
          </p>

          {hasDose ? (
            <>
              {withheld && (
                <div className="withheld-banner" role="alert">
                  <Icon name="alert" size={20} />
                  <div>
                    <strong>DO NOT GIVE YET</strong>
                    <span>
                      {earliestRepeat
                        ? `Wait until ${earliestRepeat} at the earliest.`
                        : 'Wait before repeating rapid-acting insulin.'}
                    </span>
                  </div>
                </div>
              )}
              <div className={`dose-value ${withheld ? 'is-withheld' : ''}`}>
                {formatRange(result.dose.unitsLow, result.dose.unitsHigh)}
              </div>
              <p className="dose-caption">{doseCaption}</p>
              <dl className="dose-facts">
                {result.dose.tddUnitsLow !== null && result.dose.tddUnitsHigh !== null && (
                  <div>
                    <dt>TDD method</dt>
                    <dd>{formatRange(result.dose.tddUnitsLow, result.dose.tddUnitsHigh)}</dd>
                  </div>
                )}
                {result.dose.weightUnitsLow !== null && result.dose.weightUnitsHigh !== null && (
                  <div>
                    <dt>Weight method</dt>
                    <dd>{formatRange(result.dose.weightUnitsLow, result.dose.weightUnitsHigh)}</dd>
                  </div>
                )}
                <div>
                  <dt>Repeat</dt>
                  <dd>
                    {withheld
                      ? earliestRepeat
                        ? `Wait until ${earliestRepeat}`
                        : 'Do not repeat yet'
                      : 'Not within 2 h'}
                  </dd>
                </div>
              </dl>
              {withheld ? (
                <p className="dose-note dose-note-withheld">
                  Do not give this dose yet. Follow the hold instruction below.
                </p>
              ) : (
                <p className="dose-note">
                  Give as rapid-acting insulin, in addition to the usual mealtime bolus for any
                  carbohydrate eaten.
                </p>
              )}
              {withheld && (
                <p className="inline-alert">
                  <Icon name="alert" size={16} /> {result.dose.holdReason}
                </p>
              )}
              {explanation.length > 0 && (
                <div className="dose-explanation print-keep">
                  <strong>How this dose was calculated</strong>
                  <ul>
                    {explanation.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              )}
              {disposition === 'give' && (
                <div className="dose-record no-print">
                  <span className="dose-record-label">Did you give this dose?</span>
                  <div className="dose-record-actions">
                    <button
                      type="button"
                      className={`btn btn-small ${doseGiven === true ? 'btn-primary' : 'btn-secondary'}`}
                      aria-pressed={doseGiven === true}
                      onClick={() => handleDoseRecord(true)}
                    >
                      <Icon name="check" size={15} /> Yes, given
                    </button>
                    <button
                      type="button"
                      className={`btn btn-small ${doseGiven === false ? 'btn-danger' : 'btn-secondary'}`}
                      aria-pressed={doseGiven === false}
                      onClick={() => handleDoseRecord(false)}
                    >
                      <Icon name="x" size={15} /> No, not given
                    </button>
                  </div>
                  <p className="dose-record-note" role="status">
                    {recordError
                      ? 'This record could not be saved. Export your data from Settings and tell your team.'
                      : doseGiven === null
                        ? 'Optional. This stays on this device and only records what happened; it never changes the plan.'
                        : doseGiven
                          ? 'Recorded as given. Your next check will pre-fill this time as the last dose.'
                          : 'Recorded as not given.'}
                  </p>
                </div>
              )}
              {requiresConfirmation && (
                <div className="dose-confirmation no-print">
                  <p>
                    <Icon name="alert" size={16} /> {confirmationReason}
                  </p>
                  <label>
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(event) => setConfirmed(event.target.checked)}
                    />
                    I have confirmed this dose with my diabetes team
                  </label>
                </div>
              )}
              {confirmed && requiresConfirmation && (
                <p className="print-only confirmation-print">
                  ☑ I have confirmed this dose with my diabetes team.
                </p>
              )}
            </>
          ) : (
            <div className="dose-empty">
              <p className="dose-placeholder">No dose calculated</p>
              <p>{result.dose.holdReason ?? 'No supplemental insulin is indicated from this reading.'}</p>
            </div>
          )}
        </section>

        <section className="panel panel-hydration">
          <div className="panel-head">
            <div>
              <span className="panel-kicker">Hydration</span>
              <h3>{result.fluids.label}</h3>
            </div>
            <span className="panel-icon is-blue">
              <Icon name="droplet" size={22} />
            </span>
          </div>
          <div className="fluid-value">
            {result.fluids.mlPerHourLow}–{result.fluids.mlPerHourHigh}
            <span>mL/hour</span>
          </div>
          <p className="fluid-sips">
            {result.fluids.sipMlLow}–{result.fluids.sipMlHigh} mL every {result.fluids.sipEveryMinutes}{' '}
            minutes
          </p>
          <p className="panel-note">{result.fluids.note}</p>
        </section>

        <section className="panel panel-monitoring">
          <div className="panel-head">
            <div>
              <span className="panel-kicker">Monitoring</span>
              <h3>Next check at {formatClock(result.monitoring.nextCheckAt)}</h3>
            </div>
            <span className="panel-icon is-amber">
              <Icon name="clock" size={22} />
            </span>
          </div>
          <div className="monitor-rows">
            <div>
              <span>Glucose</span>
              <strong>every {formatMinutes(result.monitoring.glucoseMinutes)}</strong>
            </div>
            <div>
              <span>Ketones</span>
              <strong>every {formatMinutes(result.monitoring.ketoneMinutes)}</strong>
            </div>
          </div>
          <p className="panel-note">
            Persistent vomiting or any new breathing, alertness or abdominal symptom means escalate
            immediately — do not wait for the timer.
          </p>
        </section>

        <section className="panel panel-actions">
          <div className="panel-head">
            <div>
              <span className="panel-kicker">Action plan</span>
              <h3>What to do now</h3>
            </div>
            <span className="panel-icon is-brand">
              <Icon name="check" size={22} />
            </span>
          </div>
          <ol className="action-list">{primaryActions.map(renderAction)}</ol>
          {moreActions.length > 0 && (
            <details className="more-actions">
              <summary>More guidance ({moreActions.length})</summary>
              <ol className="action-list">{moreActions.map(renderAction)}</ol>
            </details>
          )}
        </section>

        <section className="panel panel-safety">
          <div className="panel-head">
            <div>
              <span className="panel-kicker">Safety notes</span>
              <h3>Read before dosing</h3>
            </div>
            <span className="panel-icon is-amber">
              <Icon name="alert" size={22} />
            </span>
          </div>
          <ul className="warning-list">
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </section>

        <section className="panel panel-redflags">
          <div className="panel-head">
            <div>
              <span className="panel-kicker">Escalation</span>
              <h3>Red flags — get emergency care</h3>
            </div>
            <span className="panel-icon is-red">
              <Icon name="phone" size={22} />
            </span>
          </div>
          <ul className="redflag-list">
            {redFlags.map((flag) => (
              <li key={flag}>{flag}</li>
            ))}
          </ul>
        </section>

        <details className="panel panel-rationale">
          <summary>
            <span>
              <span className="panel-kicker">Transparency</span>
              <strong>Why this plan</strong>
            </span>
            <Icon name="chevronDown" size={18} />
          </summary>
          <ol className="rationale-list">
            {rationale.map((item) => (
              <li key={item.rule}>
                <p>{item.rule}</p>
                <span>{item.source}</span>
              </li>
            ))}
          </ol>
          <p className="rationale-version">
            Rule engine v{result.ruleVersion} · Generated {formatDateTime(result.createdAt)} ·{' '}
            {result.profile.regimen === 'pump' ? 'Insulin pump' : 'Multiple daily injections'} ·{' '}
            {result.profile.tddUnits ? `${result.profile.tddUnits} U TDD` : 'TDD not set'}
            {result.profile.weightKg ? ` · ${result.profile.weightKg} kg` : ''}
          </p>
        </details>
      </div>

      <section className="print-only care-plan-print">
        <h2>SokeriShield care plan</h2>
        <p>Generated {formatDateTime(result.createdAt)}</p>
        <p>
          <strong>Assessment:</strong> {result.headline}
        </p>
        <p>
          <strong>Glucose:</strong> {result.glucoseDisplay} · <strong>Ketones:</strong>{' '}
          {result.ketoneDisplay} ({result.ketoneLabel})
        </p>
        <p>
          <strong>Dose:</strong> {printDose}
        </p>
        {disposition === 'give' && (
          <p>
            <strong>Dose record:</strong>{' '}
            {doseGiven === true
              ? 'Confirmed given'
              : doseGiven === false
                ? 'Confirmed not given'
                : 'Not recorded'}
          </p>
        )}
        {requiresConfirmation && (
          <p>
            <strong>High-dose check:</strong> {confirmationReason}
          </p>
        )}
        <p>
          <strong>Next check:</strong> {formatClock(result.monitoring.nextCheckAt)} · glucose every{' '}
          {formatMinutes(result.monitoring.glucoseMinutes)}, ketones every{' '}
          {formatMinutes(result.monitoring.ketoneMinutes)}
        </p>
        <p>
          <strong>Fluids:</strong> {result.fluids.mlPerHourLow}–{result.fluids.mlPerHourHigh} mL/hour ·{' '}
          {result.fluids.sipMlLow}–{result.fluids.sipMlHigh} mL every {result.fluids.sipEveryMinutes}{' '}
          minutes. {result.fluids.label}.
        </p>
        {(result.profile.emergencyNumber || result.profile.diabetesTeamPhone) && (
          <p>
            {result.profile.emergencyNumber ? `Emergency: ${result.profile.emergencyNumber}` : ''}
            {result.profile.emergencyNumber && result.profile.diabetesTeamPhone ? ' · ' : ''}
            {result.profile.diabetesTeamPhone ? `Diabetes team: ${result.profile.diabetesTeamPhone}` : ''}
          </p>
        )}
        <h3>Do this now</h3>
        <ol>
          {primaryActions.slice(0, 3).map((action) => (
            <li key={action.id}>
              <strong>{action.title}</strong> — {action.detail}
            </li>
          ))}
        </ol>
        <h3>Red flags — get emergency care</h3>
        <ul>
          {redFlags.map((flag) => (
            <li key={flag}>{flag}</li>
          ))}
        </ul>
        <p className="care-plan-foot">
          Rule engine v{result.ruleVersion} · Sources checked {SOURCES_VERIFIED_AT}. Educational
          decision support, not a medical device. Independent clinical review is pending. Follow
          your diabetes team’s written sick-day plan and call emergency services for red flags.
        </p>
      </section>

      <p className="result-disclaimer">
        SokeriShield is educational decision support, not a medical device. It does not diagnose
        DKA and has not completed independent clinical review. Always follow your diabetes team’s
        written sick-day plan, and call emergency services if your child is struggling to breathe,
        cannot be woken, or has ketones of 3.0 mmol/L or more.
      </p>
    </div>
  );
}
