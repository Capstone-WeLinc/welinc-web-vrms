import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { RepairTicket, TicketTimeLog, VerifyFlag } from '../../../types';
import { formatClockTime } from '../../../lib/utils/format';
import { StatusBadge } from '../../../components/shared/StatusBadge';
import { issueDisplayText, stripSystem } from '../lib/issueRow';
import { formatLogged } from '../lib/timeLog';
import { checksFor, checksHeading, flagLabel } from '../lib/verifyChecks';
import type { ReactNode } from 'react';

/** The amber soft square pill of a thing to look at. */
function FlagPill({ children }: { children: ReactNode }) {
  return <Badge className="bg-warning-bg text-warning-text">{children}</Badge>;
}

/** Hours against the usual time: the full bar is twice the usual time, a tick marks the usual time. */
function HoursBar({ logged, usual }: { logged: number; usual: number | null }) {
  const full = usual && usual > 0 ? usual * 2 : Math.max(logged, 1) * 1.25;
  const width = Math.min(100, (logged / full) * 100);
  const over = usual != null && usual > 0 && logged > usual * 1.5;
  return (
    <div role="presentation" className="relative mt-1.5 h-1.5 rounded-full bg-border">
      <div className={cn('h-full rounded-full', over ? 'bg-primary' : 'bg-primary/40')} style={{ width: `${width}%` }} />
      {usual != null && usual > 0 && <span className="absolute -top-0.5 h-2.5 w-px bg-foreground" style={{ left: '50%' }} />}
    </div>
  );
}

interface ThingsToLookAtProps {
  ticket: RepairTicket;
  /** The forward and Send back buttons sit under the rows. */
  buttons: ReactNode;
  /** Why Close ticket waits, shown under the buttons. */
  reason?: ReactNode;
}

/**
 * Spec 0039, AC-25 (board TICKET-R6-Verify-B): the chief's verdict panel. The server computes every pill into
 * `verifyChecks`; this only lays them out. Per issue it shows the bar and the "Logged · usual · typed" line only when
 * the time log carries them. After Close the heading reads "Closed after review".
 */
export function ThingsToLookAt({ ticket, buttons, reason }: ThingsToLookAtProps) {
  const checks = ticket.verifyChecks;
  if (!checks) return null;
  const closed = ticket.status === 'CLOSED';
  const heading = checksHeading(checks.count);
  const issues = ticket.issues ?? [];
  const timeByIssue = new Map<string, NonNullable<TicketTimeLog['issues']>[number]>(
    (ticket.timeLog?.issues ?? []).map((row) => [row.issueId, row]),
  );
  return (
    <section aria-label="Review" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 md:p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="flex items-baseline gap-2 text-group font-semibold text-foreground">
          {closed ? (
            'Closed after review'
          ) : (
            <>
              {heading.count && <span className="text-stat font-semibold text-destructive tabular-nums">{heading.count}</span>}
              {heading.text}
            </>
          )}
        </h2>
        <StatusBadge status={ticket.status} />
      </div>
      {closed && <p className="-mt-2 text-caption text-muted-strong">{heading.count ? `${heading.count} ${heading.text}` : heading.text}</p>}
      <ol className="flex flex-col gap-3">
        {issues.map((issue, index) => {
          const own = checksFor(checks, issue.id);
          const time = timeByIssue.get(issue.id);
          const flags = own?.flags ?? [];
          const name = issueDisplayText(stripSystem(issue.description));
          return (
            <li key={issue.id} className="flex flex-col gap-1">
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0 text-body font-semibold break-words text-foreground">
                  {index + 1}. {name}
                </span>
                {flags.length === 0 && <span className="shrink-0 text-body text-muted-strong">In line</span>}
                {flags.filter((f) => f !== 'STEPS_NOT_TICKED' && f !== 'NO_FIX_NOTE').map((flag) => (
                  <FlagPill key={flag}>{flagLabel(flag, own ?? undefined)}</FlagPill>
                ))}
              </div>
              {time && <HoursBar logged={time.loggedSeconds} usual={time.usualSeconds} />}
              {time && (
                <p className="text-caption text-muted-strong tabular-nums">
                  Logged {formatLogged(time.loggedSeconds)} · {time.usualSeconds ? `usual ${formatLogged(time.usualSeconds)}` : 'no usual time'}
                  {time.typedSeconds != null && ` · typed ${formatLogged(time.typedSeconds)}`}
                </p>
              )}
              {flags.some((f: VerifyFlag) => f === 'STEPS_NOT_TICKED' || f === 'NO_FIX_NOTE') && (
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  {flags
                    .filter((f) => f === 'STEPS_NOT_TICKED' || f === 'NO_FIX_NOTE')
                    .map((flag) => (
                      <FlagPill key={flag}>{flagLabel(flag, own ?? undefined)}</FlagPill>
                    ))}
                  {flags.includes('STEPS_NOT_TICKED') && own?.firstUntickedStep && (
                    <span className="text-caption text-muted-strong">{own.firstUntickedStep}</span>
                  )}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      {checks.flags.length > 0 && (
        <p className="flex flex-wrap gap-2">
          {checks.flags.map((flag) => (
            <FlagPill key={flag}>{flagLabel(flag)}</FlagPill>
          ))}
        </p>
      )}
      {closed && ticket.closedAt && <p className="text-caption text-muted-strong">Closed at {formatClockTime(ticket.closedAt)}</p>}
      {buttons}
      {reason}
    </section>
  );
}
