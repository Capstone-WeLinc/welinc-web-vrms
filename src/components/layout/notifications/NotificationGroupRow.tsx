import { Check, Circle } from 'lucide-react';
import { PlateText } from '../../shared/PlateText';
import { cn } from '../../../lib/utils';
import { formatDateTime } from '../../../lib/utils/format';
import {
  detailText,
  groupContext,
  rowTime,
  targetPath,
  titleParts,
} from '../../../lib/notifications/notificationDisplay';
import { TONE_CLASS, notificationKind } from '../../../lib/notifications/notificationKind';
import type { NotificationGroup } from '../../../lib/api/notificationsApi';
import type { NotificationPanelState } from './useNotificationPanel';

/**
 * Spec 0031, AC-7 and AC-8: one ticket's notifications as one row: a tinted type icon, a plain title with the plate,
 * one muted detail line (with "3 updates" when several sit on the ticket) and the time on the
 * right. Unread shows a small dot and a darker title. Clicking opens the target and marks the
 * group read; the ticket page keeps the history. Mark read or unread shows on hover or focus.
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
  const title = titleParts(latest.title, group.ticket);
  const detail = detailText(latest.message, group.ticket ? null : groupContext(latest.actionTarget), group.itemCount);
  const kind = notificationKind(latest);
  const Icon = kind.icon;
  const open = () => {
    panel.markGroupRead(group);
    onNavigate(targetPath(latest.actionTarget, latest.data));
  };

  return (
    <li className="group/row relative border-t border-divider first:border-t-0">
      {unread && (
        <span
          aria-hidden="true"
          className="absolute top-1/2 left-2 size-1.5 -translate-y-1/2 rounded-full bg-primary"
        />
      )}
      <button
        type="button"
        onClick={open}
        data-notification-row=""
        className="flex w-full items-center gap-3 py-3 pr-4 pl-5 text-left outline-none hover:bg-accent/60 max-sm:min-h-18 max-sm:py-3.5 max-sm:pl-5.5 focus-visible:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <span
          aria-hidden="true"
          className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', TONE_CLASS[kind.tone])}
        >
          <Icon className="size-4.5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span
            className={cn(
              'truncate text-body max-sm:text-base-input',
              unread ? 'font-semibold text-foreground' : 'font-normal text-muted-strong',
            )}
          >
            {unread && <span className="sr-only">Unread: </span>}
            {title.before}
            {title.plate && <PlateText plate={title.plate} className="text-body max-sm:text-base-input" />}
            {title.after}
          </span>
          {detail && <span className="truncate text-small text-muted-foreground max-sm:text-body">{detail}</span>}
        </span>
        <time
          dateTime={latest.createdAt}
          title={formatDateTime(latest.createdAt)}
          className={cn(
            'shrink-0 self-start pt-px text-small whitespace-nowrap tabular-nums sm:group-hover/row:invisible sm:group-focus-within/row:invisible',
            unread ? 'font-medium text-foreground' : 'text-muted-foreground',
          )}
        >
          {rowTime(latest.createdAt)}
        </time>
      </button>
      <button
        type="button"
        aria-label={unread ? 'Mark as read' : 'Mark as unread'}
        title={unread ? 'Mark as read' : 'Mark as unread'}
        onClick={() => (unread ? panel.markGroupRead(group) : panel.markUnread(group, latest))}
        className="pointer-events-none absolute top-3 right-2.5 flex size-8 items-center justify-center rounded-lg border border-border bg-card text-muted-strong opacity-0 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring max-sm:hidden sm:group-hover/row:pointer-events-auto sm:group-hover/row:opacity-100 sm:group-focus-within/row:pointer-events-auto sm:group-focus-within/row:opacity-100"
      >
        {unread ? (
          <Check aria-hidden="true" className="size-4" />
        ) : (
          <Circle aria-hidden="true" className="size-2.5 fill-current" />
        )}
      </button>
    </li>
  );
}
