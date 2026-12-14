import { Icon } from '../components/Icon';
import { SiteFooter, SiteHeader } from '../components/Shell';
import { FAQS, PROTOCOL_NOTES, PROTOCOL_TABLE, SAFETY_LIMITS, SOURCES } from '../content/protocol';
import { RED_FLAGS, RULE_VERSION } from '../engine';

function HeroMockup() {
  return (
    <div className="hero-visual" aria-hidden="true">
      <div className="hero-glow" />
      <div className="mock-card">
        <div className="mock-head">
          <span className="mock-kicker">
            <span className="live-dot" /> Sick-day check · 09:12
          </span>
          <span className="mock-tag">At home</span>
        </div>
        <div className="mock-reading-grid">
          <div className="mock-reading">
            <span className="mock-label">Glucose</span>
            <span className="mock-value">
              15.8<em>mmol/L</em>
            </span>
            <span className="mock-note">
              <Icon name="trendUp" size={12} /> Rising
            </span>
          </div>
          <div className="mock-reading is-amber">
            <span className="mock-label">Blood ketones</span>
            <span className="mock-value">
              1.2<em>mmol/L</em>
            </span>
            <span className="mock-note">Raised · act now</span>
          </div>
        </div>
        <div className="mock-dose">
          <div>
            <span className="mock-label">Supplemental insulin</span>
            <span className="mock-dose-value">
              2 U<em>rapid-acting</em>
            </span>
            <span className="mock-note">10% of 20 U TDD · in addition to food bolus</span>
          </div>
          <span className="mock-now">Now</span>
        </div>
        <div className="mock-rows">
          <div className="mock-row">
            <Icon name="droplet" size={15} />
            <span>Fluids</span>
            <strong>100–150 mL/h</strong>
          </div>
          <div className="mock-row">
            <Icon name="clock" size={15} />
            <span>Recheck</span>
            <strong>2 h 00 min</strong>
          </div>
        </div>
        <div className="mock-foot">
          <Icon name="shieldCheck" size={14} /> Never stop basal insulin
        </div>
      </div>
      <div className="float-chip chip-a">
        <Icon name="check" size={14} /> ISPAD-aligned
      </div>
      <div className="float-chip chip-b">
        <Icon name="wifiOff" size={14} /> Works offline
      </div>
    </div>
  );
}

const PROBLEMS = [
  {
    n: '01',
    title: 'Insulin resistance climbs within hours',
    body: 'Fever, infection and dehydration push glucose up even when your child eats less. Yesterday’s doses stop being enough, and the gap widens overnight.',
  },
  {
    n: '02',
    title: 'Ketones rise before glucose looks dramatic',
    body: 'A “not that high” glucose reading does not rule out ketosis. Blood ketones are the signal that changes the plan — and they are easy to skip at 3 a.m.',
  },
  {
    n: '03',
    title: 'The hardest maths happens at the worst time',
    body: 'Percentages of TDD, units per kilogram, two-hour windows, fluid targets. Under stress, mental arithmetic is the least reliable part of the process.',
  },
];

const STEPS = [
  {
    n: '01',
    title: 'Enter three numbers',
    body: 'Current glucose, blood or urine ketones, and total daily insulin dose. Weight is optional and unlocks the alternative U/kg calculation.',
    icon: 'activity' as const,
  },
  {
    n: '02',
    title: 'Answer the safety questions',
    body: 'Vomiting, breathing, drowsiness, last insulin time and pump status can override the dose. Red flags always win over the arithmetic.',
    icon: 'shieldCheck' as const,
  },
  {
    n: '03',
    title: 'Get one clear plan',
    body: 'Supplemental units, a fluid target, the next check time and the exact thresholds for calling your team or emergency services.',
    icon: 'check' as const,
  },
];

