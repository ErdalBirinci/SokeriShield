import type { ReactNode } from 'react';
import { Icon } from './Icon';

export function Field({
  label,
  htmlFor,
  hint,
  error,
  optional,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label className="field-label" htmlFor={htmlFor}>
        {label}
        {optional && <span className="field-optional">Optional</span>}
      </label>
      {children}
      {hint && !error && <p className="field-hint">{hint}</p>}
      {error && (
        <p className="field-error" role="alert">
          <Icon name="alert" size={14} /> {error}
        </p>
      )}
    </div>
  );
}

export function InputWithSuffix({
  id,
  value,
  onChange,
  suffix,
  placeholder,
  inputMode = 'decimal',
  invalid,
  min,
  max,
  step,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  suffix: string;
  placeholder?: string;
  inputMode?: 'decimal' | 'numeric';
  invalid?: boolean;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <div className={`input-shell ${invalid ? 'is-invalid' : ''}`}>
      <input
        id={id}
        className="input"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        inputMode={inputMode}
        type="number"
        min={min}
        max={max}
        step={step}
        aria-invalid={invalid || undefined}
      />
      <span className="input-suffix">{suffix}</span>
    </div>
  );
}

export interface ChoiceOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

export function ChoiceGroup<T extends string>({
  name,
  label,
  value,
  options,
  onChange,
  columns,
}: {
  name: string;
  label: string;
  value: T | null;
  options: ChoiceOption<T>[];
  onChange: (value: T) => void;
  columns?: 2 | 3 | 4 | 5;
}) {
  return (
    <div
      className={`choice-group ${columns ? `cols-${columns}` : ''}`}
      role="radiogroup"
      aria-label={label}
    >
      {options.map((option) => (
        <label
          key={option.value}
          className={`choice ${value === option.value ? 'is-selected' : ''}`}
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          <span className="choice-dot" aria-hidden="true" />
          <span className="choice-copy">
            <span className="choice-label">{option.label}</span>
            {option.hint && <span className="choice-hint">{option.hint}</span>}
          </span>
        </label>
      ))}
    </div>
  );
}

export function CheckRow({
  checked,
  onChange,
  label,
  hint,
  tone = 'default',
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  hint?: string;
  tone?: 'default' | 'danger';
}) {
  return (
    <label className={`check-row ${checked ? 'is-checked' : ''} ${tone === 'danger' ? 'is-danger' : ''}`}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="check-box" aria-hidden="true">
        <Icon name="check" size={13} strokeWidth={2.4} />
      </span>
      <span className="check-copy">
        <span className="check-label">{label}</span>
        {hint && <span className="check-hint">{hint}</span>}
      </span>
    </label>
  );
}

export function SwitchRow({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <label className={`switch-row ${checked ? 'is-on' : ''}`}>
      <span className="switch-copy">
        <span className="check-label">{label}</span>
        {hint && <span className="check-hint">{hint}</span>}
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="switch-track" aria-hidden="true">
        <span className="switch-thumb" />
      </span>
    </label>
  );
}
