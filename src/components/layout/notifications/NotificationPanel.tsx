import type { KeyboardEvent } from 'react';
import { BellRing, Check, Loader2, Settings, TriangleAlert, type LucideIcon } from 'lucide-react';
import { Button } from '../../ui/button';
import { SegmentedControl, SegmentedControlItem } from '../../ui/segmented-control';
import { Skeleton } from '../../ui/skeleton';
import { cn } from '../../../lib/utils';
import type { InboxFilter } from '../../../lib/api/notificationsApi';
import { badgeText } from '../../../lib/notifications/notificationDisplay';
import { NotificationGroupRow } from './NotificationGroupRow';
import { useLoadOnScroll } from './useLoadOnScroll';
import type { NotificationPanelState } from './useNotificationPanel';

const SKELETON_WIDTHS = [
  ['w-7/10', 'w-1/2'],
  ['w-3/5', 'w-2/5'],
  ['w-4/5', 'w-3/5'],
  ['w-2/3', 'w-1/2'],
  ['w-3/4', 'w-1/2'],
];

function LoadingRows() {
  return (
    <ul aria-hidden="true" className="flex flex-col">
      {SKELETON_WIDTHS.map(([title, detail], n) => (
        <li key={n} className="flex items-center gap-3 py-3.5 pr-4 pl-5">
          <Skeleton className="size-9 shrink-0 rounded-lg" />
          <span className="flex flex-1 flex-col gap-1.5">
            <Skeleton className={cn('h-3', title)} />
            <Skeleton className={cn('h-2.5', detail)} />
          </span>
          <Skeleton className="h-2.5 w-8 self-start" />
        </li>
      ))}
    </ul>
  );
}

