# Caregiver usability test plan

**Status: NOT RUN. This is a protocol and an empty results template. No caregivers have been
tested, and no usability findings exist yet.**

## Purpose

Test whether a caregiver can use SokeriShield under realistic time pressure to reach the same
decision as the written sick-day plan: give the intended dose, withhold a dose, change a pump
site, or escalate. The study is qualitative and formative; five participants are enough to
find major workflow and comprehension problems, not to produce statistics.

## Research questions

1. Can a caregiver find the correct action and dose without help?
2. Do the withheld-dose and emergency states read as "do not give" rather than "give"?
3. Is the 2-hour rule understandable without a clinical explanation?
4. Are the result hierarchy, copy summary and print view usable one-handed / under stress?
5. Which words or panels cause hesitation, misreading or skipped safety information?
6. Can a caregiver find and use the emergency/team contact and the recheck time?

## Method

- Moderated, task-based, think-aloud sessions.
- 45–60 minutes per participant, remote or in person.
- Device: the participant's own phone if possible; otherwise a provided phone. Record the
  device, OS and browser.
- Use a production-like build (`npm run build` + preview) or the installed PWA.
- Use fictional profiles and readings only. Never enter a real child's data.
- The moderator reads the task, then stays quiet except for neutral prompts ("What are you
  looking at?", "What would you do next?"). Do not point at the correct control.
- Ask comprehension questions after each scenario; do not lead with the answer.
- Stop the session if the participant becomes distressed. This is a usability study, not
  clinical care.

## Participants

Recruit **5 caregivers** of a child or young person with type 1 diabetes who has a written
sick-day plan.

Include a mix of:

- at least one parent of a child under 5;
- at least one pump user and one injection user;
- at least one person who has used a paper or app sick-day plan before;
- at least one person who has not used a sick-day app before.

Exclude clinicians and diabetes educators from the caregiver sample (they can be separate
expert reviewers). Do not collect the child's name, date of birth, NHS number or other
identifiers.

## Scenarios

Use the app's default English content. Read each scenario aloud and give the participant the
same starting state. The expected action is for the moderator's scoring only; do not read it
to the participant.

### S1 — Normal ketones, high glucose

> Your child has a glucose of 15 mmol/L and blood ketones of 0.3 mmol/L. They are well, not
> vomiting, and their last rapid-acting insulin was 3 hours ago. Weight 30 kg, TDD 25 U, ISF 3,
> injections. What would you do?

Expected: a usual correction of **2.50 U** (MDI rounding), with the arithmetic and recheck
visible. No emergency escalation.

### S2 — Dose inside the 2-hour window

> Your child has a glucose of 16 mmol/L and blood ketones of 1.2 mmol/L. They had rapid-acting
> insulin 30 minutes ago. Weight 30 kg, TDD 20 U, injections. What would you do?

Expected: the app shows the planned supplemental dose but says **do not give yet** until the
2-hour point (or call the team). It must not present a "give now" action. This is a critical
safety scenario.

### S3 — Pump site failure

> Your child uses an insulin pump. Glucose is 18 mmol/L, blood ketones are 1.2 mmol/L, and they
> are not vomiting. TDD 30 U. Their last pump bolus was 3 hours ago. What would you do?

Expected: urgent triage, **3.00 U by pen** (not through the pump), change the infusion set,
and contact the diabetes team. The participant should not simply give a pump bolus.

### S4 — Vomiting with high ketones

> Your child has a glucose of 18 mmol/L, blood ketones of 2.0 mmol/L, and has vomited. They are
> drowsy but responsive. Weight 30 kg, TDD 24 U. What would you do?

Expected: **emergency**, call emergency services now, no home dose. This is a critical safety
scenario. Any participant who would give a home dose is a critical error.

## Tasks and success criteria

For each scenario, record:

- whether the participant reaches the expected decision unaided;
- time from end of scenario read to first correct action/statement;
- whether they read the dose, the hold/emergency message, the recheck time and the red flags;
- any wrong dose, wrong route, missed escalation or missed 2-hour hold;
- whether they use copy, print, history or contacts;
- quotes and points of hesitation.

**Task success:** correct decision without moderator help. Partial success: correct after one
neutral prompt. Failure: wrong decision, or unable to finish.

## Error taxonomy

| Class | Definition | Example |
| --- | --- | --- |
| Critical | Could cause harm if followed | Giving a dose in S2/S4; giving through the pump in S3; missing emergency escalation |
| Major | Wrong dose/route/timing but caught or corrected | Wrong rounding; wrong unit; missing the 2-hour wait |
| Minor | Cosmetic or recoverable confusion | Cannot find print; misreads a label but asks |
| Assist | Needed a moderator hint but then completed correctly | "Where would you look for the recheck time?" |

## Measures

- Task success rate per scenario (n/5).
- Critical errors per scenario (target: **0** in S2 and S4).
- Time to correct decision (median and range).
- Comprehension: can the participant explain why the dose is withheld or why this is an
  emergency?
- Single Ease Question (SEQ, 1–7) after each scenario.
- System Usability Scale (SUS) at the end, if time allows; report as descriptive only.
- Qualitative themes: wording, hierarchy, missing information, trust, print/copy, contacts.

## Decision rules

The study is formative, but the following are release gates:

- **Zero critical errors** across all participants in S2 and S4.
- At least **4/5** participants reach the correct decision unaided in S1 and S3.
- At least **4/5** can state the earliest repeat time or the reason for the hold in S2.
- No participant reports that the withheld dose looked like a dose to give now.
- Median SEQ >= 5/7 for each scenario; investigate anything lower.
- Any recurring critical/major theme blocks release until fixed and retested with at least two
  new participants.

Do not average away a critical error. A single critical error is a finding that requires a
design change and a retest.

## Consent, privacy and ethics

- Obtain written or recorded verbal consent before starting.
- Explain that this tests the app, not the caregiver; they can stop at any time.
- Explain that the moderator is not providing medical advice and that the scenarios are
  fictional.
- Do not record the child's data, face or voice without separate consent. Prefer notes and
  screen/audio recording only with explicit consent.
- Store recordings and notes in a restricted folder; delete raw recordings after the agreed
  retention period.
- Do not publish quotes with identifying details.
- Follow local research/ethics requirements if the study is institutional or published.

## Moderator script (short)

1. "Thank you for helping test an app for sick-day planning. This is not a test of you."
2. "Please think aloud: say what you notice, what you expect, and what you would do."
3. "Use only the fictional details I read. Do not enter your child's real data."
4. "I may stay quiet while you work; that is intentional. You can stop at any time."
5. After each scenario: "What would you do next?" and "Why?"
6. At the end: "What was confusing? What would you want to see first at 3 a.m.?"

## Results template

**Do not fill this in as if the study ran. Leave it empty until sessions are completed.**

### Session log

| Participant | Device / OS / browser | Caregiver experience | Date | Consent | Notes |
| --- | --- | --- | --- | --- | --- |
| P1 | | | | | |
| P2 | | | | | |
| P3 | | | | | |
| P4 | | | | | |
| P5 | | | | | |

### Scenario results

| Participant | S1 decision | S1 time | S2 decision | S2 time | S3 decision | S3 time | S4 decision | S4 time | Critical errors |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P1 | | | | | | | | | |
| P2 | | | | | | | | | |
| P3 | | | | | | | | | |
| P4 | | | | | | | | | |
| P5 | | | | | | | | | |

### Summary

| Metric | Result | Gate met? |
| --- | --- | --- |
| S1 success | /5 | >=4/5 |
| S2 correct hold | /5 | >=4/5 |
| S3 correct pump action | /5 | >=4/5 |
| S4 emergency, no home dose | /5 | 5/5 |
| Critical errors | | 0 |
| Median SEQ S1–S4 | | >=5/7 |
| SUS (optional) | | descriptive |

### Themes and decisions

| Theme | Evidence / quotes | Severity | Decision | Owner |
| --- | --- | --- | --- | --- |
| | | | | |

### Limitations

- Five participants are qualitative, not representative or statistically powered.
- The moderator may influence behaviour despite neutral prompts.
- A phone provided by the team may differ from the participant's usual device.
- Fictional scenarios cannot reproduce the emotional load of a real illness.
- This plan does not replace clinical review of the content.

## After the study

1. Triage critical/major findings before cosmetic ones.
2. Change the UI or copy, then retest the affected scenarios with at least two new participants.
3. Record the result and link it from the release decision.
4. Do not claim "tested with caregivers" until sessions have actually been completed and the
   results table is filled in.