const FEATURES = [
  {
    icon: 'shieldCheck' as const,
    title: 'Deterministic, not generative',
    body: 'Every output comes from a versioned rule table. The same readings always produce the same plan, with a visible rule trace.',
  },
  {
    icon: 'alert' as const,
    title: 'Safety overrides the maths',
    body: 'DKA symptoms, low glucose, recent doses and missed basal insulin interrupt the calculation before a number is shown.',
  },
  {
    icon: 'syringe' as const,
    title: 'Two guideline methods',
    body: 'Calculate supplemental insulin as a percentage of TDD or as units per kilogram, and see the alternative beside it.',
  },
  {
    icon: 'droplet' as const,
    title: 'Blood or urine ketones',
    body: 'Blood ketones are preferred. Urine dipsticks are mapped conservatively and flagged for their slower response.',
  },
  {
    icon: 'history' as const,
    title: 'Recheck timer and history',
    body: 'A live countdown for the next check, a glucose trend across the illness, and printable summaries for your team.',
  },
  {
    icon: 'wifiOff' as const,
    title: 'Offline and private',
    body: 'Install once and it works in airplane mode. No accounts, no analytics, no server. Export or delete every record.',
  },
];

const STATS = [
  { value: '1–2 h', label: 'Glucose and ketone checks during illness', source: 'ISPAD 2022' },
  { value: '0.6', label: 'mmol/L ketone threshold to act', source: 'Blood ketones' },
  { value: '5–20%', label: 'of TDD for supplemental insulin', source: 'By ketone band' },
  { value: '3.0', label: 'mmol/L — emergency, not home care', source: 'DKA risk' },
];

