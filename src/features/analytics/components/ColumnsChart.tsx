import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts';
import type {
  AnalyticsBucket,
  AnalyticsClosedParts,
  AnalyticsSeriesPoint,
  AnalyticsSpendParts,
} from '@/lib/api/analyticsApi';
import { cn } from '@/lib/utils';
import {
  formatAxisTick,
  formatBreakdownValue,
  formatBucketHeading,
  formatBucketTick,
  isMoneyNumber,
  NUMBER_META,
} from '../lib/numbers';

interface ColumnsChartProps {
  numberKey: 'closed' | 'spend' | 'replaced';
  bucket: AnalyticsBucket;
  series: AnalyticsSeriesPoint[];
}

interface ColumnRow {
  index: number;
  tick: string;
  heading: string;
  total: number;
  inHouse?: number;
  outside?: number;
  parts?: number;
  labour?: number;
}

interface SegmentDef {
  dataKey: 'inHouse' | 'outside' | 'parts' | 'labour' | 'total';
  label: string;
  fill: string;
}

function isClosedParts(parts: AnalyticsSeriesPoint['parts']): parts is AnalyticsClosedParts {
  return parts !== null && 'inHouse' in parts;
}

function isSpendParts(parts: AnalyticsSeriesPoint['parts']): parts is AnalyticsSpendParts {
  return parts !== null && 'parts' in parts;
}

export function ColumnsChart({ numberKey, bucket, series }: ColumnsChartProps) {
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const meta = NUMBER_META[numberKey];
  const money = isMoneyNumber(numberKey);

  const hasClosedSplit = numberKey === 'closed' && series.some((p) => isClosedParts(p.parts));
  const hasSpendSplit = numberKey === 'spend' && series.some((p) => isSpendParts(p.parts));
  const hasSplit = hasClosedSplit || hasSpendSplit;

  const segments: SegmentDef[] =
    numberKey === 'closed' && hasClosedSplit
      ? [
          { dataKey: 'inHouse', label: 'In house', fill: 'var(--chart-1)' },
          { dataKey: 'outside', label: 'Outside shop', fill: 'var(--chart-2)' },
        ]
      : numberKey === 'spend' && hasSpendSplit
        ? [
            { dataKey: 'parts', label: 'Parts', fill: 'var(--chart-1)' },
            { dataKey: 'labour', label: 'Labour', fill: 'var(--chart-2)' },
            { dataKey: 'outside', label: 'Outside shops', fill: 'var(--chart-3)' },
          ]
        : [{ dataKey: 'total', label: meta.label, fill: 'var(--chart-1)' }];

  const rows: ColumnRow[] = series.map((point, index) => {
    const total = point.value ?? 0;
    const base: ColumnRow = {
      index,
      tick: formatBucketTick(point.from, bucket),
      heading: formatBucketHeading(point.from, point.to, bucket),
      total,
    };
    if (isClosedParts(point.parts)) {
      base.inHouse = point.parts.inHouse;
      base.outside = point.parts.outside;
    } else if (isSpendParts(point.parts)) {
      base.parts = point.parts.parts;
      base.labour = point.parts.labour;
      base.outside = point.parts.outside;
    }
    return base;
  });

  const formatPartValue = (val: number) => formatBreakdownValue(numberKey, val);

  const rowSummary = (row: ColumnRow): string => {
    if (!hasSplit) return `${row.heading}: ${formatPartValue(row.total)}`;
    const details = segments
      .map((seg) => `${formatPartValue(row[seg.dataKey] ?? 0)} ${seg.label.toLowerCase()}`)
      .join(', ');
    return `${row.heading}: ${formatPartValue(row.total)} total (${details})`;
  };

  const renderTooltip = ({ active, payload, activeIndex }: TooltipContentProps) => {
    if (!active) return null;
    const idx = typeof activeIndex === 'number' ? activeIndex : Number(activeIndex);
    const row =
      (Number.isInteger(idx) && rows[idx]) ||
      (payload?.[0]?.payload as ColumnRow | undefined);
    if (!row) return null;

    return (
      <div className="rounded-lg bg-popover px-3 py-2 text-small text-popover-foreground shadow-pop">
        <p className="font-semibold text-foreground">{row.heading}</p>
        <p className={cn('mt-0.5 font-medium text-foreground tabular-nums', money && 'font-mono')}>
          {formatPartValue(row.total)}
          {hasSplit ? ' total' : ''}
        </p>
        {hasSplit &&
          segments.map((seg) => (
            <p key={seg.dataKey} className="text-caption text-muted-foreground tabular-nums">
              <span className={cn(money && 'font-mono')}>
                {formatPartValue(row[seg.dataKey] ?? 0)}
              </span>{' '}
              {seg.label.toLowerCase()}
            </p>
          ))}
      </div>
    );
  };

  const focusedRow = focusedIndex !== null ? rows[focusedIndex] : null;

  return (
    <div className="relative flex flex-1 flex-col">
      <div className="absolute inset-0">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 720, height: 192 }}>
          <BarChart data={rows} margin={{ top: 14, right: 16, left: 0, bottom: 2 }}>
            <CartesianGrid stroke="var(--divider)" vertical={false} />
            <XAxis
              dataKey="tick"
              axisLine={{ stroke: 'var(--divider)' }}
              tickLine={false}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 13 }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              width={money ? 56 : 40}
              allowDecimals={false}
              tickFormatter={(v: number) => formatAxisTick(numberKey, v)}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 13 }}
            />
            <Tooltip content={renderTooltip} cursor={{ fill: 'var(--accent)' }} />
            {segments.map((seg, idx) => {
              const isTop = idx === segments.length - 1;
              return (
                <Bar
                  key={seg.dataKey}
                  dataKey={seg.dataKey}
                  name={seg.label}
                  stackId="stack"
                  fill={seg.fill}
                  maxBarSize={26}
                  radius={isTop ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                  isAnimationActive={false}
                />
              );
            })}
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Keyboard-reachable columns; pointer-events-none leaves mouse hover to Recharts. */}
      <div
        aria-label={`${meta.label} chart columns`}
        role="group"
        className={cn(
          'pointer-events-none absolute inset-y-4 right-4 flex',
          money ? 'left-14' : 'left-10',
        )}
      >
        {rows.map((row) => (
          <div
            key={row.index}
            tabIndex={0}
            aria-label={rowSummary(row)}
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
          <span className={cn('tabular-nums', money && 'font-mono')}>
            {formatPartValue(focusedRow.total)}
            {hasSplit ? ' total' : ''}
          </span>
        </div>
      )}

      <table className="sr-only">
        <caption>{meta.label} by period</caption>
        <thead>
          <tr>
            <th scope="col">Period</th>
            <th scope="col">Total</th>
            {hasSplit &&
              segments.map((seg) => (
                <th key={seg.dataKey} scope="col">
                  {seg.label}
                </th>
              ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.index}>
              <th scope="row">{row.heading}</th>
              <td>{formatPartValue(row.total)}</td>
              {hasSplit &&
                segments.map((seg) => (
                  <td key={seg.dataKey}>{formatPartValue(row[seg.dataKey] ?? 0)}</td>
                ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
