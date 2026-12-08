import { useState } from "react";

export interface Bar {
  key: string;
  label: string;
  value: number;
  details: string[]; // tooltip lines
  muted?: boolean; // e.g. future / in-progress day
}

/**
 * Single-series bar chart (one hue, so no legend — the title names it).
 * Thin bars with rounded data-ends, recessive grid, hover/focus tooltip,
 * and a table view for screen readers and anyone who prefers numbers.
 */
export function BarChart({
  title,
  bars,
  max,
  target,
  unit = "",
  height = 180,
}: {
  title: string;
  bars: Bar[];
  max: number;
  target?: { value: number; label: string };
  unit?: string;
  height?: number;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const [table, setTable] = useState(false);
  const W = 100 / Math.max(1, bars.length);
  const top = Math.max(max, 1);
  const y = (v: number) => height - (Math.min(v, top) / top) * height;
  const active = bars.find((b) => b.key === hover);

  return (
    <figure className="chart">
      <figcaption className="row between">
        <span className="chart-title">{title}</span>
        <button className="link-btn small" onClick={() => setTable(!table)}>
          {table ? "Show chart" : "View as table"}
        </button>
      </figcaption>
      {table ? (
        <table className="data-table">
          <thead>
            <tr><th>Day</th><th>Value</th><th>Details</th></tr>
          </thead>
          <tbody>
            {bars.map((b) => (
              <tr key={b.key}>
                <td>{b.label}</td>
                <td>{b.value}{unit}</td>
                <td className="muted">{b.details.join(" · ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="chart-plot" style={{ height: height + 28 }}>
          <svg width="100%" height={height} viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden>
            {[0.25, 0.5, 0.75, 1].map((f) => (
              <line key={f} x1="0" x2="100" y1={y(top * f)} y2={y(top * f)} className="grid-line" vectorEffect="non-scaling-stroke" />
            ))}
            <line x1="0" x2="100" y1={height - 0.5} y2={height - 0.5} className="axis-line" vectorEffect="non-scaling-stroke" />
            {target && (
              <line x1="0" x2="100" y1={y(target.value)} y2={y(target.value)} className="target-line" vectorEffect="non-scaling-stroke" />
            )}
          </svg>
          <div className="bars" style={{ height }}>
            {bars.map((b) => {
              const h = (Math.min(b.value, top) / top) * height;
              return (
                <button
                  key={b.key}
                  className={`bar-hit ${b.muted ? "muted-bar" : ""} ${hover === b.key ? "is-active" : ""}`}
                  style={{ width: `${W}%` }}
                  onMouseEnter={() => setHover(b.key)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(b.key)}
                  onBlur={() => setHover(null)}
                  aria-label={`${b.label}: ${b.value}${unit}. ${b.details.join(". ")}`}
                >
                  <span className="bar" style={{ height: Math.max(h, b.value > 0 ? 3 : 0) }} />
                </button>
              );
            })}
          </div>
          <div className="bar-labels">
            {bars.map((b) => (
              <span key={b.key} style={{ width: `${W}%` }}>{b.label}</span>
            ))}
          </div>
          {target && (
            <span className="target-label" style={{ top: y(target.value) - 9 }}>{target.label}</span>
          )}
          {active && (
            <div
              className="chart-tip"
              style={{ left: `${(bars.indexOf(active) + 0.5) * W}%`, top: Math.max(0, y(active.value) - 8) }}
              role="tooltip"
            >
              <strong>{active.label}: {active.value}{unit}</strong>
              {active.details.map((d) => <span key={d}>{d}</span>)}
            </div>
          )}
        </div>
      )}
    </figure>
  );
}