export function Landing() {
  return (
    <div className="landing">
      <SiteHeader variant="landing" />
      <main id="main">
        <section className="hero">
          <div className="container hero-grid">
            <div className="hero-copy">
                              <span className="eyebrow">
                  <span className="eyebrow-dot" /> Sick-day support · Type 1 diabetes
                </span>
              <h1>
                When illness hits,
                <br />
                <em>the maths shouldn’t.</em>
              </h1>
              <p className="lede">
                Enter glucose, ketones and total daily insulin dose. Get one clear plan —
                supplemental units, fluids, recheck timing and the exact point to escalate.
                Deterministic, offline, and built on ISPAD and NHS guidance.
              </p>
              <div className="hero-actions">
                <a href="#/assess" className="btn btn-primary btn-large">
                  Start a sick-day check <Icon name="arrowRight" size={18} />
                </a>
                <a href="#protocol" className="btn btn-secondary btn-large">
                  See the protocol
                </a>
              </div>
              <ul className="hero-trust">
                <li>
                  <Icon name="check" size={14} /> ISPAD & NHS aligned
                </li>
                <li>
                  <Icon name="check" size={14} /> No account
                </li>
                <li>
                  <Icon name="check" size={14} /> Data stays on device
                </li>
              </ul>
            </div>
            <HeroMockup />
          </div>
          <div className="container">
            <dl className="stat-strip">
              {STATS.map((stat) => (
                <div key={stat.label} className="stat">
                  <dt>{stat.value}</dt>
                  <dd>
                    {stat.label}
                    <span>{stat.source}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="section problem" id="why">
          <div className="container">
            <div className="section-head">
              <span className="eyebrow">The problem</span>
              <h2>A sick day is not a normal day.</h2>
              <p>
                Sick-day guidance exists because the body changes faster than a routine insulin plan
                can follow. The difficult part is rarely knowing that something is wrong — it is
                knowing what to do next, precisely, while exhausted.
              </p>
            </div>
            <div className="problem-grid">
              {PROBLEMS.map((problem) => (
                <article key={problem.n} className="problem-card">
                  <span className="card-index">{problem.n}</span>
                  <h3>{problem.title}</h3>
                  <p>{problem.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section how" id="how">
          <div className="container">
            <div className="section-head split">
              <div>
                <span className="eyebrow">How it works</span>
                <h2>From three readings to one plan.</h2>
              </div>
              <p>
                No chat, no guesswork, no waiting for a connection. The rule engine runs on your
                device and explains itself at every step.
              </p>
            </div>
            <div className="steps-grid">
              {STEPS.map((step) => (
                <article key={step.n} className="step-card">
                  <div className="step-top">
                    <span className="step-icon">
                      <Icon name={step.icon} size={22} />
                    </span>
                    <span className="step-number">{step.n}</span>
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </article>
              ))}
            </div>
            <p className="how-note">
              <Icon name="info" size={15} /> Same inputs, same output — every time. Rule engine{' '}
              v{RULE_VERSION}, mapped to ISPAD 2022 and the ACDC sick-day rules; clinical review
              pending.
            </p>
          </div>
        </section>

        <section className="section protocol-section" id="protocol">
          <div className="container">
            <div className="section-head split">
              <div>
                <span className="eyebrow">The protocol</span>
                <h2>The guidance, made visible.</h2>
              </div>
              <p>
                The core ketone table is shown here exactly as the app applies it. Symptoms, pump
                status, low glucose and recent doses are layered on top as safety overrides.
              </p>
            </div>
            <div className="table-shell">
              <table className="protocol-table">
                <caption className="sr-only">
                  Blood ketone bands, urine equivalents and recommended actions
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Ketone band</th>
                    <th scope="col">Blood (mmol/L)</th>
                    <th scope="col">Urine</th>
                    <th scope="col">What the plan does</th>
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
            <ul className="protocol-notes">
              {PROTOCOL_NOTES.map((note) => (
                <li key={note}>
                  <Icon name="check" size={15} /> {note}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="section features" id="features">
          <div className="container">
            <div className="section-head">
              <span className="eyebrow">Built like a clinical tool</span>
              <h2>Small surface. Serious guardrails.</h2>
              <p>
                SokeriShield is deliberately narrow: type 1 diabetes, sick days, ketones. Everything
                in it exists to make that one job safer.
              </p>
            </div>
            <div className="feature-grid">
              {FEATURES.map((feature) => (
                <article key={feature.title} className="feature-card">
                  <span className="feature-icon">
                    <Icon name={feature.icon} size={20} />
                  </span>
                  <h3>{feature.title}</h3>
                  <p>{feature.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="safety-section" id="safety">
          <div className="container">
            <div className="safety-head">
              <span className="eyebrow eyebrow-light">Safety model</span>
              <h2>Built to escalate, not to reassure.</h2>
              <p>
                A calculator that always agrees with you is dangerous. SokeriShield is designed to
                interrupt the plan when the situation is no longer a home situation.
              </p>
            </div>
            <div className="safety-grid">
              <div className="safety-card">
                <h3>
                  <Icon name="alert" size={18} /> Red flags that always escalate
                </h3>
                <ul className="flag-list">
                  {RED_FLAGS.map((flag) => (
                    <li key={flag}>{flag}</li>
                  ))}
                </ul>
              </div>
              <div className="safety-card">
                <h3>
                  <Icon name="shield" size={18} /> What it will never do
                </h3>
                <ul className="limit-list">
                  {SAFETY_LIMITS.map((limit) => (
                    <li key={limit}>
                      <Icon name="x" size={14} /> {limit}
                    </li>
                  ))}
                </ul>
                <a href="#/learn" className="btn btn-light btn-small">
                  Read the full safety model <Icon name="arrowRight" size={16} />
                </a>
              </div>
            </div>
            <p className="safety-foot">
              Educational decision support only. Not a regulated medical device — no CE mark under Regulation (EU) 2017/745, no UKCA mark, no FDA clearance — and the
              supplemental units it calculates are dosing-related output, which most markets regulate as a
              medical device. Your diabetes team’s written sick-day plan always takes precedence.
            </p>
          </div>
        </section>

        <section className="section offline-section" id="privacy">
          <div className="container offline-grid">
            <div className="offline-copy">
              <span className="eyebrow">Offline by design</span>
              <h2>Works in the places illness happens.</h2>
              <p>
                Hospital car parks. Holiday cottages. The 4 a.m. bedroom with no signal. Once the
                app has loaded, it never needs the network again.
              </p>
              <ul className="offline-list">
                <li>
                  <Icon name="check" size={15} />
                  <div>
                    <strong>Installable PWA</strong>
                    <span>Add to your home screen and launch like any other app.</span>
                  </div>
                </li>
                <li>
                  <Icon name="check" size={15} />
                  <div>
                    <strong>Local rule engine</strong>
                    <span>Every calculation runs on your device, not on a server.</span>
                  </div>
                </li>
                <li>
                  <Icon name="check" size={15} />
                  <div>
                    <strong>Private by default</strong>
                    <span>No account, no analytics. Readings stay in this browser.</span>
                  </div>
                </li>
                <li>
                  <Icon name="check" size={15} />
                  <div>
                    <strong>Portable records</strong>
                    <span>Export a JSON copy or delete everything from Settings.</span>
                  </div>
                </li>
              </ul>
            </div>
            <div className="offline-visual" aria-hidden="true">
              <div className="device-card">
                <div className="device-status">
                  <span className="device-signal">
                    <span />
                    <span />
                    <span />
                    <span />
                  </span>
                  <span className="device-offline">
                    <Icon name="wifiOff" size={13} /> No connection
                  </span>
                </div>
                <div className="device-title">Sick-day check</div>
                <div className="device-row">
                  <span>Glucose</span>
                  <strong>16.4 <em>mmol/L</em></strong>
                </div>
                <div className="device-row">
                  <span>Blood ketones</span>
                  <strong className="is-amber">1.1 <em>mmol/L</em></strong>
                </div>
                <div className="device-plan">
                  <span>Plan ready</span>
                  <strong>2 U · fluids · 2 h</strong>
                </div>
                <div className="device-stamp">
                  <Icon name="shieldCheck" size={14} /> Calculated on device
                </div>
              </div>
              <div className="device-badge">0 network calls</div>
            </div>
          </div>
        </section>

        <section className="section evidence" id="evidence">
          <div className="container">
            <div className="section-head">
              <span className="eyebrow">Evidence</span>
              <h2>Grounded in published guidance.</h2>
              <p>
                The rule engine is a careful implementation of existing paediatric sick-day
                guidance — not a new clinical claim.
              </p>
            </div>
            <div className="source-grid">
              {SOURCES.slice(0, 3).map((source, index) => (
                <a
                  key={source.label}
                  href={source.href}
                  className="source-card"
                  target="_blank"
                  rel="noreferrer"
                >
                  <span className="source-index">0{index + 1}</span>
                  <h3>{source.label}</h3>
                  <p>{source.detail}</p>
                  <span className="source-link">
                    Read the source <Icon name="arrowRight" size={15} />
                  </span>
                </a>
              ))}
            </div>
            <div className="evidence-note">
              <Icon name="info" size={16} />
              <p>
                <strong>Rule engine v{RULE_VERSION}</strong> · Prepared December 2026 against ISPAD 2022,
                the ACDC sick-day rules and NICE NG18. Independent clinical review is pending.
                This app is educational decision support, not a regulated medical device.
              </p>
            </div>
          </div>
        </section>

        <section className="section faq-section" id="faq">
          <div className="container faq-grid">
            <div className="faq-intro">
              <span className="eyebrow">Questions</span>
              <h2>Before you rely on it.</h2>
              <p>
                The honest answers about scope, safety and data. If something is not covered here,
                it should not be assumed.
              </p>
              <a href="#/learn" className="text-link">
                Read the full guide <Icon name="arrowRight" size={15} />
              </a>
            </div>
            <div className="faq-list">
              {FAQS.slice(0, 8).map((faq) => (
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
          </div>
        </section>

        <section className="cta-section">
          <div className="container">
            <div className="cta-panel">
              <div>
                <span className="eyebrow eyebrow-light">The next sick day</span>
                <h2>Don’t improvise it.</h2>
                <p>
                  Set up your profile once. Then, when illness arrives, the plan is already on your
                  device — with the maths done and the escalation points visible.
                </p>
              </div>
              <div className="cta-actions">
                <a href="#/assess" className="btn btn-light btn-large">
                  Open SokeriShield <Icon name="arrowRight" size={18} />
                </a>
                <span>Free · offline · no account</span>
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter variant="landing" />
    </div>
  );
}