/** The middle of an empty or failed list: a tinted tile, one line in bold, one muted, a button. */
function Notice({
  icon: Icon,
  tone,
  title,
  text,
  action,
  alert,
}: {
  icon: LucideIcon;
  tone: string;
  title: string;
  text: string;
  action?: { label: string; onClick: () => void };
  alert?: boolean;
}) {
  return (
    <div role={alert ? 'alert' : undefined} className="flex flex-col items-center gap-1.5 px-6 py-12 text-center">
      <span aria-hidden="true" className={cn('mb-1.5 flex size-9 items-center justify-center rounded-lg', tone)}>
        <Icon className="size-4.5" />
      </span>
      <p className="text-body font-semibold text-foreground">{title}</p>
      <p className="max-w-60 text-small text-muted-foreground">{text}</p>
      {action && (
        <Button variant="outline" size="sm" className="mt-2" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  );
}

function Empty({ filter, onShowAll }: { filter: InboxFilter; onShowAll: () => void }) {
  return filter === 'unread' ? (
    <Notice
      icon={Check}
      tone="bg-info-bg text-primary"
      title="You're all caught up"
      text="New assignments, flags and reports will show up here."
      action={{ label: 'Show all', onClick: onShowAll }}
    />
  ) : (
    <Notice
      icon={BellRing}
      tone="bg-info-bg text-primary"
      title="No notifications yet"
      text="When something needs you on a ticket, it shows up here."
    />
  );
}

function Failed({ onRetry }: { onRetry: () => void }) {
  return (
    <Notice
      alert
      icon={TriangleAlert}
      tone="bg-error-bg text-error"
      title="Couldn't load notifications"
      text="Check your connection, then try again."
      action={{ label: 'Try again', onClick: onRetry }}
    />
  );
}

/** A refresh failed while rows are shown: they stay, with a quiet line to try again. */
function FailedRefresh({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex items-center gap-3 border-t border-divider py-3 pr-4 pl-5 text-small text-foreground"
    >
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-error-bg text-error"
      >
        <TriangleAlert className="size-4.5" />
      </span>
      <span className="flex-1">Couldn't refresh your notifications.</span>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

/** Up and Down (and Home, End) move between rows; Tab still reaches each row's read toggle. */
function moveFocus(event: KeyboardEvent<HTMLUListElement>) {
  const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End'];
  if (!keys.includes(event.key)) return;
  const rows = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[data-notification-row]'));
  if (rows.length === 0) return;
  const at = rows.findIndex((row) => row.parentElement?.contains(document.activeElement));
  const next =
    event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? rows.length - 1
        : Math.min(rows.length - 1, Math.max(0, at + (event.key === 'ArrowDown' ? 1 : -1)));
  event.preventDefault();
  rows[next].focus();
}

/**
 * Spec 0031, AC-7 to AC-10: the bell's panel, inside a popover from 640px and a sheet below.
 * All (the default) and Unread, one row per ticket, 20 at a time, Mark all read.
 */
export function NotificationPanel({
  panel,
  unread,
  unreadGroups,
  onNavigate,
  onSettings,
  className,
}: {
  panel: NotificationPanelState;
  /** Unread items: Mark all read is off at 0. */
  unread: number;
  /** Unread rows (tickets), the count on the Unread switch. */
  unreadGroups: number;
  onNavigate: (path: string | null) => void;
  /** Opens the gear's settings view (AC-18). */
  onSettings: () => void;
  className?: string;
}) {
  const { status, groups, filter } = panel;
  const sentinel = useLoadOnScroll<HTMLDivElement>(
    panel.hasMore && !panel.loadingMore && !panel.moreFailed && groups.length > 0,
    () => panel.showMore(),
  );

  return (
    <section aria-label="Notifications" className={cn('flex min-h-0 flex-col', className)}>
      <header className="flex flex-wrap items-center gap-x-2 gap-y-2.5 border-b border-divider py-3 pr-2.5 pl-4 max-sm:pt-1.5 max-sm:pr-3">
        <h2 className="flex-1 truncate text-subheading text-foreground">Notifications</h2>
        <SegmentedControl
          aria-label="Show"
          value={filter}
          onValueChange={(value) => panel.setFilter(value as InboxFilter)}
          className="h-8 max-sm:order-last max-sm:h-10 max-sm:w-full"
        >
          <SegmentedControlItem value="all" className="px-2.5 text-small max-sm:flex-1 max-sm:text-body">
            All
          </SegmentedControlItem>
          <SegmentedControlItem value="unread" className="px-2.5 text-small max-sm:flex-1 max-sm:text-body">
            Unread
            {unreadGroups > 0 && (
              <span className="font-semibold text-primary tabular-nums">{badgeText(unreadGroups)}</span>
            )}
          </SegmentedControlItem>
        </SegmentedControl>
        <Button
          variant="ghost"
          size="sm"
          className="px-2 max-sm:h-11"
          disabled={unread === 0}
          onClick={panel.markAllRead}
        >
          Mark all read
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 max-sm:size-11"
          onClick={onSettings}
          aria-label="Notification settings"
        >
          <Settings aria-hidden="true" />
        </Button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {status === 'loading' && groups.length === 0 ? (
          <LoadingRows />
        ) : status === 'error' && groups.length === 0 ? (
          <Failed onRetry={panel.retry} />
        ) : groups.length === 0 ? (
          <Empty filter={filter} onShowAll={() => panel.setFilter('all')} />
        ) : (
          <>
            <ul className="flex flex-col" onKeyDown={moveFocus}>
              {groups.map((group) => (
                <NotificationGroupRow key={group.key} group={group} panel={panel} onNavigate={onNavigate} />
              ))}
            </ul>
            {status === 'error' && <FailedRefresh onRetry={panel.retry} />}
            <div ref={sentinel} aria-hidden="true" className="h-px" />
            {panel.loadingMore && (
              <p role="status" className="flex justify-center py-3 text-caption text-muted-foreground">
                <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
                <span className="sr-only">Loading older notifications</span>
              </p>
            )}
            {panel.moreFailed && (
              <div className="flex items-center justify-center gap-2 border-t border-divider px-4 py-3 text-caption text-muted-foreground">
                Couldn't load older ones.
                <Button variant="outline" size="sm" onClick={() => panel.showMore(true)}>
                  Try again
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
