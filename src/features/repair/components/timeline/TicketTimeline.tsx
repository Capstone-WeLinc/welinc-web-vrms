import { Fragment, useId, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { RecurringIssueChip } from '../../../../components/shared/FromVmmsChip';
import { AuditEventItem } from '../../../audit-logs/components/AuditEventItem';
import { eventText } from '../../../audit-logs/lib/auditEvents';
import { dayKey, formatClockTime, formatDayHeading } from '../../../../lib/utils/format';
import type { TimelineCategory, TimelineEvent } from '../../../../lib/api/timelineApi';
import { useFlashPhase } from '../../../../hooks/useFlashPhase';
import { useMarkSeen } from '../../../../hooks/useMarkSeen';
import { useAuthStore } from '../../../../store/authStore';
import { FoldCard } from '../FoldCard';
import { TimelineFileView } from './TimelineFileView';
import { CATEGORY_LABEL, isRecurringClose, newSinceIds, toggleCategory } from './timeline';
import { useTicketTimeline, useTimelineCatalog, type TimelineState } from './useTicketTimeline';

const PAGE_SIZE = 50;
/** Spec 0024, AC-15: the newest events shown before Show all. */
const RECENT = 5;

/** Consecutive events that share a local calendar day; events arrive newest first. */
function byDay(events: TimelineEvent[]) {
  const days: { key: string; at: string; events: TimelineEvent[] }[] = [];
  for (const event of events) {
    const key = dayKey(event.at);
    const last = days[days.length - 1];
    if (last && last.key === key) last.events.push(event);
    else days.push({ key, at: event.at, events: [event] });
  }
  return days;
}

interface TicketTimelineProps {
  ticketId: string;
  /**
   * `card`: the ticket page's folded Activity card (spec 0024, AC-15), closed on every visit, the 5
   * newest when opened, Show all for the rest. `inline`: inside the truck history, every entry by page. `panel`:
   * the ticket page's Activity drawer: the same list as `inline`, and it marks the ticket seen like the card.
   */
  variant: 'card' | 'inline' | 'panel';
}

/**
 * Spec 0036: a ticket's timeline for anyone who can open the ticket. One line per entry that
 * expands to its changes, note and file (AC-3), the category chips (AC-4), the recurring mark on
 * the close (AC-6), and loading, error and empty states (AC-15). Self contained, so the ticket
 * page redesign can move it.
 */
export function TicketTimeline({ ticketId, variant }: TicketTimelineProps) {
  const card = variant === 'card';
  // AC-15 of spec 0024: closed on every visit, never remembered
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(!card);
  // AC-4: every chip starts on, and the choice is not remembered
  const [off, setOff] = useState<ReadonlySet<TimelineCategory>>(new Set());
  const catalog = useTimelineCatalog();
  const { state, lastSeenAt, retry, loadOlder } = useTicketTimeline(ticketId, { limit: all ? PAGE_SIZE : RECENT, paged: all, catalog, off });
  const myId = useAuthStore((s) => s.user?.id);
  // AC-5: what someone else added since this person last looked, from the visit's first seen time
  const fresh = state.status === 'ready' ? newSinceIds(state.events, lastSeenAt, myId) : new Set<string>();
  const newest = state.status === 'ready' ? state.events[0] : undefined;
  // Spec 0037, AC-14: the ticket page marks the ticket seen up to its newest entry, after the first
  // load has read the old seen time (the truck history's inline timelines don't)
  useMarkSeen(ticketId, card || variant === 'panel' ? newest?.at : undefined);

  const body = (
    <TimelineBody
      ticketId={ticketId}
      state={state}
      catalog={catalog}
      off={off}
      onToggle={(category) => setOff((current) => toggleCategory(current, category))}
      onRetry={retry}
      onLoadOlder={loadOlder}
      skeletonRows={all ? 3 : 2}
      fresh={fresh}
    />
  );
  if (!card) return body;

  // Show all only when the 5 newest may not be everything
  const canShowAll = !all && state.status === 'ready' && state.events.length >= RECENT;
  const now = new Date();
  const filtered = off.size > 0;

  let summary;
  if (state.status === 'loading') summary = <Skeleton className="inline-block h-4 w-48 align-middle" />;
  else if (state.status === 'error') summary = <span className="text-muted-foreground">Couldn’t load activity</span>;
  else if (state.status === 'idle') summary = <span className="text-muted-foreground">Every category is off</span>;
  else if (!newest) summary = <span className="text-muted-foreground">{filtered ? 'No events in these categories' : 'No events yet'}</span>;
  else
    summary = (
      <span className="text-muted-foreground">
        {eventText(newest)},{' '}
        <time dateTime={newest.at} className="tabular-nums">
          {formatDayHeading(newest.at, now)}, {formatClockTime(newest.at)}
        </time>
        {/* AC-5: how many entries are new since the last visit (no dot separators on the ticket page) */}
        {fresh.size > 0 && <span className="ml-2 font-medium text-primary">{fresh.size} new</span>}
      </span>
    );
  const lineAction =
    state.status === 'error' ? (
      <Button variant="ghost" size="sm" className="h-11 px-2 text-muted-strong md:h-8" onClick={retry}>
        Retry
      </Button>
    ) : open && canShowAll ? (
      <Button variant="ghost" size="sm" className="h-11 px-2 text-muted-strong md:h-8" onClick={() => setAll(true)}>
        Show all
      </Button>
    ) : null;
  // An empty ticket has nothing to open; a filtered one keeps its chips reachable
  const empty = state.status === 'ready' && state.events.length === 0 && !filtered;

  return (
    <FoldCard title="Activity" summary={summary} open={open} onOpenChange={setOpen} lineAction={lineAction} foldable={!empty && state.status !== 'error'}>
      {body}
    </FoldCard>
  );
}

interface TimelineBodyProps {
  ticketId: string;
  state: TimelineState;
  catalog: TimelineCategory[] | null;
  off: ReadonlySet<TimelineCategory>;
  onToggle: (category: TimelineCategory) => void;
  onRetry: () => void;
  onLoadOlder: () => void;
  skeletonRows: number;
  /** AC-5: the ids new since the last visit; the divider sits above the first of them. */
  fresh: ReadonlySet<string>;
}

/** AC-7: one entry with the landing flash when a live reload added it. */
function TimelineEntry({ stamp, ...props }: Parameters<typeof AuditEventItem>[0] & { stamp: number | undefined }) {
  const flash = useFlashPhase(stamp ?? null);
  return <AuditEventItem {...props} flash={flash} />;
}

function NewSinceDivider() {
  return (
    <li role="separator" aria-label="New since you last looked" className="flex items-center gap-3 pb-4">
      <span aria-hidden="true" className="h-px flex-1 bg-primary/40" />
      <span aria-hidden="true" className="text-caption font-semibold text-primary">
        New since you last looked
      </span>
      <span aria-hidden="true" className="h-px flex-1 bg-primary/40" />
    </li>
  );
}

function TimelineBody({ ticketId, state, catalog, off, onToggle, onRetry, onLoadOlder, skeletonRows, fresh }: TimelineBodyProps) {
  const panelId = useId();
  const now = new Date();
  // Entries come newest first, so the first new one heads the new group
  const firstFresh = state.status === 'ready' ? state.events.find((e) => fresh.has(e.id))?.id : undefined;
  return (
    <div className="flex flex-col gap-4">
      {catalog && catalog.length > 0 && (
        <div role="group" aria-label="Show events by category" className="flex flex-wrap gap-2">
          {catalog.map((category) => {
            const on = !off.has(category);
            return (
              <Button
                key={category}
                type="button"
                size="sm"
                variant={on ? 'default' : 'outline'}
                aria-pressed={on}
                className="h-11 rounded-full px-4 md:h-9"
                onClick={() => onToggle(category)}
              >
                {CATEGORY_LABEL[category]}
              </Button>
            );
          })}
        </div>
      )}
      <div aria-live="polite">
        {state.status === 'idle' && <p className="text-body text-muted-foreground">Turn on a category to see its events</p>}
        {state.status === 'loading' && (
          <div className="flex flex-col gap-4" aria-busy="true">
            {Array.from({ length: skeletonRows }, (_, row) => (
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
        {state.status === 'error' && (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-body text-destructive">
            <span className="inline-flex items-center gap-1.5">
              <AlertCircle aria-hidden="true" className="size-4" />
              Couldn’t load the timeline.
            </span>
            <Button variant="outline" size="sm" onClick={onRetry}>
              Retry
            </Button>
          </div>
        )}
        {state.status === 'ready' && state.events.length === 0 && (
          <p className="text-body text-muted-foreground">{off.size > 0 ? 'No events in these categories' : 'No events yet'}</p>
        )}
        {state.status === 'ready' && state.events.length > 0 && (
          <div className="flex flex-col gap-5">
            {byDay(state.events).map((day) => {
              const headingId = `${panelId}-${day.key}`;
              return (
                <div key={day.key} className="flex flex-col gap-3">
                  <h3 id={headingId} className="text-body font-semibold text-foreground">
                    {formatDayHeading(day.at, now)}
                  </h3>
                  <ol aria-labelledby={headingId} className="flex flex-col">
                    {day.events.map((event) => (
                      <Fragment key={event.id}>
                        {event.id === firstFresh && <NewSinceDivider />}
                        <TimelineEntry
                          stamp={state.flash[event.id]}
                          event={event}
                          showTicket={false}
                          collapsible
                          aside={isRecurringClose(event, state.isRepeatRepair) ? <RecurringIssueChip /> : undefined}
                          extra={event.file ? <TimelineFileView ticketId={ticketId} file={event.file} /> : undefined}
                        />
                      </Fragment>
                    ))}
                  </ol>
                </div>
              );
            })}
            {state.more === 'error' && (
              <p role="alert" className="inline-flex items-center gap-1.5 text-body text-destructive">
                <AlertCircle aria-hidden="true" className="size-4" />
                Couldn’t load older events.
              </p>
            )}
            {state.nextCursor && (
              <Button variant="outline" className="self-start" loading={state.more === 'loading'} onClick={onLoadOlder}>
                {state.more === 'error' ? 'Try again' : 'Load older events'}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
