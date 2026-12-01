import { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { AuditEventItem } from '../../audit-logs/components/AuditEventItem';
import { eventText } from '../../audit-logs/lib/auditEvents';
import { useLiveRefresh } from '../../../hooks/useLiveRefresh';
import { useMarkSeen } from '../../../hooks/useMarkSeen';
import { getAuditEvents } from '../../../lib/api/auditApi';
import { dayKey, formatClockTime, formatDayHeading } from '../../../lib/utils/format';
import type { AuditEvent } from '../../../types';
import { FoldCard } from './FoldCard';

const PAGE_SIZE = 50;

type Activity =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; events: AuditEvent[]; nextCursor: string | null; more: 'idle' | 'loading' | 'error' };

/** Consecutive events that share a local calendar day; events arrive newest first. */
function byDay(events: AuditEvent[]) {
  const days: { key: string; at: string; events: AuditEvent[] }[] = [];
  for (const event of events) {
    const key = dayKey(event.at);
    const last = days[days.length - 1];
    if (last && last.key === key) last.events.push(event);
    else days.push({ key, at: event.at, events: [event] });
  }
  return days;
}

/** Spec 0024, AC-15: the newest events shown before Show all. */
const RECENT = 5;

/**
 * The ticket's audit events (spec 0004, AC-23) as a folded card (spec 0024, AC-15): closed it shows the
 * newest entry on one line; open it shows the 5 newest, fetched on page load either way.
 * Show all loads the first 50 in their place, then pages on by cursor. The 3 second poll never
 * reloads it; the live refresh (spec 0037) re-reads the newest five only.
 */
export function ActivitySection({ ticketId }: { ticketId: string }) {
  const [all, setAll] = useState(false);
  // AC-15: closed on every visit, never remembered
  const [open, setOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; activity: Activity } | null>(null);
  const key = `${ticketId}:${all ? 'all' : 'recent'}:${attempt}`;
  // A result for another ticket, mode or attempt means this one is still loading
  const activity: Activity = result?.key === key ? result.activity : { status: 'loading' };

  useEffect(() => {
    let cancelled = false;
    getAuditEvents({ ticketId, limit: all ? PAGE_SIZE : RECENT })
      .then((page) => {
        if (!cancelled) setResult({ key, activity: { status: 'ready', events: page.data, nextCursor: all ? page.nextCursor : null, more: 'idle' } });
      })
      .catch(() => {
        if (!cancelled) setResult({ key, activity: { status: 'error' } });
      });
    return () => {
      cancelled = true;
    };
  }, [ticketId, all, attempt, key]);

  // Spec 0037, AC-5: the first page follows live changes; a paged Show all view stays as loaded
  useLiveRefresh(
    () =>
      getAuditEvents({ ticketId, limit: RECENT }).then((page) =>
        setResult((r) =>
          r && r.key === key && r.activity.status === 'ready' && r.activity.events[0]?.id !== page.data[0]?.id
            ? { key, activity: { status: 'ready', events: page.data, nextCursor: null, more: 'idle' } }
            : r,
        ),
      ),
    { enabled: activity.status === 'ready' && !all, mode: 'detail', ticketId },
  );

  /** Today's paging, once Show all has loaded the first page. */
  const loadOlder = () => {
    if (activity.status !== 'ready' || !activity.nextCursor || activity.more === 'loading') return;
    const cursor = activity.nextCursor;
    const update = (change: (current: Extract<Activity, { status: 'ready' }>) => Activity) =>
      setResult((r) => (r && r.key === key && r.activity.status === 'ready' ? { key, activity: change(r.activity) } : r));
    update((current) => ({ ...current, more: 'loading' }));
    getAuditEvents({ ticketId, limit: PAGE_SIZE, cursor })
      .then((page) => update((current) => ({ ...current, events: [...current.events, ...page.data], nextCursor: page.nextCursor, more: 'idle' })))
      .catch(() => update((current) => ({ ...current, more: 'error' })));
  };

  // Show all only when the 5 newest may not be everything
  const canShowAll = !all && activity.status === 'ready' && activity.events.length >= RECENT;

  const now = new Date();
  const panelId = `activity-${ticketId}`;
  const empty = activity.status === 'ready' && activity.events.length === 0;
  const newest = activity.status === 'ready' ? activity.events[0] : undefined;
  // Spec 0037, AC-14: opening the ticket marks it seen up to its newest entry
  useMarkSeen(ticketId, newest?.at);

  // AC-15: the closed line carries the newest entry as plain text (it sits inside the fold button)
  let summary;
  if (activity.status === 'loading') summary = <Skeleton className="inline-block h-4 w-48 align-middle" />;
  else if (activity.status === 'error') summary = <span className="text-muted-foreground">Couldn’t load activity</span>;
  else if (!newest) summary = <span className="text-muted-foreground">No activity yet</span>;
  else
    summary = (
      <span className="text-muted-foreground">
        {eventText(newest)},{' '}
        <time dateTime={newest.at} className="tabular-nums">
          {formatDayHeading(newest.at, now)}, {formatClockTime(newest.at)}
        </time>
      </span>
    );
  const lineAction =
    activity.status === 'error' ? (
      <Button variant="ghost" size="sm" className="h-11 px-2 text-muted-strong md:h-8" onClick={() => setAttempt((n) => n + 1)}>
        Retry
      </Button>
    ) : open && canShowAll ? (
      <Button variant="ghost" size="sm" className="h-11 px-2 text-muted-strong md:h-8" onClick={() => setAll(true)}>
        Show all
      </Button>
    ) : null;

  return (
    <FoldCard
      title="Activity"
      summary={summary}
      open={open}
      onOpenChange={setOpen}
      lineAction={lineAction}
      foldable={!empty && activity.status !== 'error'}
    >
      <div id={panelId} aria-live="polite">
        {activity.status === 'loading' && (
          <div className="flex flex-col gap-4" aria-busy="true">
            {(all ? [0, 1, 2] : [0, 1]).map((row) => (
              <div key={row} className="flex gap-3">
                <Skeleton className="size-8 shrink-0 rounded-full" />
                <div className="flex flex-1 flex-col gap-2 pt-1">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        )}
        {activity.status === 'ready' &&
          (activity.events.length === 0 ? null : (
            <div className="flex flex-col gap-5">
              {byDay(activity.events).map((day) => {
                const headingId = `${panelId}-${day.key}`;
                return (
                  <div key={day.key} className="flex flex-col gap-3">
                    <h3 id={headingId} className="text-body font-semibold text-foreground">
                      {formatDayHeading(day.at, now)}
                    </h3>
                    <ol aria-labelledby={headingId} className="flex flex-col">
                      {day.events.map((event) => (
                        <AuditEventItem key={event.id} event={event} showTicket={false} />
                      ))}
                    </ol>
                  </div>
                );
              })}
              {activity.more === 'error' && (
                <p role="alert" className="inline-flex items-center gap-1.5 text-body text-destructive">
                  <AlertCircle aria-hidden="true" className="size-4" />
                  Couldn’t load older events.
                </p>
              )}
              {activity.nextCursor && (
                <Button variant="outline" className="self-start" loading={activity.more === 'loading'} onClick={loadOlder}>
                  {activity.more === 'error' ? 'Try again' : 'Load older events'}
                </Button>
              )}
            </div>
          ))}
      </div>
    </FoldCard>
  );
}
