# Clinical review form — SokeriShield sick-day rules

Fill this in as you read. It is the form a clinician signs; `docs/clinical-review.md` is the traceability
matrix those answers point at, and `docs/golden-cases.md` is the behaviour each answer produces. Nothing
here may be marked APPROVED by the maintainer: the whole point of the form is the second pair of eyes.

| | |
| --- | --- |
| Rule table version | 1.3.0 |
| Commit reviewed | |
| Reviewer name and role | |
| Date | |
| Conflicts of interest | |

## Before you start

```
npm test          # the golden cases and the property tests must be green first
npm run check     # the type check, which proves the rules compile as documented
```

A green run means the engine does what the cases say. It says nothing about whether the cases are
clinically right — that is what the rest of this page is for.

## 1. Sources

Each row of the traceability matrix cites a section of one of these. Tick only what you actually checked
in the source text, not what the matrix claims it says.

- [ ] ISPAD 2022 sick-day management in children and adolescents (Phelan et al.)
- [ ] ACDC sick-day rules, version 6, 2026 (BSPED, National Children and Young People's Diabetes Network)
- [ ] NICE NG18, diabetes in children and young people
- Source section or page you used for the ketone thresholds:
- Source section or page you used for the supplemental-dose percentages:

## 2. Ketone thresholds

Blood-ketone bands as implemented: normal below 0.6, mildly raised 0.6–0.9, raised 1.0–1.4, high
1.5–2.9, DKA risk at 3.0 mmol/L and above.

| Question | Decision (confirm / change / defer) | Note |
| --- | --- | --- |
| The five band edges are the right ones for a paediatric home setting | | |
| Urine dipstick equivalents map to those bands safely | | |
| A change of 0.1 mmol/L is the right threshold for calling ketones falling or rising | | |
| Two supplemental doses without a fall is the right escalation point | | |
| A urine reading is treated as an unknown trend, never compared with a blood reading | | |

## 3. Supplemental dose

| Band | Percent of TDD | Units per kg | Implemented as |
| --- | --- | --- | --- |
| Mildly raised | 5–10% | 0.05–0.1 | either, per the family's chosen basis |
| Raised | 10% | 0.1 | either |
| High | 20% | 0.2 | either |

| Question | Decision | Note |
| --- | --- | --- |
| Every percentage and every U/kg value above is safe and correctly paired | |
| Weight-based and TDD-based values may be offered as alternatives of one rule family | |
| 20 units, or 0.2 U/kg, is the right point to demand confirmation | |
| When the two methods disagree by more than 30%, warning instead of choosing is right | |
| Withholding a dose after two unsuccessful supplements (rather than displaying it to give) is right | |
| Rounding to 0.5 U for pens and 0.05 U for pumps is right | |

## 4. Timing and stacking

| Question | Decision | Note |
| --- | --- | --- |
| 120 minutes is the right minimum interval between rapid-acting doses | |
| A dose may be planned but held until the earliest repeat time | |
| The usual correction dose for normal ketones uses a target of 7.0 mmol/L | |

## 5. Overrides, in the order they win

1. Emergency findings (below) — no home dose is calculated at all.
2. Glucose below 3.9 mmol/L — treat the low first, no correction insulin.
3. Ketones at 3.0 mmol/L or above — emergency care, no home dose.
4. Ketones not falling after two supplemental doses — urgent, dose withheld.
5. Pump with raised ketones — urgent, and the site is assumed to be failing.

| Question | Decision | Note |
| --- | --- | --- |
| That order is right | |
| Nothing above should be softer or harder than it is | |

## 6. Red flags, verbatim as the family will read them

Change the wording here if it is wrong; the checklist below is quoted in full by the test suite, so an
edit here is an edit to the engine's own list.

- [ ] Fast, deep or laboured breathing
- [ ] Fruity or acetone-smelling breath
- [ ] Confusion, unusual drowsiness or difficulty waking
- [ ] Vomiting that will not stop, or inability to keep fluids down
- [ ] Blood ketones of 3.0 mmol/L or more
- [ ] Large urine ketones (3+ to 4+)
- [ ] Severe abdominal pain
- [ ] Signs of severe dehydration: sunken eyes, no urine for 8 hours, cold or mottled skin

## 7. Monitoring and fluids

| Question | Decision | Note |
| --- | --- | --- |
| Recheck intervals (60 minutes when ketones are high, 120 otherwise, 240 when everything is normal, 15 when glucose is low) are right | |
| Fluid volumes per hour and per sip are right for each age band | |
| A 3 a.m. reduced view that keeps every number is acceptable | |

## 8. Copy

- [ ] The English strings a parent reads have been read for clinical accuracy.
- [ ] "This is not a certified medical device" and "not clinically reviewed" survive on every screen.
- [ ] Nothing implies the app replaces the family's own sick-day plan.

## 9. Decision

- [ ] Approved
- [ ] Approved with conditions (list them):
- [ ] Rejected (reason):

| Role | Name | Decision | Date |
| --- | --- | --- | --- |
| Paediatric diabetes clinician | | | |
| Diabetes specialist nurse or educator | | | |
| Product owner | | | |
| Safety / quality reviewer | | | |

When the clinician signs, update the rule table version here and in `docs/clinical-review.md` in the same
commit, then move the reviewed question in `src/content/sources.json` to verified.
