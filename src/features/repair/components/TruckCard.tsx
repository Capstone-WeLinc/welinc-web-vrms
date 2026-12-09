import type { ReactNode } from 'react';
import { BadgeCheck, CircleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { RepairTicket } from '../../../types';
import { formatShortDate } from '../../../lib/utils/format';
import type { VehicleScheduleState } from '../hooks/useVehicleSchedule';
import { tripWhen } from '../lib/expedite';
import { leavesBeforeDue, nextTrip } from '../lib/tripsList';
import { driverLabel } from '../lib/ticketDriver';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-5 items-baseline gap-3">
      <dt className="col-span-2 text-body text-muted-strong">{label}</dt>
      <dd className="col-span-3 min-w-0 text-body break-words text-foreground">{children}</dd>
    </div>
  );
}

interface TruckCardProps {
  ticket: RepairTicket;
  trips: VehicleScheduleState;
  onMore: () => void;
}

/**
 * Board TICKET-R5-Current-Better-S2: the truck at a glance. The next trip with whether it leaves before the due
 * time (spec 0029 child 0003, AC-16), odometer, driver, garage and when the ticket was opened. VRMS keeps no model
 * year, so there is no Year row. More details opens the full record.
 */
export function TruckCard({ ticket, trips, onMore }: TruckCardProps) {
  const next = nextTrip(trips.trips);
  const early = next ? leavesBeforeDue(next, ticket.dueAt) : false;
  return (
    <Card role="region" aria-label="Truck" className="gap-3 p-4 md:gap-3 md:p-5">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <h2 className="text-group font-semibold text-foreground">Truck</h2>
        <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={onMore}>
          More details
        </Button>
      </div>
      <dl className="flex flex-col gap-2.5">
        {next && (
          <Row label="Next trip">
            <span className={cn('block font-medium', early && 'text-warning-text')}>{tripWhen(next)}</span>
            {early && <span className="block text-caption text-warning-text">Leaves before the due time</span>}
          </Row>
        )}
        <Row label="Odometer">{ticket.odometerReading != null ? <span className="tabular-nums">{ticket.odometerReading.toLocaleString('en-US')} km</span> : '—'}</Row>
        <Row label="Driver">
          {driverLabel(ticket.driverName)}
          {ticket.driverIsVerified != null && (
            <span className={cn('flex items-center gap-1 text-caption font-medium', ticket.driverIsVerified ? 'text-success' : 'text-muted-strong')}>
              {ticket.driverIsVerified ? <BadgeCheck aria-hidden="true" className="size-3.5" /> : <CircleAlert aria-hidden="true" className="size-3.5" />}
              {ticket.driverIsVerified ? 'Verified' : 'Not verified'}
            </span>
          )}
        </Row>
        <Row label="Garage">{ticket.garage?.name ?? ticket.garageLocation ?? '—'}</Row>
        <Row label="Opened">{ticket.createdAt ? <time dateTime={ticket.createdAt}>{formatShortDate(ticket.createdAt)}</time> : '—'}</Row>
      </dl>
    </Card>
  );
}
