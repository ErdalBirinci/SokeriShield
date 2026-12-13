import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_PROFILE,
  RULE_VERSION,
  mgdlToMmol,
  type GlucoseUnit,
  type KetoneType,
  type Profile,
} from '../engine';
import { ChoiceGroup, Field, InputWithSuffix, SwitchRow } from '../components/Form';
import { AGE_OPTIONS, DOSE_BASIS_OPTIONS, REGIMEN_OPTIONS } from '../content/profile';
import { convertIsfText, isfTextFor, parseDecimal } from '../lib/profile';
import { Icon } from '../components/Icon';
import { useOnline } from '../components/Shell';
import {
  LOG_LIMIT,
  clearAllData,
  exportData,
  formatLogDate,
  getStorageEstimate,
  importData,
  loadLogs,
  loadProfile,
  requestPersistentStorage,
  saveProfile,
} from '../lib/storage';
import {
  buildDiagnosticsText,
  describeIntentionalChange,
  getAppDiagnostics,
  runEngineSelfTest,
  type AppDiagnostics,
  type SelfTestResult,
} from '../lib/diagnostics';
import { loadPreferences, updatePreferences, type Preferences } from '../lib/preferences';
import { SOURCES_VERIFIED_AT, sourcesAreStale } from '../content/protocol';
import { copyText } from '../lib/summary';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface Status {
  tone: 'success' | 'error';
  text: string;
}

const PHONE_PATTERN = /^[0-9+()\- ]*$/;

function isValidPhone(value: string): boolean {
  return value.length <= 30 && PHONE_PATTERN.test(value);
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** exponent;
  return `${value >= 10 || exponent === 0 ? Math.round(value) : value.toFixed(1)} ${units[exponent]}`;
}

