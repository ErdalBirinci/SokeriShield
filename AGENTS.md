# AGENTS.md — SokeriShield working rules

This file is for future coding agents and maintainers. Read it before changing the rule engine,
the assessment flow, clinical copy, storage or the service worker.

## Product contract

- **English only.** The UI, clinical content, errors, comments and documentation are English.
  Do not add Turkish or any other localization without an explicit product decision.
- **Offline-first, local-only.** No backend, accounts, cloud sync, telemetry, analytics,
  remote logging or third-party clinical services.
- **Educational decision support.** Never describe the app as a medical device, clinically
  validated or a substitute for the diabetes team.
- **Paediatric type 1 diabetes sick-day scope.** Do not silently broaden it to adults, type 2
  diabetes, carb counting or general insulin titration.

## Non-negotiable safety invariants

1. **No home dose in an emergency or during hypoglycaemia.** Emergency triage and glucose
   below 3.9 mmol/L must not produce a "give now" dose. Treat the low / call for help first.
2. **The 2-hour rule applies to every rapid-acting dose**, including an estimated usual
   correction. Under 120 minutes, the result must be a hold with the earliest repeat time, not
   a give action.
3. **Never stop basal insulin** without clinical advice. Keep the basal reminder in the action
   plan.
4. **Pump users with raised ketones** must see the site-failure advice: change the set and give
   correction by pen, not through the pump.
5. **Dose display is always two decimals** (`1.25 U`, `2.50 U`) so 0.05 U pump steps are not
   lost. Do not reintroduce one-decimal dose formatting.
6. **Rounding is regimen-specific:** 0.5 U for MDI, 0.05 U for pump.
7. **The engine is deterministic.** `assess(input, profile, now)` must not read the network,
   storage, React state or the system clock directly. Pass `now` explicitly.
8. **A result must expose one disposition:** give, wait or none. Card, copy, print, history and
   actions must agree. A withheld dose must never look like a normal "give" dose.
9. **Do not invent clinical thresholds.** Ketone bands, dose percentages, 2-hour interval,
   glucose thresholds, fluid rules and escalation criteria must be traceable to the clinical
   review document. If a source is ambiguous, leave the behavior unchanged and add an open
   clinical question.
10. **Every recommendation needs a test.** New or changed triage, dose, override, monitoring,
    fluid or formatting behavior requires a Vitest case, including boundaries.
11. **Ketones that are not falling after two supplemental doses** escalate to urgent and
    withhold a further home dose until clinical advice. A 0.1 mmol/L change is the smallest
    movement counted as falling or rising. The trend is a blood-ketone comparison: a urine
    dipstick is never compared with a blood reading, and the previous-ketone pre-fill uses only
    the immediately preceding blood-ketone check, never an older fallback. The rule and its open
    questions are in
    `docs/clinical-review.md` (C-23, C-25, Q-11, Q-12, Q-13).
12. **Dose records never change the plan.** “Given / not given” is a local record used by the
    history and clinician summary only. It must never alter triage, dose or monitoring.

## When a rule changes

1. Update the implementation in `src/engine/`.
2. Add/adjust boundary tests in `src/engine/rules.test.ts`.
3. Update the matrix and open questions in `docs/clinical-review.md`; mark the row
   `UNREVIEWED` until a clinician signs it off.
4. Bump `RULE_VERSION` when behavior changes.
5. Check that the result card, copy summary, print view and history all show the new state.
6. Run `npm run check`, `npm test` and `npm run build`.

Do not mark a rule reviewed because the tests pass. Tests prove implementation consistency,
not clinical correctness.

## Architecture map

- `src/engine/types.ts` — domain types, thresholds, defaults, profile shape.
- `src/engine/rules.ts` — triage, dose, actions, warnings, rationale, disposition helper.
- `src/engine/goldenCases.ts` — fixed review scenarios; used by the test suite and the in-app
  self-test. `docs/golden-cases.md` is the human-reviewable table.
- `src/engine/fluids.ts` — fluid volumes and fluid type.
- `src/engine/units.ts` — glucose conversion, dose rounding/formatting, time formatting.
- `src/pages/Assess.tsx` — wizard, validation, read-back, result persistence.
- `src/components/AssessmentResult.tsx` — result/card/print rendering.
- `src/lib/summary.ts` — copyable text summary.
- `src/lib/storage.ts` — localStorage schema, export/import, dose records, persistence helpers.
- `src/lib/importValidation.ts` — schema and range validation for imported backups.
- `src/lib/diagnostics.ts` — local storage checks and the golden-case self-test.
- `src/lib/handover.ts` — school/carer handover content; `src/pages/Handover.tsx` renders it.
- `src/lib/preferences.ts` — local recheck-alarm and focus-mode preferences.
- `src/lib/episodeHistory.ts` — previous blood ketone and dose count pre-filled into the form.
- `src/pages/Log.tsx` — history, episodes, clinician summary.
- `src/pages/Settings.tsx` — profile, contacts, data and install controls.
- `vite.config.ts` — PWA manifest, Workbox precache, auto-update.

Keep the engine pure and keep UI formatting out of it where practical. The engine may produce
human-readable labels and explanations, but it must not import React or browser APIs.

## Data and privacy

- Keep all user data in `localStorage` under the `sokerishield.` prefix.
- Do not add names, dates of birth, NHS numbers, addresses or other identifiers to logs.
- Do not upload exports or logs anywhere.
- Preserve the 200-entry history limit unless the storage design changes; if it does, surface
  the limit and an export reminder to the user.
- New profile fields must be optional/defaulted so old exports and stored profiles still load.
- Never put secrets or API keys in the client; the project has no server secrets.

## UI and accessibility

- Use the existing form components (`Field`, `ChoiceGroup`, `CheckRow`, `SwitchRow`) and design
  tokens before adding new primitives.
- Every input needs a label; errors need `role="alert"` or an `aria-live` announcement.
- Move focus to the new step/result heading after navigation; do not leave focus on a hidden
  button.
- Keep touch targets large, contrast readable and the layout usable one-handed.
- Respect `prefers-reduced-motion`.
- Print views must be readable in black and white and must not hide safety warnings.

## Commands and verification

```bash
npm ci
npm run check
npm run check:sources
npm test
npm run build
npm run preview
```

Do not claim a browser, offline, install or real-device test passed unless it was actually run.
Use `docs/offline-verification.md` for the production offline procedure. Report blocked checks
as blocked.

## Release gates

Do not present the app as ready for clinical use until:

- a clinician has signed the traceability matrix;
- the open clinical questions are resolved and documented;
- the caregiver usability study has been run and critical errors addressed;
- real-device install/offline/update checks are complete;
- the accessibility and print checks are complete.

See `docs/clinical-review.md` and `docs/usability-test-plan.md`.
