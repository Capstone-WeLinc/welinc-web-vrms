import { Fragment } from 'react';
import { Button } from '@/components/ui/button';
import { PlateText } from '../../../components/shared/PlateText';
import { cn } from '../../../lib/utils';
import type { DeliveryItem } from '../../../lib/api/deliveriesApi';
import { manilaDateTime } from '../lib/auditQuery';
import { DELIVERY_SECTIONS, deliveryTitle, lastAnswer } from '../lib/deliveries';
import { DeliveryResultPill } from './DeliveryResultPill';

interface DeliveriesTableProps {
  rows: DeliveryItem[];
  openId: string | null;
  /** Phones show each message as two lines; Retry is in the panel. */
  phone: boolean;
  onOpen: (id: string) => void;
  /** Absent without the right to answer other systems. */
  onRetry?: (id: string) => void;
}

export function DeliveriesTable({ rows, openId, phone, onOpen, onRetry }: DeliveriesTableProps) {
  const panelOpen = !!openId;
  const grid = cn('grid items-center gap-3.5 px-4.5', panelOpen ? 'delivery-cols-open' : 'delivery-cols');
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div aria-hidden="true" className={cn(grid, 'h-10 shrink-0 border-b bg-muted text-small font-medium text-muted-strong', phone && 'hidden')}>
        <span>Created</span>
        <span>Truck</span>
        <span>Message</span>
        <span>Result</span>
        {!panelOpen && <span>Last answer</span>}
      </div>
      <div className="min-h-0 flex-1 md:overflow-y-auto">
        {DELIVERY_SECTIONS.map((section) => {
          const inSection = rows.filter((row) => section.statuses.includes(row.status));
          if (!inSection.length) return null;
          return (
            <Fragment key={section.label}>
              <h2 className="sticky top-0 z-20 border-b bg-card px-4.5 pt-3 pb-1.5 text-small font-semibold text-muted-strong">
                {section.label}
              </h2>
              {inSection.map((row) =>
                phone ? (
                  <button
                    key={row.id}
                    type="button"
                    data-row={row.id}
                    onClick={() => onOpen(row.id)}
                    className="flex min-h-18 w-full flex-col justify-center gap-1 border-b px-4 py-2.5 text-left text-small outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                  >
                    <span className="flex w-full items-start justify-between gap-2.5">
                      <span className="min-w-0 font-semibold">{deliveryTitle(row)}</span>
                      <DeliveryResultPill row={row} />
                    </span>
                    <span className="flex items-baseline gap-2 text-muted-foreground">
                      {row.truck && <PlateText plate={row.truck.plate} />}
                      <span className="tabular-nums">{manilaDateTime(row.createdAt)}</span>
                    </span>
                  </button>
                ) : (
                <div key={row.id} className={cn(grid, 'relative h-12 border-b text-small hover:bg-muted', row.id === openId && 'bg-info-bg')}>
                  {/* Covers the row; Retry sits above it */}
                  <button
                    type="button"
                    data-row={row.id}
                    aria-current={row.id === openId ? 'true' : undefined}
                    aria-label={`Open ${deliveryTitle(row)}${row.truck ? `, ${row.truck.plate}` : ''}`}
                    onClick={() => onOpen(row.id)}
                    className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                  />
                  <span className="text-muted-foreground tabular-nums">{manilaDateTime(row.createdAt)}</span>
                  <span className="inline-flex min-w-0 items-baseline gap-2">
                    {row.truck && <PlateText plate={row.truck.plate} />}
                    {!panelOpen && <span className="min-w-0 truncate text-muted-foreground">{row.truck?.model}</span>}
                  </span>
                  <span className="truncate font-medium">{deliveryTitle(row)}</span>
                  <span>
                    <DeliveryResultPill row={row} />
                  </span>
                  {!panelOpen && (
                    <Fragment>
                      <span className="truncate text-muted-foreground">
                        {row.waitingBehind ? 'Behind a failed message' : lastAnswer(row)}
                      </span>
                      <span className="relative z-10">
                        {row.status === 'FAILED' && onRetry && (
                          <Button variant="outline" size="sm" onClick={() => onRetry(row.id)}>
                            Retry
                          </Button>
                        )}
                      </span>
                    </Fragment>
                  )}
                </div>
                ),
              )}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
