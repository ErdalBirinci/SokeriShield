import { useEffect, useRef, useState } from 'react';
import type { Triage } from '../engine';
import { formatCountdown, formatClock } from '../engine';
import { clearActiveCheck, loadActiveCheck, STORAGE_EVENT, type ActiveCheck } from '../lib/storage';
import { PREFERENCES_EVENT, loadPreferences } from '../lib/preferences';
import { Icon } from './Icon';

const TRIAGE_LABELS: Record<Triage, string> = {
  stable: 'Stable',
  caution: 'Caution',
  urgent: 'Urgent',
  emergency: 'Emergency',
};

export function TriageBadge({ triage, label }: { triage: Triage; label?: string }) {
  return (
    <span className={`badge badge-${triage}`}>
      <span className="badge-dot" aria-hidden="true" />
      {label ?? TRIAGE_LABELS[triage]}
    </span>
  );
}

export function RecheckBanner() {
  const [active, setActive] = useState<ActiveCheck | null>(() => loadActiveCheck());
  const [now, setNow] = useState(() => new Date());
  const [alertsEnabled, setAlertsEnabled] = useState(() => loadPreferences().recheckAlerts);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  );
  const alertedFor = useRef<string | null>(null);

  useEffect(() => {
    const refresh = () => setActive(loadActiveCheck());
    refresh();
    const refreshPreferences = () => setAlertsEnabled(loadPreferences().recheckAlerts);
    window.addEventListener(STORAGE_EVENT, refresh);
    window.addEventListener('storage', refresh);
    window.addEventListener(PREFERENCES_EVENT, refreshPreferences);
    window.addEventListener('storage', refreshPreferences);
    return () => {
      window.removeEventListener(STORAGE_EVENT, refresh);
      window.removeEventListener('storage', refresh);
      window.removeEventListener(PREFERENCES_EVENT, refreshPreferences);
      window.removeEventListener('storage', refreshPreferences);
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const overdue = active ? new Date(active.nextCheckAt).getTime() <= now.getTime() : false;

  // A local, best-effort alarm: one notification per active check. It uses the
  // browser Notification API only, never a push service or network request.
  useEffect(() => {
    if (!active || !overdue) {
      alertedFor.current = null;
      return;
    }
    if (!alertsEnabled || permission !== 'granted' || alertedFor.current === active.id) return;
    try {
      new Notification('SokeriShield — recheck due', {
        body: `Glucose and ketone check was due at ${formatClock(active.nextCheckAt)}.`,
        tag: `sokeri-${active.id}`,
      });
      alertedFor.current = active.id;
    } catch {
      // Some browsers block page-created notifications; the banner still shows.
    }
  }, [active, overdue, alertsEnabled, permission]);

  if (!active) return null;

  const enableAlarm = async () => {
    if (typeof Notification === 'undefined') return;
    try {
      setPermission(await Notification.requestPermission());
    } catch {
      setPermission('denied');
    }
  };

  return (
    <div className={`recheck-bar tone-${active.triage} ${overdue ? 'is-due' : ''}`} role="status">
      <div className="container recheck-inner">
        <span className="recheck-icon">
          <Icon name={overdue ? 'alert' : 'clock'} size={17} />
        </span>
        <span className="recheck-text">
          {overdue ? 'Recheck due' : 'Next check in'}
          <strong>{formatCountdown(active.nextCheckAt, now)}</strong>
          <span className="recheck-meta">
            due {formatClock(active.nextCheckAt)} · {active.ketoneLabel.toLowerCase()}
          </span>
        </span>
        <div className="recheck-actions">
          {alertsEnabled && permission === 'default' && (
            <button type="button" className="btn btn-small btn-secondary" onClick={() => void enableAlarm()}>
              Enable alarm
            </button>
          )}
          <a href="#/assess" className="btn btn-small btn-primary">
            Check now
          </a>
          <button
            type="button"
            className="icon-button"
            aria-label="Dismiss recheck reminder"
            onClick={() => {
              clearActiveCheck();
              setActive(null);
            }}
          >
            <Icon name="x" size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
