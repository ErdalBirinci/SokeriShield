import { doseDisposition } from '../engine';
import { loadLastDose, loadLogs, type LogEntry } from './storage';

/** Must match `EPISODE_GAP_HOURS` so the pre-filled history follows the same episode. */
export const CURRENT_EPISODE_HOURS = 12;

export interface RecentEpisodeContext {
  previousKetoneMmol: number | null;
  previousAt: string | null;
  supplementalDosesGiven: number;
  lastConfirmedDoseAt: string | null;
  lastConfirmedDoseUnits: number | null;
}

function newestFirst(logs: LogEntry[]): LogEntry[] {
  return [...logs].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

/**
 * Derives the last-check context used to pre-fill the assessment form:
 * the previous ketone reading, how many supplemental doses were already
 * planned/given in this episode, and the last confirmed dose time.
 */
export function recentEpisodeContext(
  logs: LogEntry[] = loadLogs(),
  now: Date = new Date(),
): RecentEpisodeContext {
  const sorted = newestFirst(logs);
  const windowStart = now.getTime() - CURRENT_EPISODE_HOURS * 60 * 60 * 1000;
  const inEpisode = sorted.filter((entry) => new Date(entry.createdAt).getTime() >= windowStart);

  const previous = inEpisode[0] ?? null;
  const supplementalDosesGiven = inEpisode.reduce((total, entry) => {
    if (doseDisposition(entry.result.dose) !== 'give') return total;
    return entry.doseGiven === false ? total : total + 1;
  }, 0);

  const confirmed = inEpisode.find((entry) => entry.doseGiven === true);
  if (confirmed) {
    return {
      previousKetoneMmol: previous ? previous.result.ketoneMmol : null,
      previousAt: previous?.createdAt ?? null,
      supplementalDosesGiven,
      lastConfirmedDoseAt: confirmed.createdAt,
      lastConfirmedDoseUnits: confirmed.result.dose.unitsHigh,
    };
  }

  const stored = loadLastDose();
  return {
    previousKetoneMmol: previous ? previous.result.ketoneMmol : null,
    previousAt: previous?.createdAt ?? null,
    supplementalDosesGiven,
    lastConfirmedDoseAt: stored?.at ?? null,
    lastConfirmedDoseUnits: stored?.unitsHigh ?? null,
  };
}
