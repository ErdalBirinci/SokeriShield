import { useMemo } from 'react';
import type { LogEntry } from '../lib/storage';
import { formatGlucose } from '../engine';
import type { GlucoseUnit } from '../engine';

const WIDTH = 760;
const HEIGHT = 220;
const PAD_X = 34;
const PAD_TOP = 22;
const PAD_BOTTOM = 30;
const MAX_GLUCOSE = 25;

export function GlucoseTrendChart({
  logs,
  unit,
}: {
  logs: LogEntry[];
  unit: GlucoseUnit;
}) {
  const ordered = useMemo(() => [...logs].reverse(), [logs]);
  const values = ordered.map((entry) => entry.glucoseMmol);

  if (ordered.length < 2) {
    return (
      <div className="chart-empty">
        <p>Add at least two checks to see a trend.</p>
        <a href="#/assess" className="text-link">
          Start a check
        </a>
      </div>
    );
  }

  const plotWidth = WIDTH - PAD_X * 2;
  const plotHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const xFor = (index: number) => PAD_X + (plotWidth * index) / (ordered.length - 1);
  const yFor = (value: number) =>
    PAD_TOP + plotHeight - (Math.min(value, MAX_GLUCOSE) / MAX_GLUCOSE) * plotHeight;

  const linePath = values
    .map((value, index) => `${index === 0 ? 'M' : 'L'} ${xFor(index).toFixed(1)} ${yFor(value).toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${xFor(ordered.length - 1).toFixed(1)} ${(PAD_TOP + plotHeight).toFixed(1)} L ${PAD_X} ${(PAD_TOP + plotHeight).toFixed(1)} Z`;

  const targetTop = yFor(10);
  const targetBottom = yFor(3.9);
  const latest = ordered[ordered.length - 1];

  return (
    <div className="trend-chart">
      <div className="chart-head">
        <div>
          <span className="chart-eyebrow">Glucose trend</span>
          <strong className="chart-latest">{formatGlucose(latest.glucoseMmol, unit)}</strong>
        </div>
        <div className="chart-legend">
          <span className="legend-item">
            <span className="legend-swatch legend-target" /> Target 3.9–10
          </span>
          <span className="legend-item">
            <span className="legend-swatch legend-line" /> Glucose
          </span>
        </div>
      </div>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="chart-svg"
        role="img"
        aria-label={`Glucose trend across ${ordered.length} checks. Latest ${formatGlucose(latest.glucoseMmol, unit)}.`}
      >
        <rect
          x={PAD_X}
          y={targetTop}
          width={plotWidth}
          height={Math.max(0, targetBottom - targetTop)}
          className="chart-target"
        />
        {[10, 15, 20].map((tick) => (
          <g key={tick}>
            <line
              x1={PAD_X}
              x2={WIDTH - PAD_X}
              y1={yFor(tick)}
              y2={yFor(tick)}
              className="chart-grid"
            />
            <text x={PAD_X - 8} y={yFor(tick) + 4} className="chart-axis" textAnchor="end">
              {tick}
            </text>
          </g>
        ))}
        <path d={areaPath} className="chart-area" />
        <path d={linePath} className="chart-line" />
        {values.map((value, index) => (
          <circle
            key={`${ordered[index].id}-dot`}
            cx={xFor(index)}
            cy={yFor(value)}
            r={4}
            className={`chart-dot dot-${ordered[index].triage}`}
          />
        ))}
        <text x={PAD_X} y={HEIGHT - 8} className="chart-axis">
          {new Date(ordered[0].createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
        </text>
        <text x={WIDTH - PAD_X} y={HEIGHT - 8} className="chart-axis" textAnchor="end">
          {new Date(latest.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
        </text>
      </svg>
    </div>
  );
}
