import type { ReplayReport } from '@whogotout/core';
import { formatElapsed } from '../lib/format';

function multipleAt(points: ReplayReport['market']['points'], elapsed: number): number {
  if (points.length === 0) return 1;
  let current = points[0]?.multiple ?? 1;
  for (const point of points) {
    if (point.elapsedSeconds > elapsed) break;
    current = point.multiple;
  }
  return current;
}

function formatMultiple(value: number): string {
  return `${Number.isInteger(value) ? value : value.toFixed(1)}×`;
}

export function PriceChart({ report, currentTime }: { report: ReplayReport; currentTime: number }) {
  const width = 900;
  const height = 270;
  const pad = { left: 58, right: 26, top: 22, bottom: 44 };
  const maxTime = report.cutoffSeconds;
  const values = report.market.points.map((point) => point.multiple);
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const spread = Math.max(maxValue - minValue, maxValue * 0.001, 0.001);
  const low = minValue - spread * 0.15;
  const high = maxValue + spread * 0.15;
  const x = (time: number) => pad.left + (time / maxTime) * (width - pad.left - pad.right);
  const y = (value: number) => pad.top + (1 - (value - low) / (high - low)) * (height - pad.top - pad.bottom);
  const polyline = report.market.points.map((point) => `${x(point.elapsedSeconds).toFixed(2)},${y(point.multiple).toFixed(2)}`).join(' ');
  const peak = report.market.points.reduce(
    (best, point) => (point.multiple > best.multiple ? point : best),
    report.market.points[0] ?? { elapsedSeconds: 0, multiple: 1 }
  );
  const nowMultiple = multipleAt(report.market.points, currentTime);
  const playheadX = x(Math.min(currentTime, maxTime));

  return (
    <figure className="price-card" aria-labelledby="price-title">
      <div className="chart-header">
        <div>
          <p className="eyebrow">Synthetic price path</p>
          <h2 id="price-title">Call high, then the fade</h2>
        </div>
        <div className="price-readout">
          <span>{formatMultiple(nowMultiple)}</span>
          <span className="muted">at {formatElapsed(currentTime)}</span>
        </div>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Synthetic token multiple replay. Current multiple ${formatMultiple(nowMultiple)} at ${formatElapsed(currentTime)}.`}>
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const yy = pad.top + ratio * (height - pad.top - pad.bottom);
          return <line key={ratio} className="grid-line" x1={pad.left} x2={width - pad.right} y1={yy} y2={yy} />;
        })}
        <polyline className="price-line" points={polyline} />
        <line className="playhead-line" x1={playheadX} x2={playheadX} y1={pad.top} y2={height - pad.bottom} />
        {peak ? (
          <g className="peak-marker">
            <circle cx={x(peak.elapsedSeconds)} cy={y(peak.multiple)} r="5" />
            <text x={x(peak.elapsedSeconds) + 9} y={y(peak.multiple) - 9}>high {formatMultiple(peak.multiple)}</text>
          </g>
        ) : null}
        <circle data-testid="price-playhead" className="playhead-dot" cx={playheadX} cy={y(nowMultiple)} r="6" />
        <text className="axis-label" x={pad.left} y={height - 12}>0:00:00</text>
        <text className="axis-label end" x={width - pad.right} y={height - 12}>{formatElapsed(maxTime)}</text>
      </svg>
      <figcaption className="chart-caption">Checkpoint multiples are linearly connected for orientation. The chart is contextual evidence, not trading advice.</figcaption>
    </figure>
  );
}
