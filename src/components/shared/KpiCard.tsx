import type { ReactNode } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface KpiCardProps {
  caption: string;
  value: ReactNode;
  /** One line under the value, such as "4 more than last week". */
  context?: ReactNode;
  /** Makes the whole card one toggle button, such as a filter tile. Its name is "{caption}, {value}". */
  onSelect?: () => void;
  /** The pressed state of a card with onSelect: a navy edge, a tint and "Showing". */
  selected?: boolean;
}

/*
  A summary number with no list to link to (a total, or a filter tile on its own page). It shares
  StatCard's look (suite spec 0016 AC-14, AC-18): a label, a large number and one
  context line, no icon square. A number that has a list behind it uses StatCard instead.
*/
const SURFACE =
  'flex min-w-0 flex-col gap-2 rounded-xl border border-transparent bg-card p-4 text-left text-card-foreground shadow-card md:p-5';

export function KpiCard({ caption, value, context, onSelect, selected = false }: KpiCardProps) {
  const body = (
    <>
      <span className="flex items-center justify-between gap-2">
        <span className={cn('text-label', selected ? 'font-semibold text-primary' : 'text-muted-strong')}>{caption}</span>
        {onSelect &&
          (selected ? (
            <span className="inline-flex items-center gap-1 text-caption font-semibold text-primary">
              <Check className="size-3.5" />
              Showing
            </span>
          ) : (
            <ChevronRight className="size-4 text-muted-foreground" />
          ))}
      </span>
      <span className="text-stat tabular-nums text-foreground">{value}</span>
      {context && <span className="text-small text-muted-foreground">{context}</span>}
    </>
  );

  if (!onSelect) return <div className={SURFACE}>{body}</div>;

  return (
    // The card's own surface on a button, so the whole tile is one toggle.
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        SURFACE,
        'min-h-11 w-full transition-shadow duration-(--duration-menu) ease-enter outline-none hover:shadow-pop motion-reduce:transition-none',
        'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        selected && 'border-primary bg-info-bg/50 ring-1 ring-primary ring-inset',
      )}
    >
      {/* The name is "{caption}, {value}" from text, not aria-label, so it never mismatches what is shown. */}
      <span className="sr-only">
        {caption}, {value}
      </span>
      <span aria-hidden="true" className="contents">
        {body}
      </span>
    </button>
  );
}
