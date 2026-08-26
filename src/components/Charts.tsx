import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { formatNumber } from "../lib/lab";
import type { ChartPoint } from "../types";

type SharedChartProps = {
  points: ChartPoint[];
  ariaLabel: string;
  compact?: boolean;
  selectedKey?: string;
  onSelect?: (point: ChartPoint, index: number) => void;
};

type PositionedPoint = ChartPoint & { index: number; x: number; y: number };

function activateFromKeyboard(event: KeyboardEvent<SVGElement>, action: () => void) {
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  action();
}

function ChartTooltip({ point, compact }: { point: PositionedPoint | null; compact?: boolean }) {
  if (!point) return null;
  return <div className="chart-tooltip" style={{ left: `${Math.min(91, Math.max(9, point.x / 7.2))}%`, top: `${Math.max(8, point.y / 2.6)}%` }} role="status">
    <b>{point.label}</b><strong>{formatNumber(point.value)}</strong>{point.detail && !compact && <small>{point.detail}</small>}
  </div>;
}

function AccessibleChartTable({ points, ariaLabel }: { points: ChartPoint[]; ariaLabel: string }) {
  return <table className="sr-only"><caption>{ariaLabel}</caption><thead><tr><th>Período</th><th>Cliques</th></tr></thead><tbody>{points.map((point) => <tr key={point.key}><th>{point.label}</th><td>{formatNumber(point.value)}</td></tr>)}</tbody></table>;
}

function useChartLayout(points: ChartPoint[], compact = false) {
  return useMemo(() => {
    const width = 720;
    const height = compact ? 190 : 260;
    const padding = { top: 20, right: 22, bottom: compact ? 30 : 38, left: compact ? 20 : 44 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;
    const maximum = Math.max(1, ...points.map((point) => point.value));
    const positioned = points.map((point, index) => ({
      ...point,
      index,
      x: padding.left + (points.length === 1 ? chartWidth / 2 : index / Math.max(1, points.length - 1) * chartWidth),
      y: padding.top + chartHeight - point.value / maximum * chartHeight
    }));
    return { width, height, padding, chartWidth, chartHeight, maximum, positioned };
  }, [compact, points]);
}

export function AreaLineChart({ points, ariaLabel, compact = false, selectedKey, onSelect }: SharedChartProps) {
  const gradientId = useId().replace(/:/g, "");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const layout = useChartLayout(points, compact);
  const linePath = layout.positioned.map((point, index) => `${index ? "L" : "M"} ${point.x} ${point.y}`).join(" ");
  const baseline = layout.padding.top + layout.chartHeight;
  const lastPoint = layout.positioned[layout.positioned.length - 1];
  const areaPath = layout.positioned.length ? `${linePath} L ${lastPoint.x} ${baseline} L ${layout.positioned[0].x} ${baseline} Z` : "";
  const peak = Math.max(0, ...points.map((point) => point.value));
  const activePoint = activeIndex === null ? null : layout.positioned[activeIndex] ?? null;
  return <div className={`svg-chart area-line-chart${compact ? " compact" : ""}`}>
    <svg viewBox={`0 0 ${layout.width} ${layout.height}`} role="img" aria-label={ariaLabel}>
      <defs><linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--chart-accent)" stopOpacity=".38" /><stop offset="1" stopColor="var(--chart-accent)" stopOpacity="0" /></linearGradient></defs>
      <g className="chart-gridlines">{[0, .25, .5, .75, 1].map((step) => { const y = layout.padding.top + layout.chartHeight * step; return <line key={step} x1={layout.padding.left} x2={layout.width - layout.padding.right} y1={y} y2={y} />; })}</g>
      {areaPath && <path className="chart-area" d={areaPath} fill={`url(#${gradientId})`} />}
      {linePath && <path className="chart-line" pathLength="1" d={linePath} />}
      <g>{layout.positioned.map((point) => {
        const selected = point.key === selectedKey;
        const record = point.value > 0 && point.value === peak;
        const choose = () => { setActiveIndex(point.index); onSelect?.(point, point.index); };
        return <g className={`${selected ? "selected " : ""}${record ? "record" : ""}`} key={point.key}>
          <circle className="chart-point-halo" cx={point.x} cy={point.y} r={selected || record ? 11 : 8} />
          <circle className="chart-point" cx={point.x} cy={point.y} r={selected || record ? 5.5 : 4} tabIndex={0} role={onSelect ? "button" : "img"} aria-label={`${point.label}: ${formatNumber(point.value)} cliques`} onMouseEnter={() => setActiveIndex(point.index)} onMouseLeave={() => setActiveIndex(null)} onFocus={() => setActiveIndex(point.index)} onBlur={() => setActiveIndex(null)} onClick={onSelect ? choose : undefined} onKeyDown={onSelect ? (event) => activateFromKeyboard(event, choose) : undefined} />
        </g>;
      })}</g>
      <g className="chart-axis-labels">{layout.positioned.map((point) => {
        const show = points.length <= 12 || point.index === 0 || point.index === points.length - 1 || point.index % Math.ceil(points.length / 7) === 0;
        return show ? <text x={point.x} y={layout.height - 10} textAnchor="middle" key={point.key}>{point.label}</text> : null;
      })}</g>
    </svg>
    <ChartTooltip point={activePoint} compact={compact} />
    <AccessibleChartTable points={points} ariaLabel={ariaLabel} />
  </div>;
}

