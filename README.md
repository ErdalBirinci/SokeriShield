# SokeriShield

> **Status: not clinically reviewed. Not a medical device.**
>
> SokeriShield is educational decision support for sick-day care in paediatric type 1
> diabetes. It has not been reviewed or signed off by a clinician, has not been tested with
> caregivers, and has not been tested on real phones or tablets. Do not use it to make a real
> insulin decision until those release gates are complete. Always follow the child's written
> sick-day plan and the diabetes team's advice.

**Live app:** <https://erdalbirinci.github.io/SokeriShield/>

SokeriShield is an offline-first, English-only web app that turns glucose, blood or urine
ketones, insulin regimen and body weight / total daily dose (TDD) into a deterministic
sick-day plan. It shows a supplemental insulin range, fluid targets, recheck timing, safety
overrides and escalation advice. The rule engine runs locally in the browser; there is no
account, backend, analytics or cloud sync.

## What it is for

- Caregivers of children and young people with type 1 diabetes who already have a written
  sick-day plan.
- A structured second check during illness: ketone band, dose range, fluids and when to
  recheck or escalate.
- A local record of checks that can be exported or printed for a diabetes team conversation.

## Safety scope and non-goals

**In scope**

- Blood ketone bands and a conservative urine-ketone mapping.
- Supplemental rapid-acting insulin as a percentage of TDD or units per kg.
- An estimated usual correction from an insulin sensitivity factor (ISF) when ketones are
  normal and glucose is high.
- A 2-hour minimum between rapid-acting doses, including usual correction doses.
- Emergency and urgent escalation for DKA warning signs.
- Fluid volumes and glucose-appropriate fluid type.
- Recheck timing, basal-insulin reminders and pump site-failure advice.
- Local history, trend chart, JSON export/import and print/copy summaries.

**Non-goals**

- Diagnosing DKA or any other condition.
- Replacing a diabetes team, emergency services or a written sick-day plan.
- Carbohydrate counting, mealtime bolus calculation or insulin titration beyond the protocol.
- Prescribing for adults outside the paediatric guidance, or for type 2 diabetes.
- Cloud accounts, sync, telemetry, push notifications or remote monitoring.
- Multiple languages. The product and all content are English-only by design.
- A regulated medical device or a substitute for clinical review.

## Stack

- Vite 6, React 19, TypeScript 5.8
- Plain CSS, self-hosted Fontsource Inter and Fraunces
- `vite-plugin-pwa` / Workbox service worker and web app manifest
- Vitest for the deterministic rule engine
- Hash routing, no server-side rendering, no backend

## Commands

```bash
npm ci            # install from the lockfile
npm run dev       # local dev server (127.0.0.1:5173)
npm run check     # TypeScript, no emit
npm test          # Vitest rule-engine suite
npm run build     # typecheck + production build into dist/
npm run preview   # serve the production build (127.0.0.1:4173)
```

If a port is already occupied, Vite prints the actual port. Do not stop unrelated processes;
use the URL Vite reports. The production offline procedure is in
[`docs/offline-verification.md`](docs/offline-verification.md).

## Architecture

```text
src/
  engine/
    types.ts        domain types, ketone thresholds, urine equivalents, defaults
    rules.ts        deterministic triage, dose, actions, warnings and rationale
    fluids.ts       maintenance-fluid and fluid-type rules
    units.ts        glucose/dose/time formatting and rounding
    rules.test.ts   rule-engine regression and boundary tests
  pages/
    Landing.tsx     marketing / explanation page
    Assess.tsx      three-step assessment wizard
    Log.tsx         local history and trend
    Learn.tsx       sick-day guide
    Settings.tsx    profile, data, install and about
  components/       result view, form controls, shell, status, chart, icons
  lib/
    storage.ts      localStorage schema, export/import, persistence helpers
    summary.ts      copyable text summary
    profile.ts      shared profile parsing / ISF conversion
    insulinTime.ts  clock-time helper for the last rapid-acting dose
    router.tsx      hash router
  content/          protocol and profile option content
  styles/           global and app CSS
```

The engine is pure: `assess(input, profile, now)` returns an `AssessmentResult` and does not
read storage, the network, the clock (except the injected `now`) or React state. The UI is a
renderer of that result.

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

The suite currently has **54 tests** covering bands, boundaries, dose arithmetic, rounding,
2-hour holds and clock-time conversion, emergency/hypo overrides, pump and basal advice,
fluids, validation and episode grouping.

## Data and storage

Everything stays in the browser's `localStorage` under the `sokerishield.` prefix:

| Key | Contents |
| --- | --- |
| `sokerishield.profile.v1` | Age band, weight, TDD, ISF, regimen, dose basis, units, target range, optional emergency/team phone numbers |
| `sokerishield.logs.v1` | Up to 200 checks, newest first |
| `sokerishield.last-result.v1` | Last generated plan |
| `sokerishield.active-check.v1` | Recheck banner state |
| `sokerishield.draft.v1` | In-progress glucose/ketone values and step |

No data is uploaded. Settings can export a JSON bundle, import one, or delete all local data.
The app can request persistent storage from the browser; the browser may still evict data. A
new service-worker version is offered as a non-blocking Reload banner, so it cannot swap the
rules underneath an in-progress check.
The history is capped at 200 entries, so export regularly if the record matters. Clearing
site data or uninstalling the browser removes it.

## Offline and install

The first successful visit installs a Workbox service worker and precaches the app shell,
JavaScript, CSS, fonts, manifest and icons. After that, the app and rule engine work with the
server unreachable. The app supports installation from the browser's "Add to Home Screen"
flow; the exact UI varies by browser and platform.

Local verification steps and the latest production result are recorded in
[`docs/offline-verification.md`](docs/offline-verification.md). Real-device installation and
airplane-mode testing are still required.

## Current limitations

- **No clinical review or sign-off.** The source-to-rule matrix is a template with open
  questions, not evidence of approval.
- **No caregiver usability study.** The test plan exists but has not been run.
- **No real-device testing.** iOS/Android install, airplane mode, storage eviction and update
  behavior are unverified on hardware.
- **No automated browser/E2E or accessibility suite.** The rule engine is unit-tested; the UI
  and PWA are checked manually.
- **Source mapping is document-level.** Page/section-level citations and clinician acceptance
  remain open.
- **Open clinical questions:** age-band effect on dosing, the fixed 7.0 mmol/L usual-correction
  target, urine-ketone equivalents, the 0.2 U/kg / 20 U confirmation threshold, and under-5
  guidance. See the clinical review document.
- **No localization.** The product is English-only; do not add another language without an
  explicit product decision and clinical review of translated content.

## Before any real-world release

Complete the gates in [`docs/clinical-review.md`](docs/clinical-review.md):

1. Independent clinician review and sign-off of every rule and threshold.
2. Completion of the traceability matrix with source sections and test names.
3. Moderated caregiver testing per [`docs/usability-test-plan.md`](docs/usability-test-plan.md).
4. Real-device offline/install testing per [`docs/offline-verification.md`](docs/offline-verification.md).
5. Resolution of the open clinical questions and a documented release decision.

## Disclaimer

SokeriShield is educational decision support, not a medical device. It does not diagnose DKA
and has not completed independent clinical review. Always follow the diabetes team's written
sick-day plan. In an emergency, call the local emergency number. Not affiliated with ISPAD,
the NHS or NICE.
