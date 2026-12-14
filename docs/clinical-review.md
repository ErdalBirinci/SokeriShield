# Clinical review and traceability

**Status: UNREVIEWED. This document is a template and an open work item, not evidence of
clinical approval.**

- Product: SokeriShield
- Rule version: `1.3.0`
- Prepared: 2026-12-05
- Clinical reviewer: _not assigned_
- Sign-off: **none**
- Release status: **blocked pending clinical review, caregiver usability testing and
  real-device verification**

SokeriShield makes insulin-dose recommendations for children and young people with type 1
diabetes. Unit tests prove that the code matches the intended rules; they do not prove that
the rules are clinically correct, complete or appropriate for every age group. This document
must be reviewed line by line by an independent clinician with paediatric diabetes and
sick-day expertise before any real-world use.

## Sources

| ID | Source | Link |
| --- | --- | --- |
| S1 | ISPAD Clinical Practice Consensus Guidelines 2022: Sick day management in children and adolescents with diabetes (Phelan et al., Pediatric Diabetes 23:912–925) | https://doi.org/10.1111/pedi.13415 |
| S2 | Association of Children’s Diabetes Clinicians: Management of Type 1 Diabetes Mellitus during illness in children and young people under 18 years (Sick Day Rules), version 6, July 2026 (BSPED / National Children and Young People's Diabetes Network) | https://www.a-c-d-c.org/wp-content/uploads/2026/07/Management-of-Type-1-Diabetes-Mellitus-During-Illness-in-Children-and-Young-People-under-18-years-Sick-Day-Rules_2026-1.pdf |
| S3 | NICE NG18: Diabetes (type 1 and type 2) in children and young people | https://www.nice.org.uk/guidance/ng18 |

The app's rationale strings cite S1–S3 at document level. Page/section-level citations and
confirmation that each quoted rule is current are part of the review. Machine-readable source
metadata lives in `src/content/sources.json`; `npm run check:sources` validates it offline and
`npm run check:sources:online` resolves DOIs and URLs. The desktop golden-case package is in
[`golden-cases.md`](golden-cases.md).

## Traceability matrix

Status values: `UNREVIEWED`, `CHANGES REQUIRED`, `APPROVED`. Every row starts `UNREVIEWED`.
Reviewers should add the exact source section/page, the reviewer initials/date, and any
conditions. Tests are in `src/engine/rules.test.ts` unless stated otherwise.

| ID | Rule / behaviour | Source | Implementation | Test(s) | Reviewer / status |
| --- | --- | --- | --- | --- | --- |
| C-01 | Blood-ketone bands: `<0.6` normal, `0.6–0.9` mild, `1.0–1.4` moderate, `1.5–2.9` high, `>=3.0` critical | S1, S2 | `KETONE_THRESHOLDS`, `bandForKetones` in `src/engine/rules.ts` | "ketone and timing boundaries"; band-specific tests | _unassigned_ — UNREVIEWED |
| C-02 | Urine-ketone equivalents: negative 0.1, trace 0.4, small 0.8, moderate 2.0, large 4.0 mmol/L | S1, S2 | `URINE_KETONE_EQUIVALENT` in `types.ts`; `resolveKetoneMmol` | "maps large urine ketones to emergency and trace ketones to stable" | _unassigned_ — UNREVIEWED |
| C-03 | Emergency overrides: unconscious/seizure, critical ketones, large urine ketones, DKA symptoms, vomiting with high ketones, vomiting + unable to keep fluids + raised ketones, severe dehydration + raised ketones | S1, S2, S3 | `assess` emergency-reason construction | "flags blood ketones...", "treats vomiting with high ketones as an emergency", "requires emergency care for DKA symptoms..." | _unassigned_ — UNREVIEWED |
| C-04 | Urgent triggers: high ketones, pump + raised ketones, vomiting, unable to keep fluids, severe dehydration, glucose `<3.9`, missed basal + raised ketones | S1, S2 | `assess` triage branch | "escalates vomiting with moderate ketones to urgent...", "keeps vomiting without raised ketones urgent", pump/basal tests | _unassigned_ — UNREVIEWED |
| C-05 | Supplemental insulin for mild ketones: 5–10% TDD or 0.05–0.1 U/kg | S1, S2 | `SUPPLEMENT_PERCENT.mild`, `buildDose` | "gives a single 5–10% supplemental range..."; weight fallback test | _unassigned_ — UNREVIEWED |
| C-06 | Supplemental insulin for moderate ketones: 10% TDD or 0.1 U/kg | S1, S2 | `SUPPLEMENT_PERCENT.moderate`, `buildDose` | "calculates 10% of TDD..." | _unassigned_ — UNREVIEWED |
| C-07 | Supplemental insulin for high ketones: 20% TDD or 0.2 U/kg, urgent review | S1, S2 | `SUPPLEMENT_PERCENT.high`, `buildDose` | "calculates 20% of TDD..."; high-dose tests | _unassigned_ — UNREVIEWED |
| C-08 | No home dose for critical ketones or emergency triage | S1, S2 | early returns in `buildDose` | "flags blood ketones at 3.0..."; dose-disposition test | _unassigned_ — UNREVIEWED |
| C-09 | Dose rounding: 0.5 U for MDI, 0.05 U for pump; two-decimal display | Product decision; source alignment to confirm | `roundDose`, `formatDoseValue`, `formatUnits`, `formatRange` | "dose precision"; "preserves 0.05 U pump steps..." | _unassigned_ — UNREVIEWED |
| C-10 | 2-hour minimum between rapid-acting doses, including usual correction; earliest repeat shown | S1, S2 | `SUPPLEMENT_INTERVAL_MINUTES`, `buildDose` | "blocks a repeat dose inside the 2-hour window"; "applies the 2-hour rule..."; "allows a dose at exactly 120..." | _unassigned_ — UNREVIEWED |
| C-11 | Usual correction from ISF when ketones are normal and glucose is above target: `(glucose − 7.0) / ISF` | S1, S2; exact target to confirm | `buildDose` normal branch, `USUAL_CORRECTION_TARGET_MMOL` | "estimates a usual correction..."; "shows the ISF arithmetic..." | _unassigned_ — UNREVIEWED |
| C-12 | Hypoglycaemia `<3.9` blocks correction and treats the low first | S1, S3 | `buildDose` early return; `buildActions` hypo action | "treats low glucose first and withholds correction insulin" | _unassigned_ — UNREVIEWED |
| C-13 | Basal/background insulin must continue during illness; missed basal is escalated when ketones are raised | S1, S2 | `buildActions`, warnings, triage | "escalates a missed basal dose when ketones are raised" | _unassigned_ — UNREVIEWED |
| C-14 | Pump users with raised ketones: assume site failure, change set, give correction by pen | S2 | `buildActions` pump action; warning | "escalates pump users with raised ketones and tells them to use a pen" | _unassigned_ — UNREVIEWED |
| C-15 | Recheck intervals: glucose 15 min in hypo; 60 min for high/critical ketones; 2 h for normal ketones with glucose >=14; 4 h for normal glucose 3.9–13.9; ketones 2 h otherwise | S1, S2 | `buildMonitoring` | "sets 2-hour ketone checks..."; "uses sugar-containing fluids..." | _unassigned_ — UNREVIEWED |
| C-16 | Fluid volumes: Holliday–Segar maintenance, 100–200 mL/h default, 1.5× maintenance high, cap 250 mL/h (child) or 500 mL/h (adult) | S1, S2 | `buildFluidPlan`, `src/engine/fluids.ts` | "uses sugar-containing fluids..."; "uses sugar-free fluids..." | _unassigned_ — UNREVIEWED |
| C-17 | Fluid type: sugar-containing `<4.5`, mixed 4.5–10, sugar-free `>10` mmol/L | S1, S2 | `buildFluidPlan` | "uses sugar-containing fluids when glucose is low"; "uses sugar-free fluids when glucose is high" | _unassigned_ — UNREVIEWED |
| C-18 | High-dose guardrail: confirm when upper dose `>0.2 U/kg` or `>=20 U`; warning only, not a hard cap | Product safety decision; clinical input required | `applyDoseGuardrails`; warnings | "requires confirmation for an unusually high dose"; "warns when a TDD-based dose exceeds 0.2 U/kg" | _unassigned_ — UNREVIEWED |
| C-19 | TDD vs weight discrepancy warning when upper doses differ by more than max(1 U, 30%) | Product safety decision; clinical input required | warnings in `assess` | "warns when TDD and weight methods disagree" | _unassigned_ — UNREVIEWED |
| C-20 | One disposition for give / wait / none across card, copy, print and history | Product safety decision | `doseDisposition` in `rules.ts`; UI consumers | "exposes one disposition for give, wait and no-dose states" | _unassigned_ — UNREVIEWED |
| C-21 | Age band is currently used only for the fluid high cap | S1, S2; age-specific dosing to confirm | `buildFluidPlan` | fluid tests | _unassigned_ — UNREVIEWED |
| C-22 | Optional emergency/team phone numbers are display-only and never change triage or dose | Product decision | `Profile`, `Action.contact` | "includes saved emergency contacts..." | _unassigned_ — UNREVIEWED |
| C-23 | Raised ketones that have not fallen after two supplemental doses escalate to urgent and withhold further home dosing until clinical advice | S1, S2 | `resolveKetoneTrend`, `SUPPLEMENTAL_DOSE_ESCALATION_COUNT`, `NOT_FALLING_HOLD_REASON` in `src/engine/rules.ts` | golden cases C-23a–C-23d, C-24; property invariants | _unassigned_ — UNREVIEWED |
| C-24 | Caregiver dose records (given / not given) are local records only; they never change triage, dose or monitoring | Product decision | `LogEntry.doseGiven`, `recordDoseGiven` in `src/lib/storage.ts`; clinician summary; history | `importValidation.test.ts`, `episodes.test.ts` | _unassigned_ — UNREVIEWED |
| C-25 | Ketone trend compares like with like and uses only the immediately preceding check: a urine dipstick reading never feeds the trend, the previous-ketone field stays empty when the last check was urine, and an older blood-ketone reading is never substituted | Product decision (see Q-06, Q-11, Q-13) | trend guard in `assess`, `src/engine/rules.ts`; `recentEpisodeContext`, `src/lib/episodeHistory.ts` | golden case C-25a; "ketone trend measurement types" in `rules.test.ts`; `episodeHistory.test.ts` | _unassigned_ — UNREVIEWED |

## Open clinical questions

These must be answered by the clinical reviewer before sign-off. Do not resolve them by
inventing a new threshold in code.

| ID | Question | Why it matters | Current behaviour | Decision / owner |
| --- | --- | --- | --- | --- |
| Q-01 | Should age band change the supplemental dose or only the fluid cap? | The UI offers under-5/child/teen/adult, but the engine currently uses age only for fluids. A false impression of age-specific dosing is a safety risk. | Age band affects only the fluid high cap (`buildFluidPlan`). | Open — clinical reviewer |
| Q-02 | Is a fixed 7.0 mmol/L target correct for the usual correction, or should it use the profile's `targetHighMmol` (default 10)? | The ISF correction currently uses a different target from the displayed target range. | Fixed `USUAL_CORRECTION_TARGET_MMOL = 7.0`. | Open — clinical reviewer |
| Q-03 | Is the high-dose confirmation threshold (`>0.2 U/kg` or `>=20 U`) appropriate, and should any dose be a hard stop? | A typo in TDD or weight can create a very large dose. The current guardrail warns and asks for confirmation but does not cap. | `applyDoseGuardrails` sets `requiresConfirmation`; no hard ceiling. | Open — clinical reviewer |
| Q-04 | Is 0.2 U/kg a safe upper reference for a single supplemental dose in all age groups? | The app warns above it but still displays the calculated dose. | Warning and confirmation only. | Open — clinical reviewer |
| Q-05 | What under-5-specific guidance applies to ketone thresholds, dose percentages, fluids and escalation? | Young children have different fluid and hypoglycaemia risks; the app currently has no under-5 dose branch. | No under-5-specific dose logic. | Open — clinical reviewer |
| Q-06 | Are the urine-ketone equivalents conservative and clinically acceptable? | Urine dipsticks lag and are semi-quantitative. | Fixed mapping in `URINE_KETONE_EQUIVALENT`. | Open — clinical reviewer |
| Q-07 | Are the recheck intervals and fluid volumes correct for all ages and dehydration states? | The current values are protocol-derived but not signed off. | See C-15/C-16. | Open — clinical reviewer |
| Q-08 | Is the 2-hour interval appropriate for every rapid-acting insulin used by the target population? | Insulin action varies by product and dose. | Fixed 120-minute interval for all rapid-acting doses. | Open — clinical reviewer |
| Q-09 | Should the TDD/weight discrepancy threshold (max 1 U or 30%) be different? | It is a product guardrail, not a published rule. | Warning only. | Open — clinical reviewer |
| Q-10 | Which local emergency numbers and team-contact wording are appropriate outside the UK? | The app shows 112/911/999 generically and accepts optional numbers. | Display-only contacts. | Open — product + clinical |
| Q-11 | Is a 0.1 mmol/L change the right threshold for calling ketones falling or rising, and should the two-dose rule rely on a previous reading at all? | Blood-ketone meters report one decimal place; a larger epsilon would hide real movement, a smaller one would react to rounding. | `KETONE_TREND_EPSILON = 0.1`; two doses with an unknown trend counts as not falling. | Open — clinical reviewer |
| Q-12 | Should the app withhold a third supplemental dose when ketones have not fallen, or display the calculated dose with team-consult advice? | Withholding insulin is conservative, but DKA risk means the team may want a dose given while arranging review. | `canGiveNow = false`, planned dose shown, urgent triage, team/emergency action. | Open — clinical reviewer |
| Q-13 | Should a falling urine-dipstick trend count towards the two-dose rule? | The app treats urine ketones as `unknown` for the trend and does not reach back to an older blood reading, so two doses with raised urine ketones always escalate and withhold a home dose. Dipsticks lag blood ketones, which may make this more conservative than intended. | Urine input always yields `ketoneTrend = 'unknown'` and the previous-ketone field stays empty; after two supplemental doses the plan is urgent with the dose withheld. | Open — clinical reviewer |

## Reviewer checklist

- [ ] Every matrix row has an exact source section/page and a reviewer decision.
- [ ] Ketone thresholds and urine equivalents are confirmed.
- [ ] Every dose band, percentage, U/kg value and rounding rule is confirmed.
- [ ] The 2-hour rule and usual-correction interaction are confirmed.
- [ ] Emergency, urgent and hypoglycaemia overrides are confirmed.
- [ ] Pump site-failure and basal-continuation advice are confirmed.
- [ ] Monitoring and fluid rules are confirmed for each age band.
- [ ] High-dose confirmation and discrepancy warnings are accepted or changed.
- [ ] Open questions Q-01–Q-13 are resolved or explicitly deferred with a safe default.
- [ ] The English copy has been read for clinical accuracy and plain-language clarity.
- [ ] Rule version and review date are recorded.
- [ ] The release decision is documented (approved / approved with conditions / rejected).

## Sign-off

| Role | Name | Decision | Date | Notes |
| --- | --- | --- | --- | --- |
| Paediatric diabetes clinician | | | | |
| Diabetes specialist nurse / educator | | | | |
| Product owner | | | | |
| Safety / quality reviewer | | | | |

**No row above may be changed to APPROVED, and no sign-off may be recorded, until an
independent clinician has completed the review. Passing the automated test suite is not a
substitute for this sign-off.**
