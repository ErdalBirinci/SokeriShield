export type BandTone = 'green' | 'amber' | 'red' | 'critical';

export interface ProtocolRow {
  band: string;
  range: string;
  urine: string;
  action: string;
  tone: BandTone;
}

export const PROTOCOL_TABLE: ProtocolRow[] = [
  {
    band: 'Normal',
    range: '< 0.6',
    urine: 'Negative or trace',
    action:
      'Continue basal insulin. If glucose is above target, give your usual correction dose. Recheck with the next glucose check.',
    tone: 'green',
  },
  {
    band: 'Slightly raised',
    range: '0.6 – 0.9',
    urine: 'Trace or small',
    action:
      'Give 5–10% of TDD (or 0.05–0.1 U/kg) as extra rapid-acting insulin. Offer fluids and carbohydrate if glucose is low. Recheck in 2 hours.',
    tone: 'green',
  },
  {
    band: 'Raised',
    range: '1.0 – 1.4',
    urine: 'Small or moderate',
    action:
      'Give 10% of TDD (or 0.1 U/kg), start fluids and recheck glucose and ketones in 2 hours.',
    tone: 'amber',
  },
  {
    band: 'High',
    range: '1.5 – 2.9',
    urine: 'Moderate or large',
    action:
      'Give 20% of TDD (or 0.2 U/kg), contact the diabetes team and recheck within 1–2 hours. On a pump, give the dose by pen and change the set.',
    tone: 'red',
  },
  {
    band: 'DKA risk',
    range: '≥ 3.0',
    urine: 'Large (3+ to 4+)',
    action: 'Emergency. Call emergency services. Do not try to manage this at home.',
    tone: 'critical',
  },
];

export const FAQS = [
  {
    q: 'Is SokeriShield medical advice?',
    a: 'No. It is educational decision support built on published sick-day guidance. It does not diagnose DKA, prescribe treatment, or know your child. Your diabetes team’s personal sick-day plan always takes precedence. In an emergency, call your local emergency number.',
  },
  {
    q: 'Does it work without a connection?',
    a: 'Yes. After the first visit the app, fonts and rule engine are cached by a service worker. There are no network calls, no accounts and no analytics. Airplane mode is a supported way to use it.',
  },
  {
    q: 'Where is my data stored?',
    a: 'Only in this browser’s local storage on this device. You can export a JSON copy or delete everything from Settings at any time. Nothing is uploaded.',
  },
  {
    q: 'Which guidelines is the rule engine based on?',
    a: 'The ISPAD 2022 sick-day management chapter, NHS/ACDC sick-day rules for children and young people, and NICE NG18. The exact bands and sources are listed in Learn and in each result’s “Why this plan” trace.',
  },
  {
    q: 'Why does it need weight or total daily dose?',
    a: 'Supplemental insulin is calculated as a percentage of TDD or as units per kilogram. Without one of those values the app will not invent a dose — it tells you to use your usual correction dose and contact your team.',
  },
  {
    q: 'Can I use it with an insulin pump?',
    a: 'Yes. Pump users get extra warnings: raised ketones are treated as possible site failure, correction insulin is given by pen, and the infusion set should be changed before relying on the pump again.',
  },
  {
    q: 'What happens when glucose is low?',
    a: 'Low glucose is handled before anything else. Correction insulin is blocked below 3.9 mmol/L, the plan switches to 15 g of fast carbohydrate and a 15-minute recheck, and it tells you to contact your team because illness plus hypoglycaemia needs review.',
  },
  {
    q: 'Blood or urine ketones — which should I use?',
    a: 'Blood ketones are preferred because they respond faster and are more precise. Urine ketones are supported with conservative equivalents, but the app flags that they can stay positive for hours after blood ketones have fallen.',
  },
  {
    q: 'Is it only for children?',
    a: 'The protocol is built around paediatric and adolescent guidance. Adults with type 1 diabetes can use it, but insulin sensitivity, targets and pump settings differ — follow your own team’s plan.',
  },
  {
    q: 'How current is the protocol?',
    a: 'Rule engine v1.1.0 was mapped to ISPAD 2022, NHS/ACDC sick-day rules and NICE NG18 in December 2026. That mapping is not independent clinical sign-off: review is still pending. The version is shown in Settings and on every printed summary.',
  },
];

export const SOURCES = [
  {
    label: 'ISPAD 2022 — Sick day management',
    detail:
      'Phelan H, Hanas R, Hofer SE, James S, et al. Sick day management in children and adolescents with diabetes. Pediatric Diabetes 2022;23(7):912–925.',
    href: 'https://doi.org/10.1111/pedi.13415',
  },
  {
    label: 'NHS / ACDC sick-day rules',
    detail:
      'Association of Children’s Diabetes Clinicians and BSPED sick-day rules for children and young people with type 1 diabetes, including ketone-based supplemental insulin tables.',
    href: 'https://www.ruh.nhs.uk/patients/patient_information/DIA006_Sick_Day_Management.pdf',
  },
  {
    label: 'NICE NG18',
    detail:
      'Diabetes (type 1 and type 2) in children and young people: diagnosis and management. National Institute for Health and Care Excellence.',
    href: 'https://www.nice.org.uk/guidance/ng18',
  },
  {
    label: '2025 sick-day guidance summary',
    detail:
      'Children with Diabetes. 2025 Sick Day Guidelines, summarising ISPAD monitoring targets and hydration advice.',
    href: 'https://childrenwithdiabetes.com/cwd-news/sick-day-guidelines-2025',
  },
];

export const SAFETY_LIMITS = [
  'Diagnose diabetic ketoacidosis or any other condition',
  'Replace your diabetes team’s personal sick-day plan',
  'Calculate a dose without a total daily dose or body weight',
  'Let a “normal” glucose reading hide raised ketones',
  'Send readings, names or device data anywhere',
];

export const PROTOCOL_NOTES = [
  'Blood ketones are preferred over urine ketones whenever a meter is available.',
  'Supplemental doses are additional to the usual mealtime bolus — never instead of it.',
  'Do not repeat a rapid-acting dose within 2 hours; the app blocks this and shows the earliest safe time.',
  'Basal or background insulin continues during illness, even when your child is not eating.',
];
