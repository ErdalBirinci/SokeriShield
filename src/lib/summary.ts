import {
  doseDisposition,
  formatClock,
  formatMinutes,
  formatRange,
  type AssessmentResult,
} from '../engine';
import { SOURCES_VERIFIED_AT } from '../content/protocol';

export function buildSummaryText(result: AssessmentResult): string {
  const disposition = doseDisposition(result.dose);
  const doseRange = formatRange(result.dose.unitsLow, result.dose.unitsHigh);
  const earliest = result.dose.earliestRepeatAt
    ? formatClock(result.dose.earliestRepeatAt)
    : null;

  const doseLine =
    disposition === 'give'
      ? `Supplemental insulin: ${doseRange} — GIVE ${result.dose.label}`
      : disposition === 'wait'
        ? `Supplemental insulin: DO NOT GIVE YET — planned ${doseRange}. ${
            result.dose.holdReason ?? ''
          }${earliest ? ` Earliest repeat: ${earliest}.` : ''}`
        : `Supplemental insulin: NO DOSE — ${result.dose.label}${
            result.dose.holdReason ? ` (${result.dose.holdReason})` : ''
          }`;

  const explanation = result.dose.explanation ?? [];
  const calculation =
    explanation.length > 0
      ? ['', 'How this dose was calculated:', ...explanation.map((line) => `- ${line}`)]
      : [];

  const confirmation = result.dose.requiresConfirmation
    ? ['', `Dose confirmation required: ${result.dose.confirmationReason ?? 'Confirm with your team.'}`]
    : [];

  const contacts: string[] = [];
  if (result.profile.emergencyNumber) contacts.push(`Emergency number: ${result.profile.emergencyNumber}`);
  if (result.profile.diabetesTeamPhone) contacts.push(`Diabetes team: ${result.profile.diabetesTeamPhone}`);

  const lines: string[] = [
    'SokeriShield — sick-day plan',
    new Date(result.createdAt).toLocaleString(),
    `Triage: ${result.triageLabel}`,
    `Glucose: ${result.glucoseDisplay}`,
    `${result.ketoneDisplay} — ${result.ketoneLabel}`,
    doseLine,
    ...calculation,
    ...confirmation,
    `Fluids: ${result.fluids.mlPerHourLow}–${result.fluids.mlPerHourHigh} mL/hour — ${result.fluids.label}`,
    `Recheck: glucose in ${formatMinutes(result.monitoring.glucoseMinutes)}, ketones in ${formatMinutes(
      result.monitoring.ketoneMinutes,
    )} (next at ${formatClock(result.monitoring.nextCheckAt)})`,
    ...(contacts.length > 0 ? ['', 'Contacts:', ...contacts.map((line) => `- ${line}`)] : []),
    '',
    'Action plan:',
    ...result.actions.map((action, index) => `${index + 1}. ${action.title} — ${action.detail}`),
    '',
    'Safety notes:',
    ...result.warnings.map((warning) => `- ${warning}`),
    '',
    'Red flags:',
    ...result.redFlags.map((flag) => `- ${flag}`),
    '',
    'Educational decision support only. Follow your diabetes team’s plan. In an emergency, call your local emergency number.',
    `Rule engine v${result.ruleVersion} · Sources checked ${SOURCES_VERIFIED_AT}`,
  ];

  return lines.join('\n');
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the legacy path.
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
