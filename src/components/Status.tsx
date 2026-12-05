import { useEffect, useState } from 'react';
import type { Triage } from '../engine';
import { formatCountdown, formatClock } from '../engine';
import { clearActiveCheck, loadActiveCheck, STORAGE_EVENT, type ActiveCheck } from '../lib/storage';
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

  useEffect(() => {
    const refresh = () => setActive(loadActiveCheck());
    refresh();
    window.addEventListener(STORAGE_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(STORAGE_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (!active) return null;

  const overdue = new Date(active.nextCheckAt).getTime() <= now.getTime();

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
