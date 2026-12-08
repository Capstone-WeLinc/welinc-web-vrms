import { useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts';
import type { AnalyticsBucket, AnalyticsSeriesPoint, NumberKey } from '@/lib/api/analyticsApi';
import {
  axisTicks,
  formatAxisTick,
  formatBreakdownValue,
  formatBucketHeading,
  formatBucketTick,
  NUMBER_META,
  tooFewText,
  tooFewTrendText,
} from '../lib/numbers';

interface TrendChartProps {
  numberKey: NumberKey;
  bucket: AnalyticsBucket;
  series: AnalyticsSeriesPoint[];
}

interface TrendRow {
  index: number;
  tick: string;
  heading: string;
  value: number | null;
  previous: number | null;
  sample: number;
  previousSample: number;
}

interface DotRenderProps {
  cx?: number;
  cy?: number;
  index?: number;
  value?: number | null;
}

function pointSummary(numberKey: NumberKey, row: TrendRow): string {
  const current = row.value === null ? tooFewText(numberKey) : formatBreakdownValue(numberKey, row.value);
  if (row.previousSample === 0 && row.previous === null) {
    return `${row.heading}: ${current}`;
  }
  const before = row.previous === null ? tooFewText(numberKey) : formatBreakdownValue(numberKey, row.previous);
  return `${row.heading}: ${current}, Before: ${before}`;
}

export function TrendChart({ numberKey, bucket, series }: TrendChartProps) {
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const meta = NUMBER_META[numberKey];

  const rows: TrendRow[] = series.map((point, index) => ({
    index,
    tick: formatBucketTick(point.from, bucket),
    heading: formatBucketHeading(point.from, point.to, bucket),
    value: point.value,
    previous: point.previous,
    sample: point.sample,
    previousSample: point.previousSample,
  }));

  const drawable = rows.filter((r) => r.value !== null);
  const hasPreviousLine = rows.filter((r) => r.previous !== null).length >= 2;

  let lastDrawableIndex = -1;
  for (let i = rows.length - 1; i >= 0; i--) {
    if (rows[i].value !== null) {
      lastDrawableIndex = i;
      break;
    }
  }

  const srTable = (
    <table className="sr-only">
      <caption>{meta.label} trend</caption>
      <thead>
        <tr>
          <th scope="col">Period</th>
          <th scope="col">{meta.label}</th>
          <th scope="col">Period before</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.index}>
            <th scope="row">{row.heading}</th>
            <td>{row.value === null ? tooFewText(numberKey) : formatBreakdownValue(numberKey, row.value)}</td>
            <td>
              {row.previousSample === 0 && row.previous === null
                ? 'No earlier data'
                : row.previous === null
                  ? tooFewText(numberKey)
                  : formatBreakdownValue(numberKey, row.previous)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  if (drawable.length < 2) {
    return (
      <div className="relative flex flex-1 flex-col">
        <div className="flex flex-1 items-center justify-center rounded-lg bg-muted px-4 text-center text-body text-muted-foreground">
          {tooFewTrendText(numberKey)}
        </div>
        {srTable}
      </div>
    );
  }

  const allValues = [
    ...drawable.map((r) => r.value!),
    ...rows.filter((r) => r.previous !== null).map((r) => r.previous!),
  ];
  const ticks = axisTicks(numberKey, allValues);

  const focusedRow = focusedIndex !== null ? rows[focusedIndex] : null;

  const renderTooltip = ({ active, payload, activeIndex }: TooltipContentProps) => {
    if (!active) return null;
    const idx = typeof activeIndex === 'number' ? activeIndex : Number(activeIndex);
    const row =
      (Number.isInteger(idx) && rows[idx]) ||
      (payload?.[0]?.payload as TrendRow | undefined);
    if (!row) return null;

    return (
      <div className="rounded-lg bg-popover px-3 py-2 text-small text-popover-foreground shadow-pop">
        <p className="font-semibold text-foreground">{row.heading}</p>
        <p className="mt-0.5 font-medium text-foreground tabular-nums">
          {row.value === null ? tooFewText(numberKey) : formatBreakdownValue(numberKey, row.value)}
        </p>
        {(row.previous !== null || row.previousSample > 0) && (
          <p className="text-caption text-muted-foreground tabular-nums">
            Before:{' '}
            {row.previous === null
              ? tooFewText(numberKey)
              : formatBreakdownValue(numberKey, row.previous)}
          </p>
        )}
      </div>
    );
  };

  const renderDot = (props: DotRenderProps) => {
    const { cx, cy, index, value } = props;
    if (cx === undefined || cy === undefined || index === undefined || value == null) {
      return <g key={`empty-${index ?? 'na'}`} />;
    }
    const prevNull = index === 0 || rows[index - 1]?.value === null;
    const nextNull = index === rows.length - 1 || rows[index + 1]?.value === null;
    const isolated = prevNull && nextNull;
    const isLast = index === lastDrawableIndex;
    const isFocused = index === focusedIndex;

    if (!isLast && !isolated && !isFocused) {
      return <g key={`dot-${index}`} />;
    }

    const row = rows[index];
    const labelBelow = row.previous !== null && row.previous > value;

    return (
      <g key={`dot-${index}`}>
        <circle
          cx={cx}
          cy={cy}
          r={isFocused ? 6 : 4.5}
          fill="var(--chart-1)"
          stroke="var(--card)"
          strokeWidth={2}
        />
        {isLast && (
          <text
            x={cx}
            y={labelBelow ? cy + 18 : cy - 10}
            textAnchor="middle"
            fill="var(--foreground)"
            fontSize={13}
            fontWeight={600}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {formatBreakdownValue(numberKey, value)}
          </text>
        )}
      </g>
    );
  };

  return (
    <div className="relative flex flex-1 flex-col">
      <div className="absolute inset-0">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 720, height: 192 }}>
          <LineChart data={rows} margin={{ top: 18, right: 16, left: 0, bottom: 2 }}>
            <CartesianGrid stroke="var(--divider)" vertical={false} />
            <XAxis
              dataKey="tick"
              padding={{ left: 32, right: 32 }}
              axisLine={{ stroke: 'var(--divider)' }}
              tickLine={false}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 13 }}
            />
            <YAxis
              domain={[ticks[0], ticks[ticks.length - 1]]}
              ticks={ticks}
              axisLine={false}
              tickLine={false}
              width={44}
              tickFormatter={(v: number) => formatAxisTick(numberKey, v)}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 13 }}
            />
            <Tooltip content={renderTooltip} filterNull={false} />
            {hasPreviousLine && (
              <Line
                type="linear"
                dataKey="previous"
                stroke="var(--chart-5)"
                strokeWidth={2}
                strokeDasharray="4 5"
                dot={false}
                activeDot={false}
                connectNulls={false}
                isAnimationActive={false}
              />
            )}
            <Line
              type="linear"
              dataKey="value"
              stroke="var(--chart-1)"
              strokeWidth={2.5}
              dot={renderDot}
              activeDot={{ r: 5, fill: 'var(--chart-1)', stroke: 'var(--card)', strokeWidth: 2 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Keyboard-reachable points across the plot area; pointer-events-none leaves mouse hover to Recharts. */}
      <div
        aria-label={`${meta.label} chart points`}
        role="group"
        className="pointer-events-none absolute inset-y-4 right-4 left-11 flex"
      >
        {rows.map((row) => (
          <div
            key={row.index}
            tabIndex={0}
            aria-label={pointSummary(numberKey, row)}
            onFocus={() => setFocusedIndex(row.index)}
            onBlur={() => setFocusedIndex((cur) => (cur === row.index ? null : cur))}
            className="flex-1 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        ))}
      </div>

      {focusedRow && (
        <div
          role="status"
          className="pointer-events-none absolute top-1 right-4 z-10 rounded-lg bg-popover px-3 py-1.5 text-small text-popover-foreground shadow-pop"
        >
          <span className="font-semibold text-foreground">{focusedRow.heading}: </span>
          <span className="tabular-nums">
            {focusedRow.value === null
              ? tooFewText(numberKey)
              : formatBreakdownValue(numberKey, focusedRow.value)}
          </span>
          {(focusedRow.previous !== null || focusedRow.previousSample > 0) && (
            <span className="ml-2 text-caption text-muted-foreground tabular-nums">
              Before:{' '}
              {focusedRow.previous === null
                ? tooFewText(numberKey)
                : formatBreakdownValue(numberKey, focusedRow.previous)}
            </span>
          )}
        </div>
      )}

      {srTable}
    </div>
  );
}
