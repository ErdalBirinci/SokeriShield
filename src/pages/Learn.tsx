import { useRef } from 'react';
import { Icon } from '../components/Icon';
import {
  FAQS,
  PROTOCOL_NOTES,
  PROTOCOL_TABLE,
  SOURCES,
  SOURCES_VERIFIED_AT,
} from '../content/protocol';
import { RED_FLAGS, RULE_VERSION } from '../engine';

const SECTIONS = [
  { id: 'basics', label: 'Sick-day basics' },
  { id: 'ketones', label: 'Ketone bands' },
  { id: 'dosing', label: 'Supplemental insulin' },
  { id: 'fluids', label: 'Fluids and food' },
  { id: 'lows', label: 'Low glucose' },
  { id: 'pumps', label: 'Pump users' },
  { id: 'red-flags', label: 'Red flags' },
  { id: 'questions', label: 'Questions' },
  { id: 'sources', label: 'Sources' },
];

export function Learn() {
  const scroller = useRef<HTMLDivElement>(null);

  const jump = (id: string) => {
    const target = document.getElementById(id);
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="app-page learn-page">
      <div className="page-head">
        <span className="eyebrow">Knowledge base</span>
        <h1>The sick-day guide.</h1>
        <p>
          The reasoning behind the calculator: what the guidance says, how the bands work, and where
          the hard stops are.
        </p>
      </div>

      <div className="learn-layout">
        <aside className="learn-nav">
          <span className="learn-nav-title">On this page</span>
          <nav ref={scroller} aria-label="Guide sections">
            {SECTIONS.map((section, index) => (
              <button key={section.id} type="button" onClick={() => jump(section.id)}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                {section.label}
              </button>
            ))}
          </nav>
          <div className="learn-nav-note">
            <Icon name="info" size={16} />
            <p>
              This guide is educational. Your diabetes team’s personal sick-day plan always takes
              precedence.
            </p>
          </div>
        </aside>

        <div className="learn-body">
          <section id="basics" className="learn-section">
            <span className="learn-kicker">01 · Baseline</span>
            <h2>What changes on a sick day</h2>
            <p>
              Illness raises counter-regulatory hormones, which increase insulin resistance. Glucose
              can rise even when your child is eating less, and ketones can appear before glucose
              looks dramatically high. At the same time, vomiting and poor intake increase the risk
              of low glucose and dehydration.
            </p>
            <div className="learn-callout">
              <Icon name="shieldCheck" size={18} />
              <div>
                <strong>The non-negotiables</strong>
                <ul>
                  <li>Never stop basal or background insulin, even if your child is not eating.</li>
                  <li>Check glucose and ketones at least every 1–2 hours during illness.</li>
                  <li>Aim for glucose 3.9–10 mmol/L (70–180 mg/dL) and blood ketones below 0.6 mmol/L.</li>
                  <li>Keep fluids going in small, frequent sips.</li>
                  <li>Escalate early — do not wait for a perfect set of readings.</li>
                </ul>
              </div>
            </div>
            <p>
              Blood ketone monitoring is preferred because it responds faster than urine testing.
              Urine ketones remain positive for hours after blood ketones fall, which can make the
              picture look worse than it is — or delay the recognition that ketones are clearing.
            </p>
          </section>

          <section id="ketones" className="learn-section">
            <span className="learn-kicker">02 · Interpretation</span>
            <h2>The ketone bands</h2>
            <p>
              The engine uses blood ketone thresholds as its primary axis and maps urine results to
              conservative equivalents. Symptoms, pump status and recent insulin are then applied as
              overrides.
            </p>
            <div className="table-shell">
              <table className="protocol-table">
                <thead>
                  <tr>
                    <th scope="col">Band</th>
                    <th scope="col">Blood</th>
                    <th scope="col">Urine</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {PROTOCOL_TABLE.map((row) => (
                    <tr key={row.band} className={`band-${row.tone}`}>
                      <th scope="row">
                        <span className={`band-dot band-${row.tone}`} />
                        {row.band}
                      </th>
                      <td className="mono">{row.range}</td>
                      <td>{row.urine}</td>
                      <td>{row.action}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="learn-list">
              {PROTOCOL_NOTES.map((note) => (
                <li key={note}>
                  <Icon name="check" size={15} /> {note}
                </li>
              ))}
            </ul>
          </section>

          <section id="dosing" className="learn-section">
            <span className="learn-kicker">03 · Calculation</span>
            <h2>How supplemental insulin is sized</h2>
            <p>
              Supplemental insulin is extra rapid-acting insulin given in addition to the usual food
              bolus. The engine supports the two methods used in paediatric sick-day guidance.
            </p>
            <div className="formula-grid">
              <div className="formula-card">
                <span className="formula-label">Percentage of TDD</span>
                <div className="formula">dose = TDD × band%</div>
                <p>
                  5–10% for 0.6–0.9 mmol/L, 10% for 1.0–1.4, 20% for 1.5–2.9. TDD means all basal
                  and bolus insulin in a usual 24 hours, excluding extra correction doses.
                </p>
              </div>
              <div className="formula-card">
                <span className="formula-label">Weight-based</span>
                <div className="formula">dose = weight × U/kg</div>
                <p>
                  0.05–0.1 U/kg for 0.6–0.9 mmol/L, 0.1 U/kg for 1.0–1.4, 0.2 U/kg for 1.5–2.9.
                </p>
              </div>
            </div>
            <div className="learn-callout is-amber">
              <Icon name="clock" size={18} />
              <div>
                <strong>The two-hour rule</strong>
                <p>
                  Do not repeat rapid-acting insulin within 2 hours of the previous dose. The app
                  blocks the dose and shows the earliest repeat time. Stacking insulin is a common
                  route to severe hypoglycaemia.
                </p>
              </div>
            </div>
            <h3>Rounding</h3>
            <p>
              Pen doses round to the nearest 0.5 U; pump doses round to the nearest 0.05 U. The
              engine shows both the TDD-based and weight-based results when it has enough data, so
              you can compare them with your team’s plan.
            </p>
            <h3>Starvation ketones</h3>
            <p>
              If glucose is under 10 mmol/L, ketones are mildly raised and there is no vomiting,
              ketones may reflect insufficient carbohydrate rather than illness. Give carbohydrate
              and the usual insulin, then recheck in 2 hours. Do not assume — recheck.
            </p>
          </section>

          <section id="fluids" className="learn-section">
            <span className="learn-kicker">04 · Hydration</span>
            <h2>Fluids, food and the fluid target</h2>
            <p>
              Small, frequent sips are better tolerated than large drinks. The app estimates an
              hourly target from Holliday–Segar maintenance, with a practical paediatric range and a
              cap for older children.
            </p>
            <div className="learn-split">
              <div>
                <h3>Choose the fluid by glucose</h3>
                <ul className="learn-list">
                  <li>
                    <Icon name="droplet" size={15} />
                    <strong>Above 10 mmol/L:</strong> water or sugar-free fluids.
                  </li>
                  <li>
                    <Icon name="droplet" size={15} />
                    <strong>3.9–10 mmol/L:</strong> sugar-free fluids, plus carbohydrate if not eating.
                  </li>
                  <li>
                    <Icon name="droplet" size={15} />
                    <strong>Below 4.5 mmol/L:</strong> sugar-containing fluids and fast carbohydrate.
                  </li>
                </ul>
              </div>
              <div>
                <h3>When fluids are not staying down</h3>
                <p>
                  Repeated vomiting with raised ketones is an escalation trigger. If your child cannot
                  keep fluids down and ketones are 1.5 mmol/L or higher, the app sends you to emergency
                  care — oral hydration is no longer a reliable plan.
                </p>
              </div>
            </div>
            <div className="learn-callout">
              <Icon name="info" size={18} />
              <div>
                <strong>Fever and appetite</strong>
                <p>
                  Offer carbohydrate-containing fluids if solid food is refused, and keep the usual
                  insulin for carbohydrate where possible. Treat fever as advised by your clinician;
                  some medicines and illness states affect glucose and ketones.
                </p>
              </div>
            </div>
          </section>

          <section id="lows" className="learn-section">
            <span className="learn-kicker">05 · Hypoglycaemia</span>
            <h2>When glucose goes low during illness</h2>
            <p>
              Low glucose takes priority over ketone correction. The engine withholds correction
              insulin below 3.9 mmol/L and switches the plan to treatment and a 15-minute recheck.
            </p>
            <ol className="learn-steps">
              <li>
                <span>1</span>
                <div>
                  <strong>Give 15–20 g of fast carbohydrate</strong>
                  <p>Juice, glucose tablets or gel. Avoid chocolate and fatty foods for the first treatment.</p>
                </div>
              </li>
              <li>
                <span>2</span>
                <div>
                  <strong>Recheck in 15 minutes</strong>
                  <p>Repeat if glucose is still below 3.9 mmol/L, then give a longer-acting carbohydrate snack.</p>
                </div>
              </li>
              <li>
                <span>3</span>
                <div>
                  <strong>Contact your team</strong>
                  <p>Illness plus hypoglycaemia needs review, especially if ketones are also raised.</p>
                </div>
              </li>
            </ol>
          </section>

          <section id="pumps" className="learn-section">
            <span className="learn-kicker">06 · Pumps</span>
            <h2>Pump users need a lower threshold</h2>
            <p>
              A pump delivers only rapid-acting insulin. A blocked cannula, leak, air bubble or empty
              reservoir can stop insulin within hours and cause ketones quickly.
            </p>
            <ul className="learn-list">
              <li>
                <Icon name="check" size={15} />
                Check the site, tubing, reservoir, battery and connections at every ketone check.
              </li>
              <li>
                <Icon name="check" size={15} />
                With raised ketones, assume site failure: change the set and give correction insulin by
                pen.
              </li>
              <li>
                <Icon name="check" size={15} />
                Do not rely on a pump correction if ketones are 1.5 mmol/L or higher.
              </li>
              <li>
                <Icon name="check" size={15} />
                Continue the basal rate even when your child is not eating — never stop the pump
                without clinical advice.
              </li>
            </ul>
          </section>

          <section id="red-flags" className="learn-section">
            <span className="learn-kicker">07 · Escalation</span>
            <h2>Red flags that end home management</h2>
            <p>
              These findings override the ketone table. If any are present, seek emergency assessment
              rather than calculating another home dose.
            </p>
            <div className="redflag-panel">
              <ul>
                {RED_FLAGS.map((flag) => (
                  <li key={flag}>
                    <Icon name="alert" size={15} /> {flag}
                  </li>
                ))}
              </ul>
              <p>
                In an emergency, call your local emergency number. Tell them the child has type 1
                diabetes and that you suspect DKA. Do not drive yourself if you are alone and the
                child is drowsy.
              </p>
            </div>
          </section>

          <section id="questions" className="learn-section">
            <span className="learn-kicker">08 · Questions</span>
            <h2>Detailed answers</h2>
            <div className="faq-list learn-faq">
              {FAQS.map((faq) => (
                <details key={faq.q} className="faq-item">
                  <summary>
                    <span>{faq.q}</span>
                    <span className="faq-icon" aria-hidden="true">
                      <Icon name="plus" size={16} />
                    </span>
                  </summary>
                  <p>{faq.a}</p>
                </details>
              ))}
            </div>
          </section>

          <section id="sources" className="learn-section">
            <span className="learn-kicker">09 · Sources</span>
            <h2>What this is built on</h2>
            <div className="source-list">
              {SOURCES.map((source) => (
                <a key={source.label} href={source.href} target="_blank" rel="noreferrer">
                  <div>
                    <strong>{source.label}</strong>
                    <p>{source.detail}</p>
                  </div>
                  <Icon name="arrowRight" size={18} />
                </a>
              ))}
            </div>
            <p className="learn-version">
              Rule engine v{RULE_VERSION} · Sources checked {SOURCES_VERIFIED_AT} · Independent
              clinical review pending · Educational decision support, not a regulated medical device.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
