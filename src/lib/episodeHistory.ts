import { doseDisposition, type KetoneType } from '../engine';
import { loadLastDose, loadLogs, type LogEntry } from './storage';

/** Must match `EPISODE_GAP_HOURS` so the pre-filled history follows the same episode. */
export const CURRENT_EPISODE_HOURS = 12;

export interface RecentEpisodeContext {
  previousKetoneMmol: number | null;
  previousAt: string | null;
  /** Set when the immediately preceding check used urine ketones, which cannot feed a trend. */
  urineKetoneSkippedAt: string | null;
  supplementalDosesGiven: number;
  lastConfirmedDoseAt: string | null;
  lastConfirmedDoseUnits: number | null;
}

function newestFirst(logs: LogEntry[]): LogEntry[] {
  return [...logs].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

function ketoneTypeOf(entry: LogEntry): KetoneType | null {
  const input = entry.result?.input;
  if (!input) return null;
  return input.ketoneType === 'urine' ? 'urine' : 'blood';
}

/**
 * Urine dipsticks are stored as conservative blood-ketone equivalents, so using
 * one as the "previous blood ketone" would compare two different measurements.
 * Only a stored blood-ketone reading can feed the trend.
 */
function bloodKetoneValue(entry: LogEntry): number | null {
  if (ketoneTypeOf(entry) !== 'blood') return null;
  const value = entry.result?.ketoneMmol;
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * Derives the last-check context used to pre-fill the assessment form:
 * the previous blood-ketone reading, how many supplemental doses were already
 * planned/given in this episode, and the last confirmed dose time.
 *
 * Only the immediately preceding check counts. If that check used urine
 * ketones, the previous-ketone field stays empty and the trend is unknown; an
 * older blood-ketone reading is never substituted for it.
 */
export function recentEpisodeContext(
  logs: LogEntry[] = loadLogs(),
  now: Date = new Date(),
): RecentEpisodeContext {
  const sorted = newestFirst(logs);
  const windowStart = now.getTime() - CURRENT_EPISODE_HOURS * 60 * 60 * 1000;
  const inEpisode = sorted.filter((entry) => new Date(entry.createdAt).getTime() >= windowStart);

  const previous = inEpisode[0] ?? null;
  const previousBlood = previous && bloodKetoneValue(previous) !== null ? previous : null;
  const urineKetoneSkippedAt =
    previous && ketoneTypeOf(previous) === 'urine' ? previous.createdAt : null;
  const previousKetoneMmol = previousBlood ? bloodKetoneValue(previousBlood) : null;

  const supplementalDosesGiven = inEpisode.reduce((total, entry) => {
    if (doseDisposition(entry.result.dose) !== 'give') return total;
    return entry.doseGiven === false ? total : total + 1;
  }, 0);

  const confirmed = inEpisode.find((entry) => entry.doseGiven === true);
  if (confirmed) {
    return {
      previousKetoneMmol,
      previousAt: previousBlood?.createdAt ?? null,
      urineKetoneSkippedAt,
      supplementalDosesGiven,
      lastConfirmedDoseAt: confirmed.createdAt,
      lastConfirmedDoseUnits: confirmed.result.dose.unitsHigh,
    };
  }

  const stored = loadLastDose();
  return {
    previousKetoneMmol,
    previousAt: previousBlood?.createdAt ?? null,
    urineKetoneSkippedAt,
    supplementalDosesGiven,
    lastConfirmedDoseAt: stored?.at ?? null,
    lastConfirmedDoseUnits: stored?.unitsHigh ?? null,
  };
}
