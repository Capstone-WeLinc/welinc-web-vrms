import { useEffect, useState, type ReactNode } from 'react';
import { Pause, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { TicketTimeLog } from '../../../types';
import { formatClockTime } from '../../../lib/utils/format';
import { formatLogged, myClockState } from '../lib/timeLog';

function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 10_000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

interface ClockBarProps {
  /** The ticket's time log (spec 0039). Without `can.clock` the bar holds only the buttons and the reason. */
  timeLog?: TicketTimeLog;
  /** Browser timestamp when the ticket response arrived, for ticking without subtracting server timestamps. */
  loadedAt: number;
  /** Start or Pause the viewer's clock; the button shows only when the page can act on it. */
  onToggle?: () => void;
  /** Disables the Start/Pause button while a start or pause request is in flight. */
  busy?: boolean;
  /** Plate whose running clock was paused when this ticket's clock started, kept until the page is left. */
  switchedPlate?: string | null;
  /** What the left side says when there is no clock: why the forward move waits, or a note. */
  note?: ReactNode;
  /** The ticket's actions (Send for verification, Start work). */
  children: ReactNode;
}

/**
 * Spec 0039, AC-31 (board TICKET-R6-Mech-A): the mechanic's bar under the title. Pause or Start, the running
 * time with its caption, and the forward move on the right. Without `can.clock` it shrinks to the note and the buttons.
 */
export function ClockBar({ timeLog, loadedAt, onToggle, busy = false, switchedPlate, note, children }: ClockBarProps) {
  const running = Boolean(timeLog?.can.clock && timeLog.myRunningEntryId != null);
  const now = useNow(running);
  const mine = myClockState(timeLog, loadedAt, Math.max(now, loadedAt));
  return (
    <section aria-label="Your time" className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-status-in-progress-bg p-3">
      {mine ? (
        <>
          {onToggle && (
            <Button variant="outline" disabled={busy} onClick={onToggle}>
              {mine.running ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
              {mine.running ? 'Pause' : 'Start'}
            </Button>
          )}
          <div className="flex min-w-0 flex-col">
            <span className="text-heading font-semibold tabular-nums text-foreground">{formatLogged(mine.seconds)}</span>
            <span className="text-caption text-muted-strong">
              {mine.running && mine.runningSince ? `Running since ${formatClockTime(mine.runningSince)}.` : 'Paused.'}
              {switchedPlate ? ` Your clock on ${switchedPlate} was paused.` : ''}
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
