import type { ReplayReport } from '@whogotout/core';
import { formatElapsed, scoped } from '../lib/format';
import { useMediaQuery } from '../lib/useMediaQuery';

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

export function PriceChart({ report, currentTime, scope }: { report: ReplayReport; currentTime: number; scope?: string }) {
  const titleId = scoped('price-title', scope);
  // A phone gets a taller, narrower drawing so the axis labels stay readable.
  const narrow = useMediaQuery('(max-width: 640px)');
  const width = narrow ? 420 : 900;
  const height = narrow ? 280 : 300;
  const pad = narrow ? { left: 50, right: 16, top: 22, bottom: 40 } : { left: 58, right: 26, top: 22, bottom: 44 };
  const maxTime = report.cutoffSeconds;
  const values = report.market.points.map((point) => point.multiple);
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const spread = Math.max(maxValue - minValue, maxValue * 0.001, 0.001);
  const low = Math.max(0, minValue - spread * 0.15);
  const high = maxValue + spread * 0.15;
  const x = (time: number) => pad.left + (time / maxTime) * (width - pad.left - pad.right);
  const y = (value: number) => pad.top + (1 - (value - low) / (high - low)) * (height - pad.top - pad.bottom);
  const polyline = report.market.points.map((point) => `${x(point.elapsedSeconds).toFixed(2)},${y(point.multiple).toFixed(2)}`).join(' ');
  const baseline = height - pad.bottom;
  const areaPath = report.market.points.length > 0
    ? `M ${x(report.market.points[0]?.elapsedSeconds ?? 0).toFixed(2)} ${baseline.toFixed(2)} L ${report.market.points.map((point) => `${x(point.elapsedSeconds).toFixed(2)} ${y(point.multiple).toFixed(2)}`).join(' L ')} L ${x(report.market.points[report.market.points.length - 1]?.elapsedSeconds ?? 0).toFixed(2)} ${baseline.toFixed(2)} Z`
    : '';
  const gridValue = (ratio: number) => high - ratio * (high - low);
  const costY = 1 >= low && 1 <= high ? y(1) : null;
  const peak = report.market.points.reduce(
    (best, point) => (point.multiple > best.multiple ? point : best),
    report.market.points[0] ?? { elapsedSeconds: 0, multiple: 1 }
  );
  const nowMultiple = multipleAt(report.market.points, currentTime);
  const playheadX = x(Math.min(currentTime, maxTime));

  return (
    <figure className="price-card" aria-labelledby={titleId}>
      <div className="chart-header">
        <div>
          <p className="overline">Synthetic price path · multiple of call price</p>
          <h2 id={titleId}>Call high, then the fade</h2>
        </div>
        <p className="price-readout">
          <span className="readout-value">{formatMultiple(nowMultiple)}</span>
          <span className="readout-meta">at {formatElapsed(currentTime)}</span>
        </p>
      </div>
      <svg className="price-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Synthetic token multiple replay. Current multiple ${formatMultiple(nowMultiple)} at ${formatElapsed(currentTime)}.`}>
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const yy = pad.top + ratio * (height - pad.top - pad.bottom);
          return (
            <g key={ratio}>
              <line className="grid-line" x1={pad.left} x2={width - pad.right} y1={yy} y2={yy} />
              <text className="axis-label axis-y" x={pad.left - 9} y={yy + 4}>{formatMultiple(gridValue(ratio))}</text>
            </g>
          );
        })}
        {costY !== null ? (
          <g className="cost-reference">
            <line x1={pad.left} x2={width - pad.right} y1={costY} y2={costY} />
            <text x={width - pad.right} y={costY - 6}>1× cost</text>
          </g>
        ) : null}
        {areaPath ? <path className="price-area" d={areaPath} /> : null}
        <polyline className="price-line" points={polyline} />
        <line className="playhead-line" x1={playheadX} x2={playheadX} y1={pad.top} y2={height - pad.bottom} />
        {peak ? (
          <g className="peak-marker">
            <circle cx={x(peak.elapsedSeconds)} cy={y(peak.multiple)} r="5" />
            <text x={x(peak.elapsedSeconds) + 9} y={y(peak.multiple) - 9}>high {formatMultiple(peak.multiple)}</text>
          </g>
        ) : null}
        <circle data-testid={scoped('price-playhead', scope)} className="playhead-dot" cx={playheadX} cy={y(nowMultiple)} r="6" />
        <text className="axis-label" x={pad.left} y={height - 12}>0:00:00</text>
        <text className="axis-label end" x={width - pad.right} y={height - 12}>{formatElapsed(maxTime)}</text>
      </svg>
      <figcaption className="chart-caption">Checkpoint multiples are linearly connected for orientation. The chart is contextual evidence, not trading advice.</figcaption>
    </figure>
  );
}
