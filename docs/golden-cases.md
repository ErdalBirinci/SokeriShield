# Golden clinical cases

**Status: engineering fixtures, UNREVIEWED clinically.** These cases pin the behaviour of the
rule engine so a reviewer can inspect one table instead of reading the implementation. Passing
them proves consistency, not clinical correctness. Every case stays tied to a row in
[`clinical-review.md`](clinical-review.md) until a clinician signs that row off.

- Source of truth: `src/engine/goldenCases.ts`
- Regression suite: `src/engine/goldenCases.test.ts`
- In-app check: **Settings → Diagnostics → Run self-test** (local only, no data leaves the device)

## How to use this package in a review

1. Open `src/engine/goldenCases.ts` next to this table.
2. For each row, confirm the input, the expected triage, the expected disposition and the
   expected dose. Mark the matching matrix row in `clinical-review.md`.
3. If a case is wrong, change the clinical rule first (with a source), then the implementation,
   then the fixture. Do not change the fixture to make a test pass.
4. Run `npm test -- src/engine/goldenCases.test.ts` and confirm the whole table passes.

Default fixture values unless stated: age band child, weight 30 kg, TDD 20 U, injections (MDI),
TDD-based dosing, no ISF, glucose 8 mmol/L, blood ketones 0.2 mmol/L, no symptoms, basal given,
last rapid-acting dose 180 minutes ago, fixed clock `2026-12-05T03:00:00.000Z`.

## Cases

