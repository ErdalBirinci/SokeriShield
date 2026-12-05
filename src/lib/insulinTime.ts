/** Minutes since a local HH:mm time. A time later than now is treated as yesterday. */
export function minutesSinceClock(time: string, now: Date = new Date()): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(time.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;

  const doseAt = new Date(now);
  doseAt.setHours(hours, minutes, 0, 0);
  let difference = (now.getTime() - doseAt.getTime()) / 60000;
  if (difference < -1) difference += 24 * 60;
  if (difference < 0) difference = 0;
  return Math.min(1440, Math.round(difference));
}

export function clockTimeNow(now: Date = new Date()): string {
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}
