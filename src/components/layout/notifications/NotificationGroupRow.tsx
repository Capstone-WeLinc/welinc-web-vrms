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
 * group read; the ticket page keeps the history.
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
        <span aria-hidden="true" className="absolute top-1/2 left-2 size-1.5 -translate-y-1/2 rounded-full bg-primary" />
      )}
      <button
        type="button"
        onClick={open}
        className="flex w-full items-center gap-3 py-3 pr-4 pl-5 text-left outline-none hover:bg-accent/60 focus-visible:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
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
              'truncate text-small',
              unread ? 'font-semibold text-foreground' : 'font-normal text-muted-strong',
            )}
          >
            {unread && <span className="sr-only">Unread: </span>}
            {title.before}
            {title.plate && <PlateText plate={title.plate} className="text-small" />}
            {title.after}
          </span>
          {detail && <span className="truncate text-caption text-muted-foreground">{detail}</span>}
        </span>
        <time
          dateTime={latest.createdAt}
          title={formatDateTime(latest.createdAt)}
          className={cn(
            'shrink-0 self-start pt-px text-caption whitespace-nowrap tabular-nums',
            unread ? 'font-medium text-foreground' : 'text-muted-foreground',
          )}
        >
          {rowTime(latest.createdAt)}
        </time>
      </button>
    </li>
  );
}