export function BarChart({ points, ariaLabel, compact = false, selectedKey, onSelect }: SharedChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const layout = useChartLayout(points, compact);
  const gap = compact ? 6 : 8;
  const barWidth = Math.max(5, Math.min(36, layout.chartWidth / Math.max(1, points.length) - gap));
  const peak = Math.max(0, ...points.map((point) => point.value));
  const activePoint = activeIndex === null ? null : layout.positioned[activeIndex] ?? null;
  return <div className={`svg-chart bar-chart${compact ? " compact" : ""}`}>
    <svg viewBox={`0 0 ${layout.width} ${layout.height}`} role="img" aria-label={ariaLabel}>
      <g className="chart-gridlines">{[0, .25, .5, .75, 1].map((step) => { const y = layout.padding.top + layout.chartHeight * step; return <line key={step} x1={layout.padding.left} x2={layout.width - layout.padding.right} y1={y} y2={y} />; })}</g>
      <g>{layout.positioned.map((point) => {
        const barHeight = point.value ? Math.max(4, point.value / layout.maximum * layout.chartHeight) : 2;
        const y = layout.padding.top + layout.chartHeight - barHeight;
        const selected = point.key === selectedKey;
        const record = point.value > 0 && point.value === peak;
        const choose = () => { setActiveIndex(point.index); onSelect?.(point, point.index); };
        return <rect className={`chart-bar${selected ? " selected" : ""}${record ? " record" : ""}`} key={point.key} x={point.x - barWidth / 2} y={y} width={barWidth} height={barHeight} rx={Math.min(8, barWidth / 2)} tabIndex={0} role={onSelect ? "button" : "img"} aria-label={`${point.label}: ${formatNumber(point.value)} cliques`} onMouseEnter={() => setActiveIndex(point.index)} onMouseLeave={() => setActiveIndex(null)} onFocus={() => setActiveIndex(point.index)} onBlur={() => setActiveIndex(null)} onClick={onSelect ? choose : undefined} onKeyDown={onSelect ? (event) => activateFromKeyboard(event, choose) : undefined} />;
      })}</g>
      <g className="chart-axis-labels">{layout.positioned.map((point) => {
        const show = points.length <= 12 || point.index % Math.ceil(points.length / 8) === 0 || point.index === points.length - 1;
        return show ? <text x={point.x} y={layout.height - 10} textAnchor="middle" key={point.key}>{point.label}</text> : null;
      })}</g>
    </svg>
    <ChartTooltip point={activePoint} compact={compact} />
    <AccessibleChartTable points={points} ariaLabel={ariaLabel} />
  </div>;
}
