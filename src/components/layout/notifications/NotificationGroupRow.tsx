import { ChevronDown } from 'lucide-react';
import { PlateText } from '../../shared/PlateText';
import { Button } from '../../ui/button';
import { cn } from '../../../lib/utils';
import { formatRelativeTime } from '../../../lib/utils/format';
import { groupContext, targetPath, updatesText } from '../../../lib/notifications/notificationDisplay';
import type { NotificationGroup, NotificationItem } from '../../../lib/api/notificationsApi';
import type { NotificationPanelState } from './useNotificationPanel';

function UnreadDot({ unread }: { unread: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn('mt-2 size-2 shrink-0 rounded-full', unread ? 'bg-primary' : 'bg-transparent')}
    />
  );
}

/**
 * Spec 0031, AC-7 and AC-8: one ticket's notifications. The row shows the plate and ticket
 * number, the newest item's title, message, actor and time, and "N updates". Clicking it opens
 * the target and marks the group read; the chevron opens the group's items instead.
 */
export function NotificationGroupRow({
  group,
  panel,
  onNavigate,
}: {
  group: NotificationGroup;
  panel: NotificationPanelState;
  onNavigate: (path: string | null) => void;
}) {
  const { latest } = group;
  const unread = group.unreadCount > 0;
  const expanded = panel.expanded.has(group.key);
  const extra = panel.more[group.key];
  const items = [...group.items, ...(extra?.items ?? [])];
  const canShowMore = group.ticket !== null && (extra ? extra.cursor !== null : group.itemCount > group.items.length);
  const updates = updatesText(group.itemCount);
  const context = group.ticket ? null : groupContext(latest.actionTarget);
  const open = (item: NotificationItem) => {
    panel.markGroupRead(group);
    onNavigate(targetPath(item.actionTarget, item.data));
  };
  const itemsId = `notification-group-${group.key}`;

  return (
    <li className="border-b border-divider last:border-b-0">
      <div className="flex items-start gap-1 pr-2">
        <button
          type="button"
          onClick={() => open(latest)}
          className="flex min-w-0 flex-1 gap-3 py-3 pl-4 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <UnreadDot unread={unread} />
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            {group.ticket && (
              <span className="flex min-w-0 items-center gap-2">
                <PlateText plate={group.ticket.plate} />
                <span className="truncate font-mono text-caption text-muted-foreground">
                  {group.ticket.repairNumber}
                </span>
              </span>
            )}
            {context && <span className="text-caption font-medium text-muted-foreground">{context}</span>}
            <span className={cn('text-body text-foreground', unread ? 'font-semibold' : 'font-medium')}>
              {latest.title}
            </span>
            <span className="line-clamp-2 text-small text-muted-foreground">{latest.message}</span>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption font-normal text-muted-foreground">
              {latest.actorName && <span>{latest.actorName}</span>}
              <time dateTime={latest.createdAt}>{formatRelativeTime(latest.createdAt)}</time>
              {updates && <span className="font-medium text-muted-strong">{updates}</span>}
            </span>
          </span>
        </button>
        {group.itemCount > 1 && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={itemsId}
            aria-label={expanded ? 'Hide updates' : `Show ${group.itemCount} updates`}
            onClick={() => panel.toggleGroup(group.key)}
            className="mt-2 flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronDown
              aria-hidden="true"
              className={cn(
                'size-5 transition-transform duration-(--duration-fold) ease-enter motion-reduce:transition-none',
                expanded && 'rotate-180',
              )}
            />
          </button>
        )}
      </div>
      {expanded && (
        <ul id={itemsId} className="flex flex-col pb-2 pl-9">
          {items.map((item) => (
            <li key={item.id} className="flex items-start gap-1 pr-2">
              <button
                type="button"
                onClick={() => open(item)}
                className="flex min-w-0 flex-1 gap-2 rounded-lg py-2 pr-2 pl-2 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
              >
                <UnreadDot unread={!item.isRead} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className={cn('text-small text-foreground', item.isRead ? 'font-normal' : 'font-semibold')}>
                    {item.title}
                  </span>
                  <span className="line-clamp-2 text-small text-muted-foreground">{item.message}</span>
                  <time dateTime={item.createdAt} className="text-caption font-normal text-muted-foreground">
                    {formatRelativeTime(item.createdAt)}
                  </time>
                </span>
              </button>
              {item.isRead && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-1 text-muted-strong"
                  onClick={() => panel.markUnread(group, item)}
                >
                  Mark as unread
                </Button>
              )}
            </li>
          ))}
          {canShowMore && (
            <li className="pt-1 pl-2">
              <Button
                variant="link"
                size="sm"
                loading={extra?.loading}
                onClick={() => panel.showMoreInGroup(group)}
              >
                {extra?.failed ? "Couldn't load. Try again" : 'Show more'}
              </Button>
            </li>
          )}
        </ul>
      )}
    </li>
  );
}
