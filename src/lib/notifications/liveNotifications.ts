import { markNotificationRead, markTicketNotificationsRead, type NotificationItem } from '../api/notificationsApi';
import type { ToastType } from '../../context/toast';
import { setBadgeCounts } from './notificationStore';

// Spec 0031, AC-15 and AC-17: the rules behind a new item's toast and pop up, kept out of the
// components so they can be tested on their own.

/** AC-15: no toast when the person is already on that item's ticket page. */
export function onItsTicketPage(pathname: string, item: Pick<NotificationItem, 'repairTicketId'>): boolean {
  if (!item.repairTicketId) return false;
  const match = /^\/repairs\/([^/?#]+)\/?$/.exec(pathname);
  return match !== null && decodeURIComponent(match[1]) === item.repairTicketId;
}

/** Warnings and critical items stay a little longer (8 s), like every warning toast. */
export function toastKind(item: Pick<NotificationItem, 'severity'>): ToastType {
  return item.severity === 'INFO' ? 'info' : 'warning';
}

/** One toast per item: the same item heard twice replaces its toast instead of stacking. */
export function toastId(item: Pick<NotificationItem, 'id'>): string {
  return `notification-${item.id}`;
}

/**
 * AC-8 for toasts and pop ups: opening an item marks every unread item of its group read (its
 * ticket, or the item alone), the same as clicking it in the panel. The page opens either way.
 */
export function markOpened(item: Pick<NotificationItem, 'id' | 'repairTicketId'>): void {
  const call = item.repairTicketId ? markTicketNotificationsRead(item.repairTicketId) : markNotificationRead(item.id);
  call.then(setBadgeCounts).catch(() => {
    // The next refetch shows the true state
  });
}
