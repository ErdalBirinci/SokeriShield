import { useMemo, useState } from 'react';
import {
  doseDisposition,
  formatClock,
  formatGlucose,
  formatMinutes,
  formatNumber,
  formatRange,
  formatUnits,
} from '../engine';
import { GlucoseTrendChart } from '../components/TrendChart';
import { Icon } from '../components/Icon';
import { TriageBadge } from '../components/Status';
import {
  deleteLog,
  formatLogDate,
  loadLogs,
  loadProfile,
  type LogEntry,
} from '../lib/storage';
import { groupEpisodes } from '../lib/episodes';
import { buildClinicianSummary } from '../lib/clinicianSummary';

type Filter = 'all' | 'escalated';

function isEscalated(entry: LogEntry): boolean {
  return entry.triage === 'urgent' || entry.triage === 'emergency';
}

function doseSummary(entry: LogEntry): { label: string; caption: string } {
  const disposition = doseDisposition(entry.result.dose);
  if (disposition === 'give') {
    return { label: formatUnits(entry.result.dose.unitsHigh), caption: 'supplemental' };
  }
  if (disposition === 'wait') {
    return { label: 'Withheld', caption: 'do not repeat yet' };
  }
  return { label: 'No dose', caption: 'not indicated' };
}

export function Log() {
  const [logs, setLogs] = useState<LogEntry[]>(() => loadLogs());
  const [filter, setFilter] = useState<Filter>('all');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const unit = useMemo(() => loadProfile().glucoseUnit, []);

  const allEpisodes = useMemo(() => groupEpisodes(logs), [logs]);
  const episodes = useMemo(() => {
    const visible = filter === 'all' ? logs : logs.filter(isEscalated);
    return groupEpisodes(visible);
  }, [logs, filter]);

  const escalated = logs.filter(isEscalated).length;
  const latest = logs[0];

  const handleDelete = (id: string) => {
    if (confirmId !== id) {
      setConfirmId(id);
      return;
    }
    setLogs(deleteLog(id));
    setConfirmId(null);
  };

  const downloadClinicianSummary = () => {
    const summary = buildClinicianSummary(logs);
    if (!summary) return;
    const blob = new Blob([summary.text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = summary.filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="app-page log-page">
      <div className="page-head page-head-row">
        <div>
          <span className="eyebrow">History</span>
          <h1>Check history</h1>
          <p>Every plan is stored only on this device. Use the trend to see where the illness is heading.</p>
        </div>
        <a href="#/assess" className="btn btn-primary btn-small">
          <Icon name="plus" size={16} /> New check
        </a>
      </div>

      {logs.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon">
            <Icon name="history" size={30} />
          </span>
          <h2>No checks yet</h2>
          <p>
            Your first sick-day check will appear here with its readings, dose and recheck time.
            Nothing is uploaded.
          </p>
          <a href="#/assess" className="btn btn-primary">
            Start a sick-day check <Icon name="arrowRight" size={17} />
          </a>
        </div>
      ) : (
        <>
          <div className="stat-cards">
            <div className="stat-card">
              <span>Checks recorded</span>
              <strong>{logs.length}</strong>
              <small>{latest ? `Latest ${formatLogDate(latest.createdAt)}` : ''}</small>
            </div>
            <div className="stat-card">
              <span>Illness episodes</span>
              <strong>{allEpisodes.length}</strong>
              <small>Grouped by a 12-hour gap</small>
            </div>
            <div className="stat-card">
              <span>Escalated plans</span>
              <strong>{escalated}</strong>
              <small>Urgent or emergency</small>
            </div>
            <div className="stat-card">
              <span>Latest ketones</span>
              <strong>{latest ? formatNumber(latest.ketoneMmol, 1) : '—'}</strong>
              <small>{latest?.ketoneLabel}</small>
            </div>
          </div>

          <section className="panel chart-panel">
            <GlucoseTrendChart logs={logs} unit={unit} />
          </section>

          <div className="list-head">
            <h2>All checks</h2>
            <div className="list-head-actions">
              <button
                type="button"
                className="btn btn-secondary btn-small"
                onClick={downloadClinicianSummary}
              >
                <Icon name="download" size={16} /> Clinician summary (latest episode)
              </button>
              <a href="#/handover" className="btn btn-secondary btn-small">
                <Icon name="printer" size={16} /> School / carer handover
              </a>
              <div className="filter-group" role="group" aria-label="Filter checks">
                <button
                  type="button"
                  className={filter === 'all' ? 'is-active' : ''}
                  onClick={() => setFilter('all')}
                  aria-pressed={filter === 'all'}
                >
                  All
                </button>
                <button
                  type="button"
                  className={filter === 'escalated' ? 'is-active' : ''}
                  onClick={() => setFilter('escalated')}
                  aria-pressed={filter === 'escalated'}
                >
                  Escalated
                </button>
              </div>
            </div>
          </div>

          {episodes.length === 0 ? (
            <div className="panel list-empty">
              <p>No escalated checks. Every recorded plan was managed at home.</p>
            </div>
          ) : (
            episodes.map((episode, episodeIndex) => {
              const episodeEscalated = episode.triageCounts.urgent + episode.triageCounts.emergency;
              return (
                <section key={episode.id} className="episode-group" aria-label={`Illness episode ${episodeIndex + 1}`}>
                  <div className="episode-head">
                    <span className="eyebrow">Episode {episodes.length - episodeIndex}</span>
                    <h2>
                      {formatLogDate(episode.start)} — {formatLogDate(episode.end)}
                    </h2>
                    <p>
                      {episode.count} check{episode.count === 1 ? '' : 's'} · Highest ketone{' '}
                      {formatNumber(episode.maxKetone, 1)} mmol/L ·{' '}
                      {episode.totalGivenUnits > 0
                        ? `${formatUnits(episode.totalGivenUnits)} in give plans`
                        : 'No supplemental insulin in plans'}{' '}
                      · {episodeEscalated} escalated
                    </p>
                  </div>

                  <div className="log-list">
                    {episode.entries.map((entry) => {
                      const dose = doseSummary(entry);
                      const disposition = doseDisposition(entry.result.dose);
                      return (
                        <article key={entry.id} className={`log-item log-${entry.triage}`}>
                          <div className="log-main">
                            <TriageBadge triage={entry.triage} />
                            <div className="log-reading">
                              <strong>{formatGlucose(entry.glucoseMmol, unit)}</strong>
                              <span>
                                {entry.ketoneLabel} · {formatNumber(entry.ketoneMmol, 1)} mmol/L
                              </span>
                            </div>
                            <div className={`log-dose log-dose-${disposition}`}>
                              <strong>{dose.label}</strong>
                              <span>{dose.caption}</span>
                              {entry.doseGiven === true && (
                                <span className="log-record is-given">Recorded given</span>
                              )}
                              {entry.doseGiven === false && (
                                <span className="log-record is-not-given">Recorded not given</span>
                              )}
                            </div>
                            <time className="log-time" dateTime={entry.createdAt}>
                              {formatLogDate(entry.createdAt)}
                            </time>
                            <button
                              type="button"
                              className={`icon-button log-delete ${confirmId === entry.id ? 'is-confirm' : ''}`}
                              onClick={() => handleDelete(entry.id)}
                              aria-label={confirmId === entry.id ? 'Confirm delete check' : 'Delete check'}
                              onBlur={() => setConfirmId(null)}
                            >
                              <Icon name={confirmId === entry.id ? 'check' : 'trash'} size={16} />
                            </button>
                          </div>
                          <details className="log-details">
                            <summary>
                              <span>View plan</span>
                              <Icon name="chevronDown" size={16} />
                            </summary>
                            <div className="log-detail-body">
                              <p className="log-summary">{entry.result.summary}</p>
                              {disposition === 'wait' && entry.result.dose.holdReason && (
                                <p className="log-withheld">
                                  <Icon name="alert" size={15} /> {entry.result.dose.holdReason}
                                </p>
                              )}
                              <dl className="log-facts">
                                <div>
                                  <dt>Dose</dt>
                                  <dd>
                                    {disposition === 'give' &&
                                      formatRange(
                                        entry.result.dose.unitsLow,
                                        entry.result.dose.unitsHigh,
                                      )}
                                    {disposition === 'wait' &&
                                      `Withheld — planned ${formatRange(
                                        entry.result.dose.unitsLow,
                                        entry.result.dose.unitsHigh,
                                      )}`}
                                    {disposition === 'none' && entry.result.dose.label}
                                  </dd>
                                </div>
                                <div>
                                  <dt>Fluids</dt>
                                  <dd>
                                    {entry.result.fluids.mlPerHourLow}–{entry.result.fluids.mlPerHourHigh} mL/h
                                  </dd>
                                </div>
                                <div>
                                  <dt>Next check</dt>
                                  <dd>
                                    {formatClock(entry.result.monitoring.nextCheckAt)} ·{' '}
                                    {formatMinutes(entry.result.monitoring.glucoseMinutes)} glucose /{' '}
                                    {formatMinutes(entry.result.monitoring.ketoneMinutes)} ketones
                                  </dd>
                                </div>
                                <div>
                                  <dt>Rule</dt>
                                  <dd>v{entry.result.ruleVersion}</dd>
                                </div>
                              </dl>
                              {(entry.result.dose.explanation?.length ?? 0) > 0 && (
                                <p className="log-calculation">
                                  <strong>Calculation:</strong>{' '}
                                  {entry.result.dose.explanation.join(' ')}
                                </p>
                              )}
                              <ul className="log-actions">
                                {entry.result.actions.slice(0, 4).map((action) => (
                                  <li key={action.id}>
                                    <Icon
                                      name={action.tone === 'critical' ? 'alert' : 'check'}
                                      size={14}
                                    />
                                    {action.title}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </details>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })
          )}
        </>
      )}
    </div>
  );
}
