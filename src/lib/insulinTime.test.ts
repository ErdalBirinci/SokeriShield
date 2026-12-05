import { describe, expect, it } from 'vitest';
import { clockTimeNow, minutesSinceClock } from './insulinTime';

const NOW = new Date(2026, 0, 2, 14, 30, 0, 0);

describe('minutesSinceClock', () => {
  it('returns minutes since a time earlier today', () => {
    expect(minutesSinceClock('13:45', NOW)).toBe(45);
  });

  it('treats a later clock time as yesterday', () => {
    expect(minutesSinceClock('23:00', NOW)).toBe(930);
  });

  it('treats the current minute as zero and rounds partial minutes', () => {
    expect(minutesSinceClock('14:30', NOW)).toBe(0);
    expect(minutesSinceClock('14:29', NOW)).toBe(1);
  });

  it('rejects malformed and out-of-range times', () => {
    expect(minutesSinceClock('', NOW)).toBeNull();
    expect(minutesSinceClock('9:00', NOW)).toBeNull();
    expect(minutesSinceClock('24:00', NOW)).toBeNull();
    expect(minutesSinceClock('12:60', NOW)).toBeNull();
  });
});

describe('clockTimeNow', () => {
  it('formats local time as HH:mm', () => {
    expect(clockTimeNow(NOW)).toBe('14:30');
  });
});
