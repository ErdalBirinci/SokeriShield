import { useMemo, useState } from 'react';
import { RED_FLAGS, RULE_VERSION } from '../engine';
import { Icon } from '../components/Icon';
import { PROTOCOL_TABLE, SOURCES_VERIFIED_AT } from '../content/protocol';
import { buildHandoverSheet } from '../lib/handover';
import { formatLogDate, loadLogs, loadProfile } from '../lib/storage';
import { copyText } from '../lib/summary';

export function Handover() {
  const [copied, setCopied] = useState(false);
  const sheet = useMemo(() => buildHandoverSheet(loadProfile(), loadLogs()), []);
  const { profile, plan } = sheet;

  const download = () => {
    const blob = new Blob([sheet.text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `sokerishield-handover-${sheet.generatedAt.slice(0, 10)}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const copy = async () => {
    const ok = await copyText(sheet.text);
    setCopied(ok);
    window.setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="app-page handover-page">
      <div className="page-head no-print">
        <span className="eyebrow">Handover</span>
        <h1>School and carer sheet.</h1>
        <p>
          A one-page summary of the insulin plan, contacts, ketone bands and hard rules. Blank lines
          are left for the child and carer details, so no identifying information is stored. The last
          recorded plan is included.
        </p>
      </div>

      <div className="handover-toolbar no-print">
        <button type="button" className="btn btn-primary btn-small" onClick={() => window.print()}>
          <Icon name="printer" size={16} /> Print sheet
        </button>
        <button type="button" className="btn btn-secondary btn-small" onClick={download}>
          <Icon name="download" size={16} /> Download text
        </button>
        <button type="button" className="btn btn-secondary btn-small" onClick={() => void copy()}>
          <Icon name={copied ? 'check' : 'copy'} size={16} /> {copied ? 'Copied' : 'Copy'}
        </button>
        <a href="#/log" className="btn btn-secondary btn-small">
          <Icon name="arrowLeft" size={16} /> Back to history
        </a>
      </div>

      <article className="panel handover-sheet">
        <header className="handover-head">
          <span className="eyebrow">SokeriShield</span>
          <h2>Sick-day handover sheet</h2>
          <p>Generated {formatLogDate(sheet.generatedAt)}</p>
        </header>

        <dl className="handover-fill">
          <div>
            <dt>For (school, childminder or carer)</dt>
            <dd />
          </div>
          <div>
            <dt>Child</dt>
            <dd />
          </div>
          <div>
            <dt>Class / year</dt>
            <dd />
          </div>
        </dl>

        <h3>Insulin plan</h3>
        <dl className="handover-facts">
          <div>
            <dt>Regimen</dt>
            <dd>{profile.regimen === 'pump' ? 'Insulin pump' : 'Multiple daily injections'}</dd>
          </div>
          <div>
            <dt>Total daily dose</dt>
            <dd>{profile.tddUnits !== null ? `${profile.tddUnits} U/day` : 'Not recorded'}</dd>
          </div>
          <div>
            <dt>Body weight</dt>
            <dd>{profile.weightKg !== null ? `${profile.weightKg} kg` : 'Not recorded'}</dd>
          </div>
          <div>
            <dt>Dose method</dt>
            <dd>{profile.doseBasis === 'tdd' ? 'Percentage of TDD' : 'Units per kg'}</dd>
          </div>
          <div>
            <dt>Insulin sensitivity factor</dt>
            <dd>
              {profile.isfMmolPerUnit !== null
                ? `${profile.isfMmolPerUnit} mmol/L per unit`
                : 'Not recorded'}
            </dd>
          </div>
        </dl>

        <h3>Contacts</h3>
        {sheet.hasContacts ? (
          <ul className="handover-list">
            {sheet.contacts.map((contact) => (
              <li key={contact.label}>
                <strong>{contact.label}:</strong> {contact.value}
              </li>
            ))}
          </ul>
        ) : (
          <p className="handover-muted">
            No contacts saved. Add the emergency number and diabetes team phone in Settings before
            handing this sheet over.
          </p>
        )}

        <h3>Ketone bands (blood ketones)</h3>
        <table className="handover-table">
          <thead>
            <tr>
              <th scope="col">Blood ketones</th>
              <th scope="col">Band</th>
              <th scope="col">What to do</th>
            </tr>
          </thead>
          <tbody>
            {PROTOCOL_TABLE.map((row) => (
              <tr key={row.band}>
                <td className="mono">{row.range}</td>
                <th scope="row">{row.band}</th>
                <td>{row.action}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h3>Hard rules</h3>
        <ul className="handover-list">
          <li>Never stop basal or background insulin during illness, even if the child is not eating.</li>
          <li>Do not repeat rapid-acting insulin within 2 hours of the previous dose.</li>
          <li>A supplemental dose is extra to the usual mealtime bolus, never instead of it.</li>
          <li>On a pump with raised ketones, change the infusion set and give correction by pen.</li>
          <li>If ketones are not falling after two supplemental doses, contact the diabetes team.</li>
          <li>Recheck glucose and ketones at the times in the current plan, or sooner if worse.</li>
        </ul>

        <h3>Red flags — call emergency services</h3>
        <ul className="handover-list is-danger">
          {RED_FLAGS.map((flag) => (
            <li key={flag}>{flag}</li>
          ))}
        </ul>

        <h3>Last recorded plan</h3>
        {plan ? (
          <dl className="handover-facts">
            <div>
              <dt>Recorded</dt>
              <dd>{formatLogDate(plan.createdAt)}</dd>
            </div>
            <div>
              <dt>Triage</dt>
              <dd>{plan.triageLabel}</dd>
            </div>
            <div>
              <dt>Glucose</dt>
              <dd>{plan.glucoseDisplay}</dd>
            </div>
            <div>
              <dt>Ketones</dt>
              <dd>
                {plan.ketoneDisplay} — {plan.ketoneLabel}
              </dd>
            </div>
            <div>
              <dt>Dose</dt>
              <dd>{plan.doseLine}</dd>
            </div>
            <div>
              <dt>Next check</dt>
              <dd>{plan.nextCheck}</dd>
            </div>
            <div>
              <dt>Recheck</dt>
              <dd>{plan.recheck}</dd>
            </div>
          </dl>
        ) : (
          <p className="handover-muted">No plan recorded on this device yet.</p>
        )}

        <div className="handover-sign">
          <span>Signature: ______________________________</span>
          <span>Date / time: ______________________________</span>
        </div>

        <p className="handover-foot">
          Rule engine v{RULE_VERSION} · Sources checked {SOURCES_VERIFIED_AT}. Educational decision
          support only, not a medical device. It has not completed independent clinical review. The
          child’s written sick-day plan and diabetes team take precedence. In an emergency, call the
          local emergency number.
        </p>
      </article>
    </div>
  );
}
