import { BellRing, Loader2, Settings, TriangleAlert } from 'lucide-react';
import { Button } from '../../ui/button';
import { SegmentedControl, SegmentedControlItem } from '../../ui/segmented-control';
import { Skeleton } from '../../ui/skeleton';
import { cn } from '../../../lib/utils';
import type { InboxFilter } from '../../../lib/api/notificationsApi';
import { badgeText } from '../../../lib/notifications/notificationDisplay';
import { NotificationGroupRow } from './NotificationGroupRow';
import { useLoadOnScroll } from './useLoadOnScroll';
import type { NotificationPanelState } from './useNotificationPanel';

function LoadingRows() {
  return (
    <ul aria-hidden="true" className="flex flex-col">
      {[0, 1, 2].map((n) => (
        <li key={n} className="flex gap-3 border-b border-divider px-4 py-3 last:border-b-0">
          <Skeleton className="mt-2 size-2 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-4 w-56" />
            <Skeleton className="h-4 w-full" />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Empty({ filter }: { filter: InboxFilter }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-xl bg-info-bg text-primary">
        <BellRing className="size-5" />
      </span>
      <p className="text-body font-semibold text-foreground">
        {filter === 'unread' ? "You're all caught up" : 'No notifications yet'}
      </p>
      <p className="text-small text-muted-foreground">
        {filter === 'unread'
          ? 'New assignments, send backs and deadlines show up here.'
          : 'When something needs you on a ticket, it shows up here.'}
      </p>
    </div>
  );
}

function Failed({ onRetry, compact }: { onRetry: () => void; compact?: boolean }) {
  return (
    <div
      role="alert"
      className={cn(
        'flex items-center gap-3 text-small text-foreground',
        compact ? 'border-t border-divider px-4 py-3' : 'flex-col px-6 py-10 text-center',
      )}
    >
      <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-error-bg text-error">
        <TriangleAlert className="size-4" />
      </span>
      <span className="flex-1">Couldn't load your notifications.</span>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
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
      <header className="flex items-center gap-2 border-b border-divider py-3 pr-2.5 pl-4">
        <h2 className="flex-1 truncate text-subheading text-foreground">Notifications</h2>
        <SegmentedControl
          aria-label="Show"
          value={filter}
          onValueChange={(value) => panel.setFilter(value as InboxFilter)}
          className="h-8"
        >
          <SegmentedControlItem value="all" className="px-2.5 text-small">
            All
          </SegmentedControlItem>
          <SegmentedControlItem value="unread" className="px-2.5 text-small">
            Unread
            {unreadGroups > 0 && <span className="font-semibold text-primary tabular-nums">{badgeText(unreadGroups)}</span>}
          </SegmentedControlItem>
        </SegmentedControl>
        <Button variant="ghost" size="sm" className="px-2" disabled={unread === 0} onClick={panel.markAllRead}>
          Mark all read
        </Button>
        <Button variant="ghost" size="icon" className="size-8" onClick={onSettings} aria-label="Notification settings">
          <Settings aria-hidden="true" />
        </Button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {status === 'loading' && groups.length === 0 ? (
          <LoadingRows />
        ) : status === 'error' && groups.length === 0 ? (
          <Failed onRetry={panel.retry} />
        ) : groups.length === 0 ? (
          <Empty filter={filter} />
        ) : (
          <>
            <ul className="flex flex-col">
              {groups.map((group) => (
                <NotificationGroupRow key={group.key} group={group} panel={panel} onNavigate={onNavigate} />
              ))}
            </ul>
            {status === 'error' && <Failed onRetry={panel.retry} compact />}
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
