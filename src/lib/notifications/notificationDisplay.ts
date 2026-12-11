import type { NotificationItem } from '../api/notificationsApi';

// Spec 0031, pure rules for the bell: where an item goes, how the badge reads, and how a group's
// line reads. Kept out of the components so they can be tested on their own.

/**
 * AC-8 and Value sourcing ("Click: target route"): an allow list from `targetType` to a route.
 * An unknown type doesn't navigate.
 */
export function targetPath(target: NotificationItem['actionTarget'], data: NotificationItem['data'] = {}): string | null {
  if (!target) return null;
  switch (target.type) {
    case 'REPAIR_TICKET':
      return `/repairs/${encodeURIComponent(target.id)}`;
    case 'REFERRAL':
      return `/repairs?view=referrals&referral=${encodeURIComponent(target.id)}`;
    // Spec 0041, AC-37: the target id is the subscription's; the report is in the item's data
    case 'REPORT':
      return reportPath(data);
    case 'REPORT_SUBSCRIPTIONS':
      return '/reports#scheduled';
    // The guide an unsafe flag was about (`knowledge.flag_outcome`); the target id is its entry id
    case 'KNOWLEDGE_ENTRY':
      return `/knowledge-base/${encodeURIComponent(target.id)}`;
    default:
      return null;
  }
}

/** The report with the period the send covered, or the saved report it came from. */
function reportPath(data: NotificationItem['data']): string | null {
  const text = (key: string) => (typeof data[key] === 'string' ? (data[key] as string) : '');
  const key = text('reportKey');
  if (!key) return '/reports';
  const params = new URLSearchParams();
  if (text('savedReportId')) params.set('saved', text('savedReportId'));
  if (text('from') && text('to')) {
    params.set('period', 'custom');
    params.set('from', text('from'));
    params.set('to', text('to'));
  }
  const query = params.toString();
  return `/reports/${encodeURIComponent(key)}${query ? `?${query}` : ''}`;
}

/**
 * The line above a group that isn't about a ticket (a ticket group shows its plate and number):
 * where the item lives, so a guide or report item reads in context. Null when there is none.
 */
export function groupContext(target: NotificationItem['actionTarget']): string | null {
  switch (target?.type) {
    case 'KNOWLEDGE_ENTRY':
      return 'Knowledge base';
    case 'REFERRAL':
      return 'Referrals';
    case 'REPORT':
    case 'REPORT_SUBSCRIPTIONS':
      return 'Reports';
    default:
      return null;
  }
}

/** AC-5: the badge text: nothing at 0, `99+` above 99. */
export function badgeText(count: number): string | null {
  if (count <= 0) return null;
  return count > 99 ? '99+' : String(count);
}

/** AC-5: the bell's accessible name says the count. */
export function bellLabel(count: number): string {
  return count > 0 ? `Notifications, ${count} unread` : 'Notifications';
}

/** AC-7: "N updates" when a group holds more than one item. */
export function updatesText(count: number): string | null {
  return count > 1 ? `${count} updates` : null;
}

/** AC-10: what the live region says for a new item. */
export function announcement(item: Pick<NotificationItem, 'title'>): string {
  return `New notification: ${item.title}`;
}
