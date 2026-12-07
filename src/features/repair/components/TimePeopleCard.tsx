import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import type { RepairTicket, TicketTimeLog, TicketTimePerson } from '../../../types';
import { DetailItem, DetailSection } from '../../../components/shared/DetailSection';
import { formatClockTime, formatDateTime } from '../../../lib/utils/format';
import { CLOSED_BY_LABEL, closedBy } from '../lib/closedBy';
import { initialsOf } from '../lib/people';
import { formatLogged } from '../lib/timeLog';

function PersonRow({ person }: { person: TicketTimePerson }) {
  return (
    <li className="flex items-center gap-3">
      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-caption font-semibold text-secondary-foreground">
        {initialsOf(person.name)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <span className="text-body text-foreground">
          {person.name}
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
  /** Optional Entries / View entries link control next to the logged total. */
  entriesAction?: ReactNode;
}

/** Spec 0039, AC-31: the ticket's logged total, each person's total, and the People card's reporter/verifier facts. */
export function TimePeopleCard({ ticket, timeLog, title, action, entriesAction }: TimePeopleCardProps) {
  const people = timeLog.totals.perPerson;
  const mechanics = ticket.mechanics ?? [];
  const closer = closedBy(ticket);
  const reportedBy = ticket.reportedByName;
  const hasMeta = Boolean(reportedBy || closer);

  return (
    <DetailSection title={title} className="md:gap-3" action={action}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-muted-strong">
        <span>
          Logged <span className="font-semibold text-foreground tabular-nums">{formatLogged(timeLog.totals.allSeconds)}</span>
        </span>
        {entriesAction}
      </div>
      {people.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {people.map((person) => (
            <PersonRow key={person.mechanicId} person={person} />
          ))}
        </ul>
      ) : mechanics.length > 0 ? (
        <ul className="flex flex-col gap-1 text-body text-foreground">
          {mechanics.map((mechanic) => (
            <li key={mechanic.id}>{mechanic.name}</li>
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
    </DetailSection>
  );
}
