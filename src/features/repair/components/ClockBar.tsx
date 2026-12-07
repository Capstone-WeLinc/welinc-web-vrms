import { useEffect, useState, type ReactNode } from 'react';
import { Pause, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { TicketTimeLog } from '../../../types';
import { formatClockTime } from '../../../lib/utils/format';
import { formatLogged } from '../lib/timeLog';

/** Seconds on the viewer's clock now: what was logged, plus the run in progress. */
function elapsed(mine: NonNullable<TicketTimeLog['mine']>, now: number): number {
  if (!mine.running || !mine.startedAt) return mine.loggedSeconds;
  return mine.loggedSeconds + Math.max(0, (now - new Date(mine.startedAt).getTime()) / 1000);
}

function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

interface ClockBarProps {
  /** The viewer's own clock (spec 0039). Without it the bar holds only the buttons and the reason. */
  timeLog?: TicketTimeLog;
  /** Start or Pause the viewer's clock; the button shows only when the page can act on it. */
  onToggle?: () => void;
  /** What the left side says when there is no clock: why the forward move waits, or a note. */
  note?: ReactNode;
  /** The ticket's actions (Send for verification, Start work). */
  children: ReactNode;
}

/**
 * Spec 0039, AC-31 (board TICKET-R6-Mech-A): the mechanic's bar under the title. Pause or Start, the running
 * time with its caption, and the forward move on the right. Without a time log it shrinks to the note and the buttons.
 */
export function ClockBar({ timeLog, onToggle, note, children }: ClockBarProps) {
  const mine = timeLog?.mine ?? null;
  const now = useNow(!!mine?.running);
  return (
    <section aria-label="Your time" className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-status-in-progress-bg p-3">
      {mine ? (
        <>
          {onToggle && (
            <Button variant="outline" onClick={onToggle}>
              {mine.running ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
              {mine.running ? 'Pause' : 'Start'}
            </Button>
          )}
          <div className="flex min-w-0 flex-col">
            <span className="text-heading font-semibold tabular-nums text-foreground">{formatLogged(elapsed(mine, now))}</span>
            <span className="text-caption text-muted-strong">
              {mine.running && mine.startedAt ? `Running since ${formatClockTime(mine.startedAt)}.` : 'Paused.'}
              {mine.pausedOnOther ? ` Your clock on ${mine.pausedOnOther} was paused.` : ''}
            </span>
          </div>
        </>
      ) : (
        <div role="status" className="min-w-0 text-body text-muted-strong">
          {note}
        </div>
      )}
      <div className="ml-auto">{children}</div>
    </section>
  );
}
