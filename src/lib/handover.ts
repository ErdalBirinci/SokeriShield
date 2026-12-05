import {
  RED_FLAGS,
  doseDisposition,
  formatClock,
  formatMinutes,
  formatNumber,
  formatRange,
  type Profile,
} from '../engine';
import { PROTOCOL_TABLE } from '../content/protocol';
import type { LogEntry } from './storage';

export interface HandoverContact {
  label: string;
  value: string;
}

export interface HandoverPlan {
  createdAt: string;
  triageLabel: string;
  headline: string;
  glucoseDisplay: string;
  ketoneDisplay: string;
  ketoneLabel: string;
  doseLine: string;
  nextCheck: string;
  recheck: string;
}

export interface HandoverSheet {
  generatedAt: string;
  profile: Profile;
  plan: HandoverPlan | null;
  contacts: HandoverContact[];
  hasContacts: boolean;
  text: string;
}

function localDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function describeDose(entry: LogEntry): string {
  const dose = entry.result.dose;
  const disposition = doseDisposition(dose);
  if (disposition === 'give') {
    return `Give ${formatRange(dose.unitsLow, dose.unitsHigh)} rapid-acting insulin (${dose.label}).`;
  }
  if (disposition === 'wait') {
    return `Do not give yet. Planned ${formatRange(dose.unitsLow, dose.unitsHigh)}. ${
      dose.holdReason ?? 'Wait for the 2-hour interval or team advice.'
    }`;
  }
  return `No supplemental dose from this reading. ${dose.holdReason ?? dose.label}`;
}

function buildLines(sheet: Omit<HandoverSheet, 'text'>): string[] {
  const { profile, plan, contacts } = sheet;
  const lines: string[] = [
    'SokeriShield — sick-day handover sheet',
    `Generated: ${localDateTime(sheet.generatedAt)}`,
    '',
    'For: ______________________________  (school, childminder or carer)',
    'Child: ____________________________  Class / year: ______________',
    '',
    'Insulin plan',
    `- Regimen: ${profile.regimen === 'pump' ? 'Insulin pump' : 'Multiple daily injections'}`,
    `- Total daily dose: ${profile.tddUnits !== null ? `${profile.tddUnits} U/day` : 'Not recorded'}`,
    `- Body weight: ${profile.weightKg !== null ? `${profile.weightKg} kg` : 'Not recorded'}`,
    `- Dose method: ${profile.doseBasis === 'tdd' ? 'Percentage of TDD' : 'Units per kg'}`,
    `- Insulin sensitivity factor: ${
      profile.isfMmolPerUnit !== null
        ? `${formatNumber(profile.isfMmolPerUnit, 2)} mmol/L per unit`
        : 'Not recorded'
    }`,
    '',
    'Contacts',
    ...(contacts.length > 0
      ? contacts.map((contact) => `- ${contact.label}: ${contact.value}`)
      : ['- Add the emergency number and diabetes team phone in SokeriShield Settings.']),
    '',
    'Ketone bands (blood ketones)',
    ...PROTOCOL_TABLE.map((row) => `- ${row.range} mmol/L — ${row.band}: ${row.action}`),
    '',
    'Hard rules',
    '- Never stop basal or background insulin during illness, even if the child is not eating.',
    '- Do not repeat rapid-acting insulin within 2 hours of the previous dose.',
    '- A supplemental dose is extra to the usual mealtime bolus, never instead of it.',
    '- On a pump with raised ketones, change the infusion set and give correction by pen.',
    '- Recheck glucose and ketones at the times in the current plan, or sooner if worse.',
    '',
    'Red flags — call emergency services',
    ...RED_FLAGS.map((flag) => `- ${flag}`),
  ];

  if (plan) {
    lines.push(
      '',
      `Last recorded plan (${localDateTime(plan.createdAt)})`,
      `- Triage: ${plan.triageLabel}`,
      `- Glucose: ${plan.glucoseDisplay}`,
      `- Ketones: ${plan.ketoneDisplay} — ${plan.ketoneLabel}`,
      `- Dose: ${plan.doseLine}`,
      `- Next check: ${plan.nextCheck}`,
      `- Recheck: ${plan.recheck}`,
    );
  } else {
    lines.push('', 'Last recorded plan: none on this device.');
  }

  lines.push(
    '',
    'Signature: ______________________  Date / time: ______________________',
    '',
    'Educational decision support only, not a medical device. It has not completed independent',
    'clinical review. The child’s written sick-day plan and diabetes team take precedence.',
  );

  return lines;
}

export function buildHandoverSheet(
  profile: Profile,
  logs: LogEntry[],
  now: Date = new Date(),
): HandoverSheet {
  const latest = logs[0] ?? null;
  const plan: HandoverPlan | null = latest
    ? {
        createdAt: latest.createdAt,
        triageLabel: latest.result.triageLabel,
        headline: latest.result.headline,
        glucoseDisplay: latest.result.glucoseDisplay,
        ketoneDisplay: latest.result.ketoneDisplay,
        ketoneLabel: latest.result.ketoneLabel,
        doseLine: describeDose(latest),
        nextCheck: formatClock(latest.result.monitoring.nextCheckAt),
        recheck: `glucose every ${formatMinutes(
          latest.result.monitoring.glucoseMinutes,
        )}, ketones every ${formatMinutes(latest.result.monitoring.ketoneMinutes)}`,
      }
    : null;

  const contacts: HandoverContact[] = [];
  if (profile.emergencyNumber) contacts.push({ label: 'Emergency', value: profile.emergencyNumber });
  if (profile.diabetesTeamPhone) contacts.push({ label: 'Diabetes team', value: profile.diabetesTeamPhone });

  const base = {
    generatedAt: now.toISOString(),
    profile,
    plan,
    contacts,
    hasContacts: contacts.length > 0,
  };

  return { ...base, text: buildLines(base).join('\n') };
}
