import { ErrorState } from '@/components/shared/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import type { AnalyticsNumberSummary, NumberKey } from '@/lib/api/analyticsApi';
import { cn } from '@/lib/utils';
import {
  describeChange,
  formatHeadlineValue,
  isMoneyNumber,
  NUMBER_META,
  tooFewText,
} from '../lib/numbers';

interface NumberListProps {
  numbers: AnalyticsNumberSummary[] | null;
  selectedKey: NumberKey | null;
  loading: boolean;
  error: string;
  skeletonCount?: number;
  onPick: (key: NumberKey) => void;
  onRetry: () => void;
}

const CARD_CLASS =
  'flex min-h-0 flex-col overflow-y-auto rounded-xl border border-transparent bg-card p-2 text-card-foreground shadow-card';

function Sparkline({ trend }: { trend: (number | null)[] }) {
  const valid = trend.filter((v): v is number => v !== null);
  if (valid.length < 2 || trend.length < 2) {
    return <span aria-hidden="true" data-part="trend" className="h-7.5 w-19 shrink-0" />;
  }

  const lo = Math.min(...valid);
  const hi = Math.max(...valid);
  const span = hi - lo;

  const coords = trend.map((value, index) => {
    if (value === null) return null;
    const x = 4 + (index * 68) / (trend.length - 1);
    const y = span === 0 ? 15 : 25 - (20 * (value - lo)) / span;
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  });

  const segments: { x: number; y: number }[][] = [];
  let current: { x: number; y: number }[] = [];
  for (const pt of coords) {
    if (pt === null) {
      if (current.length > 0) {
        segments.push(current);
        current = [];
      }
    } else {
      current.push(pt);
    }
  }
  if (current.length > 0) segments.push(current);

  let lastPoint: { x: number; y: number } | null = null;
  for (let i = coords.length - 1; i >= 0; i--) {
    if (coords[i] !== null) {
      lastPoint = coords[i];
      break;
    }
  }

  return (
    <svg aria-hidden="true" data-part="trend" viewBox="0 0 76 30" className="h-7.5 w-19 shrink-0">
      {segments.map((seg, idx) =>
        seg.length >= 2 ? (
          <polyline
            key={idx}
            points={seg.map((p) => `${p.x},${p.y}`).join(' ')}
            fill="none"
            stroke="var(--chart-5)"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ) : (
          <circle key={idx} cx={seg[0].x} cy={seg[0].y} r={2} fill="var(--chart-5)" />
        ),
      )}
      {lastPoint && <circle cx={lastPoint.x} cy={lastPoint.y} r={3} fill="var(--chart-1)" />}
    </svg>
  );
}

export function NumberList({
  numbers,
  selectedKey,
  loading,
  error,
  skeletonCount = 6,
  onPick,
  onRetry,
}: NumberListProps) {
  if (error) {
    return (
      <section aria-label="Key numbers" className={cn(CARD_CLASS, 'justify-center')}>
        <ErrorState
          kind="tile"
          subject="charts"
          title="The numbers didn’t load"
          message={error}
          onRetry={onRetry}
          retryText="Retry"
        />
      </section>
    );
  }

  if (loading || !numbers) {
    return (
      <section aria-label="Key numbers" aria-busy="true" className={cn(CARD_CLASS, 'justify-between gap-1')}>
        {Array.from({ length: skeletonCount }).map((_, idx) => (
          <div key={idx} className="analytics-number-row gap-y-1.5 rounded-lg px-3.5">
            <Skeleton data-part="label" className="h-3.5 w-28" />
            <Skeleton data-part="value" className="h-6 w-20" />
            <Skeleton data-part="change" className="h-3 w-24" />
            <Skeleton data-part="trend" className="h-7 w-16" />
          </div>
        ))}
      </section>
    );
  }

  return (
    <nav aria-label="Key numbers" className={cn(CARD_CLASS, 'justify-between gap-0.5')}>
      {numbers.map((item) => {
        const meta = NUMBER_META[item.key];
        const active = selectedKey === item.key;
        const money = isMoneyNumber(item.key);
        const change = describeChange(item.key, item);

        return (
          <button
            key={item.key}
            type="button"
            aria-pressed={selectedKey !== null ? active : undefined}
            onClick={() => onPick(item.key)}
            className={cn(
              'analytics-number-row w-full rounded-lg px-3.5 text-left transition-colors duration-(--duration-press) ease-enter outline-none motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-ring',
              active ? 'bg-info-bg' : 'hover:bg-accent',
            )}
          >
            <span
              data-part="label"
              className={cn(
                'block truncate text-body',
                active ? 'font-semibold text-primary' : 'font-medium text-muted-strong',
              )}
            >
              {meta.label}
            </span>

            {item.value === null ? (
              <span data-part="value" className="mt-0.5 block text-group font-semibold text-muted-foreground">
                {tooFewText(item.key)}
              </span>
            ) : (
              <span
                data-part="value"
                className={cn(
                  'mt-0.5 block text-title text-foreground tabular-nums',
                  money && 'font-mono',
                )}
              >
                {formatHeadlineValue(item.key, item.value)}
              </span>
            )}

            <span data-part="change" className="block truncate text-caption text-muted-foreground">
              {change.kind === 'changed' ? (
                <>
                  <span
                    className={cn(
                      'font-medium',
                      change.tone === 'good'
                        ? 'text-success'
                        : change.tone === 'bad'
                          ? 'text-destructive'
                          : 'text-muted-strong',
                    )}
                  >
                    {change.direction}
                  </span>{' '}
                  from{' '}
                  <span className={cn('tabular-nums', money && 'font-mono')}>
                    {change.previousText}
                  </span>
                </>
              ) : change.kind === 'before_only' ? (
                <>
                  <span className={cn('tabular-nums', money && 'font-mono')}>
                    {change.previousText}
                  </span>{' '}
                  before
                </>
              ) : (
                change.text
              )}
            </span>

            <Sparkline trend={item.trend} />
          </button>
        );
      })}
    </nav>
  );
}