| ID | Matrix row | Scenario | Expected |
| --- | --- | --- | --- |
| C-01a | C-01 | Blood ketones 0.59 mmol/L, glucose 15 | Normal band, caution (glucose ≥14), no engine dose |
| C-01b | C-01 | Blood ketones 0.60 mmol/L, glucose 15 | Mild band, caution, give 1.00–2.00 U |
| C-01c | C-01 | Blood ketones 1.0 mmol/L, glucose 16 | Moderate band, caution, give 2.00 U |
| C-01d | C-01 | Blood ketones 1.5 mmol/L, glucose 18 | High band, urgent, give 4.00 U, contact team |
| C-01e | C-01 | Blood ketones 3.0 mmol/L, glucose 20 | Critical band, emergency, no home dose |
| C-02a | C-02 | Large urine ketones, glucose 15 | Critical band, emergency, no home dose |
| C-02b | C-02 | Trace urine ketones, glucose 6 | Normal band, stable, no engine dose |
| C-03a | C-03 | Unconscious or seizing, normal numbers | Emergency, no home dose |
| C-03b | C-03 | Laboured breathing with ketones 1.2 | Emergency, no home dose |
| C-03c | C-03 | Vomiting with ketones 2.0 | Emergency, no home dose |
| C-03d | C-03 | Vomiting and unable to keep fluids, ketones 0.8 | Emergency, no home dose |
| C-03e | C-03 | Severe dehydration with ketones 0.8 | Emergency, no home dose |
| C-04a | C-04 | Ketones 1.8, glucose 18 | Urgent, give 4.00 U, contact team |
| C-04b | C-04 | Pump, ketones 0.8 | Urgent, contact team, pump-site action |
| C-04c | C-04 | Vomiting, normal ketones | Urgent, no engine dose, contact team |
| C-04d | C-04 | Glucose 3.2, ketones 0.8 | Urgent, no dose, hypo action, 15-minute recheck |
| C-04e | C-04 | Basal not given, ketones 0.8 | Urgent, basal action |
| C-05 | C-05 | Ketones 0.8, glucose 14 | Give 1.00–2.00 U (5–10% of 20 U TDD) |
| C-06 | C-06 | Ketones 1.2, glucose 16 | Give 2.00 U (10% of TDD) |
| C-07 | C-07 | Ketones 2.0, glucose 18 | Give 4.00 U (20% of TDD), urgent |
| C-08 | C-08 | Ketones 3.4, glucose 24, TDD 40, weight 40 | Emergency, no dose |
| C-09 | C-09 | Pump, TDD 25, ketones 0.8, glucose 15 | Give 1.25–2.50 U, two decimals preserved |
| C-10 | C-10 | Ketones 1.2, last dose 30 minutes ago | Wait; earliest repeat +90 min; planned dose 2.00 U; no give action |
| C-11 | C-11 | Ketones 0.3, glucose 15, ISF 3 | Give 2.50 U usual correction, `(15 − 7) ÷ 3 = 2.67 U` rounded |
| C-12 | C-12 | Glucose 3.2, ketones 0.8 | None, hypo action, 15-minute glucose recheck |
| C-13 | C-13 | Basal missed, ketones 0.8 | Urgent, basal action |
| C-14 | C-14 | Pump, ketones 0.8 | Pump-site action, pen correction warning |
| C-15a | C-15 | Ketones 2.4 | Glucose and ketone recheck every 60 minutes |
| C-15b | C-15 | Ketones 0.2, glucose 8 | Recheck every 240 minutes |
| C-15c | C-15 | Ketones 0.2, glucose 15 | Recheck every 120 minutes |
| C-16 | C-16 | Weight 30 kg | Fluids 100–150 mL/hour |
| C-17a | C-17 | Glucose 4 | Sugar-containing fluids |
| C-17b | C-17 | Glucose 8 | Sugar-free fluids, plus carbohydrate if eating |
| C-17c | C-17 | Glucose 15 | Sugar-free fluids |
| C-18 | C-18 | TDD 100, weight 30, ketones 2.0 | 20.00 U, requires confirmation, above 0.2 U/kg |
| C-19 | C-19 | TDD 30, weight 20, ketones 2.0 | TDD and weight methods disagree warning |
| C-20a | C-20 | Mild ketones, 180 minutes since last dose | Disposition give |
| C-20b | C-20 | Mild ketones, 30 minutes since last dose | Disposition wait |
| C-20c | C-20 | Moderate ketones, no TDD or weight | Disposition none, add-input action |
| C-21a | C-21 | Child, weight 200 kg | Fluid cap 250 mL/hour |
| C-21b | C-21 | Adult, weight 200 kg | Fluid cap 360 mL/hour |
| C-22 | C-22 | Emergency number 112, ketones 3.2 | Emergency action carries the saved number; triage unchanged |
| C-23a | C-23 | Ketones 1.2, previous 1.2, two doses given | Urgent, ketones not falling, planned 2.00 U withheld, contact team |
| C-23b | C-23 | Ketones 1.2, previous 2.0, two doses given | Falling trend, caution, give 2.00 U |
| C-23c | C-23 | Ketones 1.2, previous 0.8, two doses given | Rising trend, urgent, dose withheld |
| C-23d | C-23 | Ketones 1.2, previous 1.2, one dose given | No two-dose escalation; caution, give 2.00 U |
| C-24 | C-23 | Ketones 0.3, two doses given | Normal ketones never trigger the two-dose rule; stable |
| C-25a | C-25 | Small urine ketones, an older blood ketone exists but is not used, two doses given | Trend unknown (no fallback), urgent, planned dose withheld |

## Notes for reviewers

- The two-dose rule uses a 0.1 mmol/L change as the smallest blood-ketone change that counts as
  falling or rising. That is a meter-resolution convention, not a clinical threshold, and is an
  open question in the clinical review document.
- The two-dose rule withholds further home dosing and escalates to urgent. Whether that is the
  right action for every age and insulin is open (Q-12).
- The trend is a blood-ketone comparison and uses only the immediately preceding check.
  If that check used urine ketones, the previous-ketone field stays empty, the trend is
  unknown and an older blood reading is never substituted; whether a falling dipstick should
  count is open (Q-13).
- Dose records ("given" / "not given") are stored with each check but never alter triage,
  dose or monitoring. They exist so the clinician summary can distinguish a plan from an
  administration.
