import { Fragment, useEffect, useEffectEvent, useRef, type ReactNode } from 'react';
import { PlateText } from '../../../components/shared/PlateText';
import { cn } from '../../../lib/utils';
import { systemLabel } from '../../../lib/systemLabel';
import type { AuditRow } from '../../../lib/api/auditApi';
import { dayHeading, manilaDay, manilaTime } from '../lib/auditQuery';
import { ActorTile } from './ActorTile';
import { SummaryText } from './ValueText';
import { summaryString } from '../lib/auditWords';

interface AuditTableProps {
  rows: AuditRow[];
  today: string;
  openId: string | null;
  panelOpen: boolean;
  /** One garage is in play, so rows name the model, not the garage (AC-2). */
  singleGarage: boolean;
  /** Phones show each row as two lines. */
  phone: boolean;
  onOpen: (id: string) => void;
  /** What sits under the last row. */
  end: ReactNode;
  /** Absent when there is nothing older, or the last try failed. */
  onNearEnd?: () => void;
}

function columns(panelOpen: boolean, singleGarage: boolean) {
  if (panelOpen) return 'audit-cols-open';
  return singleGarage ? 'audit-cols-one' : 'audit-cols';
}

export function AuditTable({ rows, today, openId, panelOpen, singleGarage, phone, onOpen, end, onNearEnd }: AuditTableProps) {
  const sentinel = useRef<HTMLDivElement>(null);
  const more = useEffectEvent(() => onNearEnd?.());
  const watch = !!onNearEnd;
  // Watching again after every page fires at once when the end is still in view
  useEffect(() => {
    const el = sentinel.current;
    if (!watch || !el) return;
    const observer = new IntersectionObserver(
      (hits) => {
        if (hits.some((hit) => hit.isIntersecting)) more();
      },
      { rootMargin: '400px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [watch, rows.length]);

  const grid = cn('grid items-center gap-3.5 px-4.5', columns(panelOpen, singleGarage));
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {rows.length > 0 && !phone && (
        <div aria-hidden="true" className={cn(grid, 'h-10 shrink-0 border-b bg-muted text-small font-medium text-muted-strong')}>
          <span>Time</span>
          <span>Person</span>
          <span>What changed</span>
          <span>Truck</span>
          {!panelOpen && <span>Reason</span>}
        </div>
      )}
      <div className="min-h-0 flex-1 md:overflow-y-auto">
        {rows.map((row, index) => {
          const day = manilaDay(row.at);
          const heading = index === 0 || manilaDay(rows[index - 1].at) !== day ? dayHeading(day, today) : null;
          const garageText = singleGarage ? row.truck?.model : row.garage?.name;
          return (
            <Fragment key={row.id}>
              {heading && (
                <h2 className="sticky top-0 z-10 border-b bg-card px-4.5 pt-3 pb-1.5 text-small font-semibold text-muted-strong">
                  {heading}
                </h2>
              )}
              {phone ? (
                <button
                  type="button"
                  data-row={row.id}
                  aria-current={row.id === openId ? 'true' : undefined}
                  onClick={() => onOpen(row.id)}
                  className="flex min-h-18 w-full flex-col justify-center gap-1 border-b px-4 py-2.5 text-left text-small outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-[current]:bg-info-bg"
                >
                  <span className="flex w-full items-start gap-2.5">
                    <span className="min-w-0 flex-1">
                      <SummaryText summary={row.summary} className="max-w-full" />
                    </span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">{manilaTime(row.at)}</span>
                  </span>
                  <span className="flex max-w-full items-baseline gap-2 text-muted-foreground">
                    {row.truck && <PlateText plate={row.truck.plate} />}
                    <span className="truncate">{systemLabel(row.actor.name)}</span>
                  </span>
                </button>
              ) : (
              <button
                type="button"
                data-row={row.id}
                aria-current={row.id === openId ? 'true' : undefined}
                onClick={() => onOpen(row.id)}
                className={cn(
                  grid,
                  'w-full border-b text-left text-small outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-[current]:bg-info-bg',
                  'min-h-11.5',
                  panelOpen ? 'py-2' : 'py-1.5',
                )}
              >
                <span className="text-muted-foreground tabular-nums">{manilaTime(row.at)}</span>
                <span className="flex min-w-0 items-center gap-2">
                  <ActorTile actor={row.actor} className={cn(panelOpen && 'max-wide:hidden')} />
                  <span className="truncate" title={systemLabel(row.actor.name)}>{systemLabel(row.actor.name)}</span>
                </span>
                <span className="min-w-0 overflow-hidden" title={summaryString(row.summary)}>
                  <SummaryText summary={row.summary} className="max-w-full" />
                </span>
                <span className="inline-flex min-w-0 items-baseline gap-2">
                  {row.truck && <PlateText plate={row.truck.plate} />}
                  {row.truck && garageText && !panelOpen && (
                    <span
                      className={cn('min-w-0 truncate text-muted-foreground', singleGarage && 'max-wide:hidden')}
                    >
                      {garageText}
                    </span>
                  )}
                </span>
                {!panelOpen && (
                  <span className="truncate text-muted-foreground" title={row.note ?? undefined}>{row.note}</span>
                )}
              </button>
              )}
            </Fragment>
          );
        })}
        <div ref={sentinel}>{end}</div>
      </div>
    </div>
  );
}
