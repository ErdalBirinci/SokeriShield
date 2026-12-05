import type { AgeBand, DoseBasis, Regimen } from '../engine';

export interface ProfileOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

export const AGE_OPTIONS: ProfileOption<AgeBand>[] = [
  { value: 'under5', label: 'Under 5' },
  { value: 'child', label: '5–11' },
  { value: 'teen', label: '12–17' },
  { value: 'adult', label: 'Adult' },
];

export const REGIMEN_OPTIONS: ProfileOption<Regimen>[] = [
  { value: 'mdi', label: 'Injections', hint: 'Basal + rapid-acting pen' },
  { value: 'pump', label: 'Insulin pump', hint: 'Site-failure checks apply' },
];

export const DOSE_BASIS_OPTIONS: ProfileOption<DoseBasis>[] = [
  { value: 'tdd', label: 'Percentage of TDD', hint: '5–20% by ketone band' },
  { value: 'weight', label: 'Units per kg', hint: '0.05–0.2 U/kg' },
];
