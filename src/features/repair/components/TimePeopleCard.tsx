import { useState, type ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { RepairTicket, TicketTimeLog, TicketTimePerson } from '../../../types';
import { DetailItem, DetailSection } from '../../../components/shared/DetailSection';
import { formatClockTime, formatDateTime } from '../../../lib/utils/format';
import { CLOSED_BY_LABEL, closedBy } from '../lib/closedBy';
import { mechanicLabel, type GarageRef } from '../lib/mechanicOrder';
import { initialsOf } from '../lib/people';
import { formatLogged } from '../lib/timeLog';
import { TimeEntriesSheet } from './TimeEntriesSheet';

function PersonRow({
  person,
  homeGarage,
  ticketGarage,
}: {
  person: TicketTimePerson;
  homeGarage?: { id: string; name: string } | null;
  ticketGarage: GarageRef;
}) {
  return (
    <li className="flex items-center gap-3">
      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-caption font-semibold text-secondary-foreground">
        {initialsOf(person.name)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <span className="text-body text-foreground">
          {mechanicLabel({ name: person.name, homeGarage }, ticketGarage)}
          {person.isMe && ' (you)'}
        </span>
        {person.running ? (
          <Badge className="bg-secondary text-secondary-foreground">Running</Badge>
        ) : (
          person.lastEndedAt && <span className="text-caption text-muted-strong">Paused at {formatClockTime(person.lastEndedAt)}</span>
        )}
      </span>
      <span className="text-body font-semibold tabular-nums text-foreground">{formatLogged(person.seconds)}</span>
    </li>
  );
}

interface TimePeopleCardProps {
  ticket: RepairTicket;
  timeLog: TicketTimeLog;
  /** "People" for the mechanic's view (board Mech-A), "Time" for the chief's (board Verify-B). */
  title: 'People' | 'Time';
  /** The mechanics Edit and Request transfer controls on the People card. */
  action?: ReactNode;
  readOnly?: boolean;
  onReload?: () => Promise<void> | void;
}

/** Spec 0039, AC-31: the ticket's logged total, each person's total, and the People card's reporter/verifier facts. */
export function TimePeopleCard({ ticket, timeLog, title, action, readOnly = false, onReload }: TimePeopleCardProps) {
  const [entriesOpen, setEntriesOpen] = useState(false);
  const people = timeLog.totals.perPerson;
  const mechanics = ticket.mechanics ?? [];
  const ticketGarage = ticket.garage ?? ticket.garageLocation;
  const homeByMechanicId = new Map(mechanics.map((m) => [m.id, m.homeGarage]));
  const closer = closedBy(ticket);
  const reportedBy = ticket.reportedByName;
  const hasMeta = Boolean(reportedBy || closer);
  const entriesLabel = title === 'Time' ? 'View entries' : 'Entries';

  return (
    <DetailSection title={title} className="md:gap-3" action={action}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-muted-strong">
        <span>
          Logged <span className="font-semibold text-foreground tabular-nums">{formatLogged(timeLog.totals.allSeconds)}</span>
        </span>
        <Button type="button" variant="link" size="sm" className="h-auto p-0 text-caption font-medium" onClick={() => setEntriesOpen(true)}>
          {entriesLabel}
        </Button>
      </div>
      {people.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {people.map((person) => (
            <PersonRow
              key={person.mechanicId}
              person={person}
              homeGarage={homeByMechanicId.get(person.mechanicId)}
              ticketGarage={ticketGarage}
            />
          ))}
        </ul>
      ) : mechanics.length > 0 ? (
        <ul className="flex flex-col gap-1 text-body text-foreground">
          {mechanics.map((mechanic) => (
            <li key={mechanic.id}>{mechanicLabel(mechanic, ticketGarage)}</li>
          ))}
        </ul>
      ) : (
        <p className="text-body text-muted-foreground">No mechanic yet.</p>
      )}
      {hasMeta && (
        <dl className="flex flex-col gap-3 border-t border-divider pt-3">
          {reportedBy && <DetailItem label="Reported by">{reportedBy}</DetailItem>}
          {closer?.kind === 'verified' && (
            <DetailItem label={CLOSED_BY_LABEL.verified}>
              <span className="block">{closer.name}</span>
              {ticket.verifiedAt && (
                <time dateTime={ticket.verifiedAt} className="block text-caption text-muted-foreground">
                  {formatDateTime(ticket.verifiedAt)}
                </time>
              )}
            </DetailItem>
          )}
          {closer?.kind === 'override' && <DetailItem label={CLOSED_BY_LABEL.override}>{closer.name}</DetailItem>}
          {closer?.kind === 'none' && <DetailItem label="Verification">{CLOSED_BY_LABEL.none}</DetailItem>}
        </dl>
      )}
      <TimeEntriesSheet
        open={entriesOpen}
        onOpenChange={setEntriesOpen}
        timeLog={timeLog}
        ticket={ticket}
        readOnly={readOnly}
        onReload={onReload}
      />
    </DetailSection>
  );
}