export function Settings() {
  const initialProfile = useMemo(() => loadProfile(), []);
  const [ageBand, setAgeBand] = useState(initialProfile.ageBand);
  const [regimen, setRegimen] = useState(initialProfile.regimen);
  const [doseBasis, setDoseBasis] = useState(initialProfile.doseBasis);
  const [glucoseUnit, setGlucoseUnit] = useState(initialProfile.glucoseUnit);
  const [ketoneType, setKetoneType] = useState(initialProfile.ketoneType);
  const [weightText, setWeightText] = useState(
    initialProfile.weightKg ? String(initialProfile.weightKg) : '',
  );
  const [tddText, setTddText] = useState(initialProfile.tddUnits ? String(initialProfile.tddUnits) : '');
  const [isfText, setIsfText] = useState(() => isfTextFor(initialProfile));
  const [emergencyNumber, setEmergencyNumber] = useState(initialProfile.emergencyNumber);
  const [teamPhone, setTeamPhone] = useState(initialProfile.diabetesTeamPhone);
  const [status, setStatus] = useState<Status | null>(null);
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [persistenceStatus, setPersistenceStatus] = useState<Status | null>(null);
  const [checkingStorage, setCheckingStorage] = useState(false);
  const [logCount, setLogCount] = useState(() => loadLogs().length);
  const [confirmClear, setConfirmClear] = useState(false);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [importMessage, setImportMessage] = useState<Status | null>(null);
  const [importRepairs, setImportRepairs] = useState<string[]>([]);
  const [prefs, setPrefs] = useState<Preferences>(() => loadPreferences());
  const [diagnostics, setDiagnostics] = useState<AppDiagnostics>(() => getAppDiagnostics());
  const [selfTest, setSelfTest] = useState<SelfTestResult | null>(null);
  const [diagMessage, setDiagMessage] = useState<Status | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const online = useOnline();

  const standalone = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(display-mode: standalone)').matches;
  }, []);

  const refreshStorageInfo = async () => {
    const estimate = await getStorageEstimate();
    setStorage(estimate);
    if (typeof navigator !== 'undefined' && navigator.storage?.persisted) {
      try {
        setPersisted(await navigator.storage.persisted());
      } catch {
        setPersisted(null);
      }
    } else {
      setPersisted(null);
    }
  };

  useEffect(() => {
    void refreshStorageInfo();
  }, []);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const applyToForm = (next: Profile) => {
    setAgeBand(next.ageBand);
    setRegimen(next.regimen);
    setDoseBasis(next.doseBasis);
    setGlucoseUnit(next.glucoseUnit);
    setKetoneType(next.ketoneType);
    setWeightText(next.weightKg ? String(next.weightKg) : '');
    setTddText(next.tddUnits ? String(next.tddUnits) : '');
    setIsfText(isfTextFor(next));
    setEmergencyNumber(next.emergencyNumber);
    setTeamPhone(next.diabetesTeamPhone);
  };

  const changeUnit = (unit: GlucoseUnit) => {
    if (unit === glucoseUnit) return;
    setIsfText(convertIsfText(isfText, unit));
    setGlucoseUnit(unit);
  };

  const save = () => {
    const weight = parseDecimal(weightText);
    if (weightText.trim() && (weight === null || weight < 2 || weight > 250)) {
      setStatus({ tone: 'error', text: 'Weight must be between 2 and 250 kg.' });
      return;
    }
    const tdd = parseDecimal(tddText);
    if (tddText.trim() && (tdd === null || tdd < 1 || tdd > 300)) {
      setStatus({ tone: 'error', text: 'Total daily dose must be between 1 and 300 units.' });
      return;
    }
    const isf = parseDecimal(isfText);
    if (isfText.trim() && (isf === null || isf <= 0)) {
      setStatus({ tone: 'error', text: 'Enter a positive insulin sensitivity factor.' });
      return;
    }
    const emergency = emergencyNumber.trim();
    if (!isValidPhone(emergency)) {
      setStatus({
        tone: 'error',
        text: 'Emergency number can contain only digits, spaces, +, -, and parentheses (maximum 30 characters).',
      });
      return;
    }
    const team = teamPhone.trim();
    if (!isValidPhone(team)) {
      setStatus({
        tone: 'error',
        text: 'Diabetes team phone can contain only digits, spaces, +, -, and parentheses (maximum 30 characters).',
      });
      return;
    }

    const next: Profile = {
      ...loadProfile(),
      ageBand,
      regimen,
      doseBasis,
      glucoseUnit,
      ketoneType,
      weightKg: weight,
      tddUnits: tdd,
      isfMmolPerUnit: isf === null ? null : glucoseUnit === 'mgdl' ? mgdlToMmol(isf) : isf,
      emergencyNumber: emergency,
      diabetesTeamPhone: team,
    };
    const ok = saveProfile(next);
    setStatus({
      tone: ok ? 'success' : 'error',
      text: ok ? 'Saved. New checks will use this plan.' : 'Could not save — browser storage is unavailable.',
    });
  };

  const exportPlan = () => {
    const blob = new Blob([exportData()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `sokerishield-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const outcome = importData(text);
    setImportMessage({
      tone: outcome.ok ? 'success' : 'error',
      text: outcome.message,
    });
    setImportRepairs(outcome.repairs ?? []);
    if (outcome.ok) {
      applyToForm(loadProfile());
      setLogCount(loadLogs().length);
      setDiagnostics(getAppDiagnostics());
      setStatus(null);
    }
  };

  const setPreference = (patch: Partial<Preferences>) => setPrefs(updatePreferences(patch));

  const refreshDiagnostics = () => {
    setDiagnostics(getAppDiagnostics());
    setDiagMessage({ tone: 'success', text: 'Diagnostics refreshed from this device.' });
  };

  const handleSelfTest = () => {
    const result = runEngineSelfTest();
    setSelfTest(result);
    setDiagnostics(getAppDiagnostics());
    setDiagMessage({
      tone: result.failures.length === 0 ? 'success' : 'error',
      text:
        result.failures.length === 0
          ? `Self-test passed: ${result.passed}/${result.total} golden cases.`
          : `Self-test failed: ${result.failures.length} of ${result.total} cases.`,
    });
  };

  const copyDiagnostics = async () => {
    const ok = await copyText(buildDiagnosticsText(getAppDiagnostics(), selfTest));
    setDiagMessage({
      tone: ok ? 'success' : 'error',
      text: ok
        ? 'Diagnostics copied. It contains counts and status flags, not readings or personal details.'
        : 'Could not copy diagnostics in this browser.',
    });
  };

  const clearData = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    clearAllData();
    applyToForm(DEFAULT_PROFILE);
    setLogCount(0);
    setConfirmClear(false);
    setStatus({ tone: 'success', text: 'All local data deleted from this browser.' });
  };

  const install = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === 'accepted') {
      setInstalled(true);
      setInstallEvent(null);
    }
  };

  const requestPersistence = async () => {
    setCheckingStorage(true);
    const ok = await requestPersistentStorage();
    setPersistenceStatus({
      tone: ok ? 'success' : 'error',
      text: ok
        ? 'Persistent storage granted. The browser is less likely to evict your checks.'
        : 'The browser did not grant persistent storage. Export a JSON backup regularly.',
    });
    await refreshStorageInfo();
    setCheckingStorage(false);
  };

  return (
    <div className="app-page settings-page">
      <div className="page-head">
        <span className="eyebrow">Settings</span>
        <h1>Your plan, your device.</h1>
        <p>
          These values size every supplemental dose. Keep them current — an out-of-date TDD is a
          safety risk.
        </p>
      </div>

      <div className="settings-grid">
        <div className="settings-main">
          <section className="panel settings-card">
            <div className="panel-head">
              <div>
                <span className="panel-kicker">Insulin profile</span>
                <h2>Dosing inputs</h2>
              </div>
              <span className="panel-icon is-brand">
                <Icon name="settings" size={22} />
              </span>
            </div>

            <Field label="Age group">
              <ChoiceGroup
                name="settings-age"
                label="Age group"
                value={ageBand}
                onChange={setAgeBand}
                columns={4}
                options={AGE_OPTIONS}
              />
            </Field>

            <div className="field-row">
              <Field label="Weight" htmlFor="settings-weight" optional>
                <InputWithSuffix
                  id="settings-weight"
                  value={weightText}
                  onChange={setWeightText}
                  suffix="kg"
                  placeholder="e.g. 32"
                  min={2}
                  max={250}
                />
              </Field>
              <Field label="Total daily dose" htmlFor="settings-tdd" optional>
                <InputWithSuffix
                  id="settings-tdd"
                  value={tddText}
                  onChange={setTddText}
                  suffix="U/day"
                  placeholder="e.g. 24"
                  min={1}
                  max={300}
                />
              </Field>
            </div>

            <Field
              label="Insulin sensitivity factor"
              htmlFor="settings-isf"
              optional
              hint={`${glucoseUnit === 'mgdl' ? 'mg/dL' : 'mmol/L'} lowered by 1 unit of rapid-acting insulin.`}
            >
              <InputWithSuffix
                id="settings-isf"
                value={isfText}
                onChange={setIsfText}
                suffix={glucoseUnit === 'mgdl' ? 'mg/dL per U' : 'mmol/L per U'}
                placeholder={glucoseUnit === 'mgdl' ? 'e.g. 54' : 'e.g. 3'}
                min={0.1}
                step={0.1}
              />
            </Field>

            <Field label="Insulin regimen">
              <ChoiceGroup
                name="settings-regimen"
                label="Insulin regimen"
                value={regimen}
                onChange={setRegimen}
                columns={2}
                options={REGIMEN_OPTIONS}
              />
            </Field>

            <Field label="Dose calculation method">
              <ChoiceGroup
                name="settings-basis"
                label="Dose calculation method"
                value={doseBasis}
                onChange={setDoseBasis}
                columns={2}
                options={DOSE_BASIS_OPTIONS}
              />
            </Field>

            <div className="field-row">
              <Field label="Glucose units">
                <ChoiceGroup
                  name="settings-unit"
                  label="Glucose units"
                  value={glucoseUnit}
                  onChange={changeUnit}
                  columns={2}
                  options={[
                    { value: 'mmol', label: 'mmol/L' },
                    { value: 'mgdl', label: 'mg/dL' },
                  ]}
                />
              </Field>
              <Field label="Default ketone measurement">
                <ChoiceGroup
                  name="settings-ketone"
                  label="Default ketone measurement"
                  value={ketoneType}
                  onChange={(value: KetoneType) => setKetoneType(value)}
                  columns={2}
                  options={[
                    { value: 'blood', label: 'Blood' },
                    { value: 'urine', label: 'Urine' },
                  ]}
                />
              </Field>
            </div>

            <div className="field-row">
              <Field
                label="Local emergency number"
                htmlFor="settings-emergency"
                optional
                hint="Shown on emergency actions and printed plans."
              >
                <input
                  id="settings-emergency"
                  className="input"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  maxLength={30}
                  value={emergencyNumber}
                  onChange={(event) => setEmergencyNumber(event.target.value)}
                  placeholder="e.g. 112"
                />
              </Field>
              <Field
                label="Diabetes team phone"
                htmlFor="settings-team-phone"
                optional
                hint="Adds a one-tap call link to team actions."
              >
                <input
                  id="settings-team-phone"
                  className="input"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  maxLength={30}
                  value={teamPhone}
                  onChange={(event) => setTeamPhone(event.target.value)}
                  placeholder="e.g. +44 20 7946 0100"
                />
              </Field>
            </div>
            <p className="panel-note">
              Contacts stay on this device and are included in JSON exports. Leave either blank if
              you do not want them shown.
            </p>

            {status && (
              <p className={`settings-status is-${status.tone}`} role="status">
                <Icon name={status.tone === 'success' ? 'check' : 'alert'} size={16} /> {status.text}
              </p>
            )}

            <div className="settings-actions">
              <button type="button" className="btn btn-primary" onClick={save}>
                <Icon name="check" size={17} /> Save profile
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  applyToForm(DEFAULT_PROFILE);
                  setStatus(null);
                }}
              >
                Reset form
              </button>
            </div>
          </section>

          <section className="panel settings-card">
            <div className="panel-head">
              <div>
                <span className="panel-kicker">Data</span>
                <h2>Export, import, delete</h2>
              </div>
              <span className="panel-icon is-blue">
                <Icon name="download" size={22} />
              </span>
            </div>
            <p className="panel-note">
              {logCount} check{logCount === 1 ? '' : 's'} stored in this browser. Nothing is uploaded.
              Only the latest {LOG_LIMIT} checks are kept, so export regularly. Exports include your
              profile, emergency contacts and stored check history.
            </p>
            <div className="data-actions">
              <button type="button" className="btn btn-secondary" onClick={exportPlan}>
                <Icon name="download" size={17} /> Export JSON
              </button>
              <a href="#/handover" className="btn btn-secondary">
                <Icon name="printer" size={17} /> School / carer handover
              </a>
              <button type="button" className="btn btn-secondary" onClick={() => fileInput.current?.click()}>
                <Icon name="upload" size={17} /> Import backup
              </button>
              <input
                ref={fileInput}
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={(event) => {
                  void handleImport(event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
              <button
                type="button"
                className={`btn ${confirmClear ? 'btn-danger' : 'btn-secondary'}`}
                onClick={clearData}
                onBlur={() => setConfirmClear(false)}
              >
                <Icon name="trash" size={17} />
                {confirmClear ? 'Confirm delete all' : 'Delete all data'}
              </button>
            </div>
            {importMessage && (
              <p className={`settings-status is-${importMessage.tone}`} role="status">
                <Icon name={importMessage.tone === 'success' ? 'check' : 'alert'} size={16} />{' '}
                {importMessage.text}
              </p>
            )}
            {importMessage?.tone === 'success' && importRepairs.length > 0 && (
              <div className="import-repairs">
                <strong>Values adjusted during import</strong>
                <ul>
                  {importRepairs.map((repair) => (
                    <li key={repair}>{repair}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="panel settings-card">
            <div className="panel-head">
              <div>
                <span className="panel-kicker">Storage</span>
                <h2>Data protection</h2>
              </div>
              <span className="panel-icon is-amber">
                <Icon name="shield" size={22} />
              </span>
            </div>
            <dl className="about-list">
              <div>
                <dt>Used</dt>
                <dd>
                  {storage ? formatBytes(storage.usage) : 'Not available'}
                  {storage && storage.quota > 0
                    ? ` · ${Math.min(100, Math.round((storage.usage / storage.quota) * 100))}%`
                    : ''}
                </dd>
              </div>
              <div>
                <dt>Browser quota</dt>
                <dd>{storage ? formatBytes(storage.quota) : 'Not available'}</dd>
              </div>
              <div>
                <dt>Persistent storage</dt>
                <dd>{persisted === null ? 'Not available' : persisted ? 'On' : 'Off'}</dd>
              </div>
            </dl>
            <p className="panel-note">
              Only the latest {LOG_LIMIT} checks are kept on this device. Export a JSON backup before
              changing devices or clearing browser data. Nothing is uploaded.
            </p>
            {persistenceStatus && (
              <p className={`settings-status is-${persistenceStatus.tone}`} role="status" aria-live="polite">
                <Icon name={persistenceStatus.tone === 'success' ? 'check' : 'alert'} size={16} />{' '}
                {persistenceStatus.text}
              </p>
            )}
            <div className="data-actions">
              <button
                type="button"
                className="btn btn-secondary btn-small"
                onClick={() => void requestPersistence()}
                disabled={checkingStorage || persisted === true}
              >
                <Icon name={persisted ? 'check' : 'shield'} size={16} />
                {persisted ? 'Storage protected' : checkingStorage ? 'Requesting…' : 'Protect local data'}
              </button>
            </div>
          </section>

          <section className="panel settings-card">
            <div className="panel-head">
              <div>
                <span className="panel-kicker">Diagnostics</span>
                <h2>Check this device</h2>
              </div>
              <span className="panel-icon is-blue">
                <Icon name="activity" size={22} />
              </span>
            </div>
            <dl className="about-list">
              <div>
                <dt>Storage</dt>
                <dd>{diagnostics.storageAvailable ? 'Available' : 'Unavailable'}</dd>
              </div>
              <div>
                <dt>Checks stored</dt>
                <dd>
                  {diagnostics.logCount} of {diagnostics.logLimit}
                </dd>
              </div>
              <div>
                <dt>Check-count baseline</dt>
                <dd>{diagnostics.watermark}</dd>
              </div>
              <div>
                <dt>Possible data loss</dt>
                <dd>
                  {diagnostics.possibleLoss > 0
                    ? `${diagnostics.possibleLoss} check${diagnostics.possibleLoss === 1 ? '' : 's'} missing`
                    : 'None detected'}
                </dd>
              </div>
              <div>
                <dt>Last deliberate delete/restore</dt>
                <dd>{describeIntentionalChange(diagnostics)}</dd>
              </div>
              <div>
                <dt>Last local write</dt>
                <dd>{diagnostics.lastSavedAt ? formatLogDate(diagnostics.lastSavedAt) : 'Not recorded'}</dd>
              </div>
              <div>
                <dt>Service worker</dt>
                <dd>{diagnostics.serviceWorker ?? 'Not supported'}</dd>
              </div>
              <div>
                <dt>Corrupted keys</dt>
                <dd>{diagnostics.corrupted.length > 0 ? diagnostics.corrupted.join(', ') : 'None'}</dd>
              </div>
              <div>
                <dt>Rule engine</dt>
                <dd>v{diagnostics.ruleVersion}</dd>
              </div>
            </dl>
            {diagnostics.corrupted.length > 0 && (
              <p className="settings-status is-error" role="alert">
                <Icon name="alert" size={16} /> A stored value is corrupted. Export what loads, then
                re-import a known-good backup; do not clear data until you have done that.
              </p>
            )}
            {selfTest && (
              <div className="self-test-result" role="status">
                <strong>
                  Engine self-test: {selfTest.passed}/{selfTest.total} golden cases passed
                </strong>
                {selfTest.failures.length > 0 && (
                  <ul>
                    {selfTest.failures.map((failure) => (
                      <li key={failure.id}>
                        {failure.id} — {failure.title}: {failure.failures.join('; ')}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {diagMessage && (
              <p className={`settings-status is-${diagMessage.tone}`} role="status">
                <Icon name={diagMessage.tone === 'success' ? 'check' : 'alert'} size={16} />{' '}
                {diagMessage.text}
              </p>
            )}
            <div className="data-actions">
              <button type="button" className="btn btn-secondary btn-small" onClick={refreshDiagnostics}>
                <Icon name="refresh" size={16} /> Refresh
              </button>
              <button type="button" className="btn btn-secondary btn-small" onClick={handleSelfTest}>
                <Icon name="shieldCheck" size={16} /> Run self-test
              </button>
              <button type="button" className="btn btn-secondary btn-small" onClick={() => void copyDiagnostics()}>
                <Icon name="copy" size={16} /> Copy diagnostics
              </button>
            </div>
            <p className="panel-note">
              Diagnostics stay on this device. The copied text contains counts and status flags only —
              no glucose, ketone or contact details.
            </p>
          </section>
        </div>

        <div className="settings-side">
          <section className="panel settings-card">
            <div className="panel-head">
              <div>
                <span className="panel-kicker">App</span>
                <h2>Install & offline</h2>
              </div>
              <span className="panel-icon is-brand">
                <Icon name="wifiOff" size={22} />
              </span>
            </div>
            <div className="app-status">
              <span className={`status-dot ${online ? 'is-online' : 'is-offline'}`} />
              {online ? 'Online — the app is still fully local' : 'Offline — the full protocol is available'}
            </div>
            {standalone || installed ? (
              <p className="install-note">
                <Icon name="check" size={16} /> Installed. Launch SokeriShield from your home screen
                and it will work without a connection.
              </p>
            ) : installEvent ? (
              <button type="button" className="btn btn-primary btn-small" onClick={install}>
                <Icon name="download" size={16} /> Install SokeriShield
              </button>
            ) : (
              <p className="install-note">
                <Icon name="info" size={16} /> Use your browser menu and choose “Add to Home Screen” to
                install the app. On iPhone, use Share → Add to Home Screen.
              </p>
            )}
            <p className="panel-note">
              The first visit caches the app, fonts and rule engine. After that, no network is needed.
            </p>
          </section>

          <section className="panel settings-card">
            <div className="panel-head">
              <div>
                <span className="panel-kicker">Reminders</span>
                <h2>Recheck alarm and focus</h2>
              </div>
              <span className="panel-icon is-amber">
                <Icon name="clock" size={22} />
              </span>
            </div>
            <div className="preference-list">
              <SwitchRow
                checked={prefs.recheckAlerts}
                onChange={(checked) => setPreference({ recheckAlerts: checked })}
                label="Recheck alarm"
                hint="When a recheck is due, ask the browser to show a local notification. No push service is used."
              />
              <SwitchRow
                checked={prefs.focusMode}
                onChange={(checked) => setPreference({ focusMode: checked })}
                label="Start results in Night view"
                hint="Large, dim screen for night checks: shows the dose, the next check and the safety essentials only. You can switch back on any result."
              />
            </div>
            <p className="panel-note">
              The alarm is best effort. Browsers may block notifications, and a closed tab cannot alert
              you — keep the recheck time visible on the result screen.
            </p>
          </section>

          <section className="panel settings-card">
            <div className="panel-head">
              <div>
                <span className="panel-kicker">About</span>
                <h2>Version & scope</h2>
              </div>
              <span className="panel-icon is-amber">
                <Icon name="shield" size={22} />
              </span>
            </div>
            <dl className="about-list">
              <div>
                <dt>Rule engine</dt>
                <dd>v{RULE_VERSION}</dd>
              </div>
              <div>
                <dt>Clinical review</dt>
                <dd>Not completed</dd>
              </div>
              <div>
                <dt>Guidance</dt>
                <dd>ISPAD 2022 · NHS/ACDC · NICE NG18</dd>
              </div>
              <div>
                <dt>Sources verified</dt>
                <dd>{SOURCES_VERIFIED_AT}</dd>
              </div>
              <div>
                <dt>Scope</dt>
                <dd>Type 1 diabetes sick-day support</dd>
              </div>
            </dl>
            {sourcesAreStale() && (
              <p className="settings-status is-error" role="alert">
                <Icon name="alert" size={16} /> The source check is older than its review window.
                Re-check the guidance before relying on this plan.
              </p>
            )}
            <p className="panel-note">
              Educational decision support only. Not a regulated medical device and not affiliated
              with ISPAD, the NHS or NICE.
            </p>
            <a
              href="https://doi.org/10.1111/pedi.13415"
              target="_blank"
              rel="noreferrer"
              className="text-link"
            >
              Read the ISPAD source <Icon name="arrowRight" size={15} />
            </a>
          </section>
        </div>
      </div>
    </div>
  );
}
