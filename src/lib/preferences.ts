const KEY = 'sokerishield.preferences.v1';

export const PREFERENCES_EVENT = 'sokerishield:preferences';

export interface Preferences {
  /** Show a local notification when a recheck becomes due, if the browser allows it. */
  recheckAlerts: boolean;
  /** Start every result in the reduced "3 a.m." layout. */
  focusMode: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = {
  recheckAlerts: true,
  focusMode: false,
};

function hasWindow(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function loadPreferences(): Preferences {
  if (!hasWindow()) return { ...DEFAULT_PREFERENCES };
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<Preferences>;
    return {
      recheckAlerts:
        typeof parsed.recheckAlerts === 'boolean'
          ? parsed.recheckAlerts
          : DEFAULT_PREFERENCES.recheckAlerts,
      focusMode:
        typeof parsed.focusMode === 'boolean' ? parsed.focusMode : DEFAULT_PREFERENCES.focusMode,
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(next: Preferences): boolean {
  if (!hasWindow()) return false;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(PREFERENCES_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function updatePreferences(patch: Partial<Preferences>): Preferences {
  const next = { ...loadPreferences(), ...patch };
  savePreferences(next);
  return next;
}
