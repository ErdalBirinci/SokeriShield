import type { AgeBand, FluidPlan } from './types';
import { roundTo, clamp } from './units';

/**
 * Holliday–Segar hourly maintenance: 4 mL/kg/h for the first 10 kg,
 * 2 mL/kg/h for the next 10 kg, and 1 mL/kg/h above 20 kg.
 */
export function maintenanceMlPerHour(weightKg: number): number {
  if (!Number.isFinite(weightKg) || weightKg <= 0) return 0;
  if (weightKg <= 10) return 4 * weightKg;
  if (weightKg <= 20) return 40 + 2 * (weightKg - 10);
  return 60 + (weightKg - 20);
}

export function buildFluidPlan(
  glucoseMmol: number,
  weightKg: number | null,
  ageBand: AgeBand,
): FluidPlan {
  const maintenance = weightKg ? maintenanceMlPerHour(weightKg) : null;

  let low: number;
  let high: number;

  if (maintenance !== null && maintenance > 0) {
    low = Math.max(100, roundTo(maintenance, 10));
    high = Math.max(150, roundTo(maintenance * 1.5, 10));
  } else {
    low = 100;
    high = 200;
  }

  const highCap = ageBand === 'adult' ? 500 : 250;
  high = clamp(high, low + 50, highCap);
  low = Math.min(low, high - 50);

  const sipLow = 10;
  const sipHigh = 20;

  let label: string;
  let note: string;

  if (glucoseMmol < 4.5) {
    label = 'Sugar-containing fluids';
    note =
      'Glucose is low. Use fluids that contain sugar (juice, milk, or a sugary drink) and treat the low glucose first. Small sips every 10 minutes.';
  } else if (glucoseMmol <= 10) {
    label = 'Sugar-free fluids, plus carbohydrate if eating';
    note =
      'Glucose is in target. Sip water or sugar-free fluids; if your child is not eating, include carbohydrate-containing fluids to prevent starvation ketones.';
  } else {
    label = 'Sugar-free fluids';
    note =
      'Glucose is high. Use water or sugar-free fluids. Avoid sugary drinks unless glucose falls below 4.5 mmol/L.';
  }

  return {
    mlPerHourLow: low,
    mlPerHourHigh: high,
    sipMlLow: sipLow,
    sipMlHigh: sipHigh,
    sipEveryMinutes: 10,
    label,
    note,
  };
}
