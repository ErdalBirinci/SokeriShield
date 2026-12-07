# SokeriShield

> **Status: not clinically reviewed. Not a medical device.**
>
> SokeriShield is educational decision support for sick-day care in paediatric type 1
> diabetes. It has not been reviewed or signed off by a clinician, has not been tested with
> caregivers, and has not been tested on real phones or tablets. Do not use it to make a real
> insulin decision until those release gates are complete. Always follow the child's written
> sick-day plan and the diabetes team's advice.

[![CI](https://github.com/ErdalBirinci/SokeriShield/actions/workflows/ci.yml/badge.svg)](https://github.com/ErdalBirinci/SokeriShield/actions/workflows/ci.yml)
[![Deploy to GitHub Pages](https://github.com/ErdalBirinci/SokeriShield/actions/workflows/pages.yml/badge.svg)](https://github.com/ErdalBirinci/SokeriShield/actions/workflows/pages.yml)
[![License: not yet chosen](https://img.shields.io/badge/license-not%20chosen-lightgrey.svg)](#license)

**Live app:** <https://erdalbirinci.github.io/SokeriShield/>

![SokeriShield landing page](docs/screenshots/01-landing.png)

SokeriShield is an offline-first, English-only web app that turns glucose, blood or urine
ketones, insulin regimen and body weight / total daily dose (TDD) into a deterministic
sick-day plan. It shows a supplemental insulin range, fluid targets, recheck timing, safety
overrides and escalation advice. The rule engine runs locally in the browser; there is no
account, backend, analytics or cloud sync.

## Contents

- [What it does](#what-it-does)
- [Who it is for](#who-it-is-for)
- [Screenshots](#screenshots)
- [Safety scope and non-goals](#safety-scope-and-non-goals)
- [Quick start](#quick-start)
- [Stack](#stack)
- [Architecture](#architecture)
- [Rule-engine invariants](#rule-engine-invariants)
- [Data and storage](#data-and-storage)
- [Offline and install](#offline-and-install)
- [Testing](#testing)
- [Continuous integration and deployment](#continuous-integration-and-deployment)
- [Documentation](#documentation)
- [Current limitations](#current-limitations)
- [Before any real-world release](#before-any-real-world-release)
- [License](#license)
- [Disclaimer](#disclaimer)

## What it does

A check is three short steps. The engine never guesses: every number it shows is traceable to
the protocol table in [`docs/clinical-review.md`](docs/clinical-review.md).

1. **Your plan** — age group, weight, TDD, regimen (injections or pump), dose basis
   (`%` of TDD or units per kg) and an optional insulin sensitivity factor.
2. **Readings** — current glucose, glucose trend, blood or urine ketones, and the previous
   blood ketone so the plan can say whether ketones are falling.
3. **Symptoms** — DKA warning signs, illness, whether basal insulin was given, time of the last
   rapid-acting dose and how many supplemental doses were already given.

Before anything is calculated the app shows a read-back of every value that will size the
dose. The result is one disposition — **give**, **wait** or **none** — and the card, the copy
summary, the print view and the history entry all report the same thing.

![Result card showing a home plan with 2.50 U of supplemental insulin](docs/screenshots/04-result.png)

The plan includes:

- the supplemental dose in two decimals (`2.50 U`), with the TDD method and the weight method
  shown side by side when both inputs exist;
- fluid volume per hour and the glucose-appropriate fluid type;
- the next check time, the recheck interval and the escalation thresholds;
- basal-insulin reminders, pump site-failure advice and red flags;
- a local “given / not given” dose record, a reduced “3 a.m.” view, a copyable text summary,
  a print view and a school/carer handover sheet.

## Who it is for

- Caregivers of children and young people with type 1 diabetes who already have a written
  sick-day plan.
- A structured second check during illness: ketone band, dose range, fluids and when to
  recheck or escalate.
- A local record of checks that can be exported or printed for a diabetes team conversation.

## Screenshots

All screenshots come from a local development build with sample values typed in for the
purpose (a 32 kg child, 24 U/day, 3 mmol/L per unit). No real patient data is shown, and the
history in the screenshots is sample data, not clinical evidence.

| Step 2 — readings | Step 3 — symptoms |
| --- | --- |
| ![Assessment step two with glucose and blood ketone inputs](docs/screenshots/02-assessment.png) | ![Assessment step three with DKA warning signs and illness questions](docs/screenshots/03-symptoms.png) |

| History and trend | Sick-day guide |
| --- | --- |
| ![Check history with summary statistics and a glucose trend chart](docs/screenshots/05-history.png) | ![The in-app sick-day guide with ketone bands and the non-negotiables](docs/screenshots/06-learn.png) |

| Settings, install and reminders | Phone layout |
| --- | --- |
| ![Settings with dosing inputs, install card and recheck alarm](docs/screenshots/07-settings.png) | <img src="docs/screenshots/08-mobile.png" alt="The result card on a narrow phone viewport" width="320"> |

The mobile screenshot is a 390 × 844 CSS-pixel viewport: the layout is one-handed, the dose and
the next check time stay above the fold, and the emergency copy is never hidden.

## Safety scope and non-goals

**In scope**

- Blood ketone bands and a conservative urine-ketone mapping.
- Supplemental rapid-acting insulin as a percentage of TDD or units per kg.
- An estimated usual correction from an insulin sensitivity factor (ISF) when ketones are
  normal and glucose is high.
- A 2-hour minimum between rapid-acting doses, including usual correction doses.
- Ketone-trend escalation: raised ketones that have not fallen after two supplemental doses
  become urgent and withhold further home dosing.
- Emergency and urgent escalation for DKA warning signs.
- Fluid volumes and glucose-appropriate fluid type.
- Recheck timing, basal-insulin reminders and pump site-failure advice.
- Local history, trend chart, JSON export/import and print/copy summaries.
- A local dose record (“given / not given”), a school/carer handover sheet, a best-effort
  recheck alarm and a reduced “3 a.m.” result view.
- A fixed golden-case table, seeded property-based invariants, strict import validation and
  on-device diagnostics with an engine self-test.

**Non-goals**

- Diagnosing DKA or any other condition.
- Replacing a diabetes team, emergency services or a written sick-day plan.
- Carbohydrate counting, mealtime bolus calculation or insulin titration beyond the protocol.
- Prescribing for adults outside the paediatric guidance, or for type 2 diabetes.
- Cloud accounts, sync, telemetry, push notifications or remote monitoring.
- Multiple languages. The product and all content are English-only by design.
- A regulated medical device or a substitute for clinical review.

## Quick start

Requirements: Node 20+ and npm. The repository ships a lockfile; use `npm ci`.

```bash
npm ci            # install from the lockfile
npm run dev       # local dev server on 127.0.0.1:5173
npm run check     # TypeScript, no emit
npm run check:sources        # validate clinical source metadata offline
npm run check:sources:online # also resolve DOIs and URLs (needs network)
npm test          # Vitest: rules, golden cases, properties, storage, history
npm run build     # typecheck + production build into dist/
npm run preview   # serve the production build on 127.0.0.1:4173
```

If a port is already occupied, Vite prints the actual port. Do not stop unrelated processes;
use the URL Vite reports. The production offline procedure is in
[`docs/offline-verification.md`](docs/offline-verification.md).

The app is a static bundle: after `npm run build`, any static file server can host `dist/`.
It has no server-side routes, so deep links are hash routes (`#/assess`, `#/log`).

## Stack

- Vite 6, React 19, TypeScript 5.8
- Plain CSS, self-hosted Fontsource Inter and Fraunces
- `vite-plugin-pwa` / Workbox service worker and web app manifest
- Vitest for the deterministic rule engine, golden cases and property-based invariants
- Hash routing, no server-side rendering, no backend

## Architecture

```text
src/
  engine/
    types.ts        domain types, ketone thresholds, urine equivalents, defaults
    rules.ts        deterministic triage, dose, actions, warnings and rationale
    fluids.ts       maintenance-fluid and fluid-type rules
    units.ts        glucose/dose/time formatting and rounding
    goldenCases.ts  fixed review scenarios used by tests and the self-test
    rules.test.ts   rule-engine regression and boundary tests
    goldenCases.test.ts  the traceability matrix as executable cases
    properties.test.ts   seeded property-based safety invariants
  pages/
    Landing.tsx     marketing / explanation page
    Assess.tsx      three-step assessment wizard
    Log.tsx         local history and trend
    Learn.tsx       sick-day guide
    Settings.tsx    profile, data, diagnostics, install and about
    Handover.tsx    printable school / carer handover sheet
  components/       result view, form controls, shell, status, chart, icons
  lib/
    storage.ts      localStorage schema, export/import, dose records, watermark
    importValidation.ts  schema and range checks for JSON backups
    summary.ts      copyable text summary
    clinicianSummary.ts  episode summary with dose records
    episodeHistory.ts    previous blood ketones and dose count for the form
    handover.ts     handover-sheet content and text export
    diagnostics.ts  local storage checks and engine self-test
    preferences.ts  recheck alarm and focus-mode preferences
    profile.ts      shared profile parsing / ISF conversion
    insulinTime.ts  clock-time helper for the last rapid-acting dose
    router.tsx      hash router
  content/          protocol, profile options and sources.json metadata
  styles/           global and app CSS
```

The engine is pure: `assess(input, profile, now)` returns an `AssessmentResult` and does not
read storage, the network, the clock (except the injected `now`) or React state. The UI is a
renderer of that result. That is what makes the golden cases, the property tests and the
in-app self-test meaningful: the same inputs always produce the same plan.

## Rule-engine invariants

These are safety contracts, not preferences:

1. **Blood-ketone bands:** `<0.6` normal, `0.6–0.9` mild, `1.0–1.4` moderate, `1.5–2.9`
   high, `>=3.0` critical/emergency.
2. **Supplemental dose:** mild `5–10%` TDD or `0.05–0.1 U/kg`; moderate `10%` or `0.1 U/kg`;
   high `20%` or `0.2 U/kg`. Critical ketones and emergency triage never produce a home dose.
3. **2-hour rule:** a rapid-acting dose less than 120 minutes ago blocks another dose,
   including an estimated usual correction. The plan shows the earliest repeat time and a
   hold action, never a "give now" action.
4. **Hypoglycaemia first:** glucose below 3.9 mmol/L treats the low first and withholds
   correction insulin.
5. **Basal insulin continues:** illness never justifies stopping basal/background insulin
   without clinical advice.
6. **Pump site failure:** raised ketones on a pump escalate and tell the user to give
   correction by pen and change the infusion set.
7. **Dose display:** every displayed dose uses two decimals so 0.05 U pump steps survive
   (`1.25 U`, not `1.3 U`). MDI rounds to 0.5 U; pump rounds to 0.05 U.
8. **High-dose guardrail:** a dose above 0.2 U/kg or at least 20 U is flagged for explicit
   confirmation. It is a warning/confirmation, not a clinically validated hard ceiling.
9. **Determinism:** the same inputs and `now` produce the same result. Rule changes require
   tests and a traceability update in [`docs/clinical-review.md`](docs/clinical-review.md).
10. **Versioned rules:** `RULE_VERSION` is stored with every result and log.
11. **Ketones not falling:** raised ketones after two supplemental doses escalate to urgent and
    withhold a further home dose until clinical advice. A 0.1 mmol/L change is the smallest
    movement counted as falling or rising. The trend compares blood ketones only: a urine
    dipstick never feeds the comparison, and the previous-ketone pre-fill uses the immediately
    preceding check, never an older fallback.
12. **Dose records never change the plan:** “given / not given” is a local record only. It
    never alters triage, dose or monitoring.

The suite covers bands, boundaries, dose arithmetic, rounding, 2-hour holds and clock-time
conversion, emergency/hypo overrides, pump and basal advice, fluids, validation and episode
grouping. It also runs a fixed golden-case table for every traceability row and seeded
property-based checks over hundreds of generated inputs.

## Data and storage

Everything stays in the browser's `localStorage` under the `sokerishield.` prefix:

| Key | Contents |
| --- | --- |
| `sokerishield.profile.v1` | Age band, weight, TDD, ISF, regimen, dose basis, units, target range, optional emergency/team phone numbers |
| `sokerishield.logs.v1` | Up to 200 checks, newest first |
| `sokerishield.last-result.v1` | Last generated plan |
| `sokerishield.active-check.v1` | Recheck banner state |
| `sokerishield.draft.v1` | In-progress glucose/ketone values and step |
| `sokerishield.last-dose.v1` | Last dose the caregiver confirmed as given |
| `sokerishield.meta.v1` | Schema marker, highest log count, last write and the deliberate delete/restore marker used by the data-loss check |
| `sokerishield.preferences.v1` | Local recheck-alarm and focus-mode preferences |

No data is uploaded. Settings can export a JSON bundle, import one, or delete all local data.
The app can request persistent storage from the browser; the browser may still evict data. A
new service-worker version is offered as a non-blocking Reload banner, so it cannot swap the
rules underneath an in-progress check.

The history is capped at 200 entries, so export regularly if the record matters. Clearing
site data or uninstalling the browser removes it. Diagnostics in Settings distinguish a
deliberate delete or a smaller-backup import from a suspected unexpected loss, and report the
intentional change time and reason.

## Offline and install

The first successful visit installs a Workbox service worker and precaches the app shell,
JavaScript, CSS, fonts, manifest and icons. After that, the app and rule engine work with the
server unreachable. The app supports installation from the browser's "Add to Home Screen"
flow; the exact UI varies by browser and platform.

Local verification steps and the latest production result are recorded in
[`docs/offline-verification.md`](docs/offline-verification.md). Real-device installation and
airplane-mode testing are still required.

## Testing

```bash
npm run check          # TypeScript
npm run check:sources  # clinical source metadata (offline mode)
npm test               # Vitest
npm run build          # typecheck + bundle
```

- `src/engine/rules.test.ts` — bands, boundaries, dose arithmetic, 2-hour holds, overrides,
  pump/basal advice, fluids and the ketone-trend measurement rules.
- `src/engine/goldenCases.test.ts` — every traceability row has a fixed case
  ([`docs/golden-cases.md`](docs/golden-cases.md)).
- `src/engine/properties.test.ts` — seeded property checks over generated inputs, e.g. a
  withheld dose never looks like a give dose and the 2-hour rule cannot be bypassed.
- `src/lib/*.test.ts` — storage, import validation, episode history, handover and diagnostics.

The same golden cases can be run on the device from Settings → Diagnostics, so a user can
confirm the deployed engine still produces the reviewed plans.

## Continuous integration and deployment

Three workflows share one check job so CI and the deploy can never drift apart:

| Workflow | Trigger | What it does |
| --- | --- | --- |
| `.github/workflows/ci.yml` | every push and pull request | calls the shared verification job; superseded runs on the same ref are cancelled |
| `.github/workflows/verify.yml` | called by the other two | `npm ci` → `npm run check` → `npm run check:sources` → `npm test` → `npm run build`; optionally uploads `dist/` as an artifact |
| `.github/workflows/pages.yml` | push to `main`, manual dispatch | runs the same verification with the build artifact, packages `dist/` for Pages, deploys, then smoke-tests the live URL and its main JavaScript bundle |

Because the deploy job depends on the verification job, a failed typecheck, source check,
test or build stops the publication — the live site can never be newer than the last green
build. The Pages job also uses the `github-pages` environment and the standard
`configure-pages` / `upload-pages-artifact` / `deploy-pages` actions.

After the deploy, the same job fetches the published `page_url` (with retries while the CDN
catches up), checks that the app root element is present, resolves the hashed
`assets/index-*.js` reference from that page, and fails the run if the bundle does not
return HTTP 200 with a JavaScript content type. A broken publish therefore turns the run
red on the push that caused it, instead of only showing up when someone opens the site.

One-time setup: in **Settings → Pages**, set **Source** to **GitHub Actions**. No branch
build, no `gh-pages` branch and no secrets are required; the workflow uses the repository's
short-lived `GITHUB_TOKEN` through OpenID Connect.

Node 20 is pinned in all workflows to match the lockfile expectations.

## Documentation

| Document | Purpose |
| --- | --- |
| [`docs/clinical-review.md`](docs/clinical-review.md) | Source-to-rule traceability matrix, thresholds and the open clinical questions (Q-01…Q-13) |
| [`docs/golden-cases.md`](docs/golden-cases.md) | Human-reviewable table of the fixed scenarios used by the tests and the self-test |
| [`docs/usability-test-plan.md`](docs/usability-test-plan.md) | Caregiver usability study plan (not yet run) |
| [`docs/offline-verification.md`](docs/offline-verification.md) | Offline, service-worker and install verification procedure |
| [`AGENTS.md`](AGENTS.md) | Working rules for maintainers and coding agents |

## Current limitations

- **No clinical review or sign-off.** The source-to-rule matrix is a template with open
  questions, not evidence of approval.
- **No caregiver usability study.** The test plan exists but has not been run.
- **No real-device testing.** iOS/Android install, airplane mode, storage eviction and update
  behavior are unverified on hardware.
- **No automated browser/E2E or accessibility suite.** The rule engine is unit-tested; the UI
  and PWA are checked manually.
- **Source mapping is document-level.** Page/section-level citations and clinician acceptance
  remain open. `npm run check:sources` verifies metadata and link freshness, not clinical
  agreement.
- **The recheck alarm is best effort.** It relies on the browser Notification API; a closed tab
  or a denied permission cannot alert the caregiver.
- **The handover sheet is not a clinical document.** Blank lines are left for names; nothing
  identifying is stored, and the sheet must be checked before it is handed over.
- **Open clinical questions:** age-band effect on dosing, the fixed 7.0 mmol/L usual-correction
  target, urine-ketone equivalents, the 0.2 U/kg / 20 U confirmation threshold, under-5
  guidance, the ketone-trend epsilon, whether a third dose should be withheld and whether a
  falling urine dipstick should count towards the two-dose rule. See the clinical review
  document.
- **No localization.** The product is English-only; do not add another language without an
  explicit product decision and clinical review of translated content.

## Before any real-world release

Complete the gates in [`docs/clinical-review.md`](docs/clinical-review.md):

1. Independent clinician review and sign-off of every rule and threshold.
2. Completion of the traceability matrix with source sections and test names.
3. Moderated caregiver testing per [`docs/usability-test-plan.md`](docs/usability-test-plan.md).
4. Real-device offline/install testing per [`docs/offline-verification.md`](docs/offline-verification.md).
5. Resolution of the open clinical questions and a documented release decision.

## License

No license has been chosen yet. Until one is added, the default copyright applies: the code is
public for review and learning, but reuse and redistribution are not granted. Pick a license
before accepting outside contributions.

## Disclaimer

SokeriShield is educational decision support, not a medical device. It does not diagnose DKA
and has not completed independent clinical review. Always follow the diabetes team's written
sick-day plan. In an emergency, call the local emergency number. Not affiliated with ISPAD,
the NHS or NICE.

## Regulatory status

Not a certified medical device: no CE mark under Regulation (EU) 2017/745, no UKCA mark, no FDA clearance, and no clinical evaluation has been
published. It returns a sick-day disposition that can include a supplemental insulin dose. Software that supports a dosing decision is regulated as a medical device in the EU
(MDR Annex VIII rule 11), the UK and the US, and this project has not been certified as one. The full
position is at <https://erdalbirinci.github.io/SokeriLabs/disclaimer.html>.

Commercial distribution, or supply as part of someone’s care, would make this a medical device in the EU under MDR Annex VIII rule 11 — and in the UK and the US — and would require a conformity assessment and clinical evaluation. It is published as source code for personal, non-commercial use on that basis.
