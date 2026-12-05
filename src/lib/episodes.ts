import { doseDisposition, type Triage } from '../engine';
import type { LogEntry } from './storage';

export const EPISODE_GAP_HOURS = 12;

export interface Episode {
  id: string;
  start: string;
  end: string;
  entries: LogEntry[];
  count: number;
  maxKetone: number;
  totalGivenUnits: number;
  triageCounts: Record<Triage, number>;
}

function emptyTriageCounts(): Record<Triage, number> {
  return { stable: 0, caution: 0, urgent: 0, emergency: 0 };
}

/**
 * Groups checks into illness episodes. A new episode starts when the gap
 * between consecutive checks is greater than `gapHours`.
 */
export function groupEpisodes(logs: LogEntry[], gapHours = EPISODE_GAP_HOURS): Episode[] {
  if (logs.length === 0) return [];

  const sorted = [...logs].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const gapMs = gapHours * 60 * 60 * 1000;
  const episodes: Episode[] = [];
  let current: LogEntry[] = [];

  const flush = () => {
    if (current.length === 0) return;
    const newest = current[0];
    const oldest = current[current.length - 1];
    const triageCounts = emptyTriageCounts();
    let maxKetone = 0;
    let totalGivenUnits = 0;

    for (const entry of current) {
      triageCounts[entry.triage] += 1;
      maxKetone = Math.max(maxKetone, entry.ketoneMmol);
      // Prefer the caregiver's record; older entries without one fall back to
      // the generated "give" plan so historical totals do not disappear.
      const given =
        entry.doseGiven ?? (doseDisposition(entry.result.dose) === 'give');
      if (given) {
        totalGivenUnits += entry.result.dose.unitsHigh ?? 0;
      }
    }

    episodes.push({
      id: `episode-${oldest.createdAt}`,
      start: oldest.createdAt,
      end: newest.createdAt,
      entries: current,
      count: current.length,
      maxKetone,
      totalGivenUnits: Math.round(totalGivenUnits * 100) / 100,
      triageCounts,
    });
    current = [];
  };

  for (const entry of sorted) {
    if (current.length === 0) {
      current.push(entry);
      continue;
    }
    const previous = current[current.length - 1];
    const gap = new Date(previous.createdAt).getTime() - new Date(entry.createdAt).getTime();
    if (gap > gapMs) {
      flush();
    }
    current.push(entry);
  }
  flush();

  return episodes;
}
