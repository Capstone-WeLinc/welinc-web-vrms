import { Badge } from '@/components/ui/badge';
import type { TicketTimeLog, TicketTimePerson } from '../../../types';
import { DetailSection } from '../../../components/shared/DetailSection';
import { formatClockTime } from '../../../lib/utils/format';
import { formatLogged } from '../lib/timeLog';
import { initialsOf } from '../lib/people';
import type { ReactNode } from 'react';

function PersonRow({ person, you }: { person: TicketTimePerson; you: boolean }) {
  return (
    <li className="flex items-center gap-3">
      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-caption font-semibold text-secondary-foreground">
        {initialsOf(person.name)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <span className="text-body text-foreground">
          {person.name}
          {you && ' (you)'}
        </span>
        {person.running ? (
          <Badge className="bg-secondary text-secondary-foreground">Running</Badge>
        ) : (
          person.stoppedAt && <span className="text-caption text-muted-strong">Paused at {formatClockTime(person.stoppedAt)}</span>
        )}
      </span>
      <span className="text-body font-semibold tabular-nums text-foreground">{formatLogged(person.loggedSeconds)}</span>
    </li>
  );
}

interface TimePeopleCardProps {
  timeLog: TicketTimeLog;
  viewerId?: string;
  /** "People" for the mechanic's view (board Mech-A), "Time" for the chief's (board Verify-B). */
  title: 'People' | 'Time';
  /** The Entries or View entries control, when the entries list is built. */
  action?: ReactNode;
}

/** Spec 0039, AC-31: the ticket's logged total and each person's total, with a Running pill while a clock runs. */
export function TimePeopleCard({ timeLog, viewerId, title, action }: TimePeopleCardProps) {
  return (
    <DetailSection
      title={title}
      className="md:gap-3"
      action={
        <span className="flex items-center gap-3 text-caption text-muted-strong">
          <span>
            Logged <span className="font-semibold text-foreground tabular-nums">{formatLogged(timeLog.loggedSeconds)}</span>
          </span>
          {action}
        </span>
      }
    >
      <ul className="flex flex-col gap-3">
        {timeLog.people.map((person) => (
          <PersonRow key={person.userId} person={person} you={person.userId === viewerId} />
        ))}
      </ul>
    </DetailSection>
  );
}
