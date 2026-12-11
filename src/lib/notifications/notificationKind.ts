import {
  ArrowLeftRight,
  Bell,
  BookOpen,
  CalendarClock,
  CircleCheck,
  ClipboardCheck,
  Clock,
  FileText,
  Forward,
  PauseCircle,
  TriangleAlert,
  Undo2,
  UserCheck,
  UserMinus,
  type LucideIcon,
} from 'lucide-react';
import type { NotificationItem } from '../api/notificationsApi';

// The tinted icon tile at the start of a bell row: a small icon per type, so urgent rows stand out
// without labels. Red for what is overdue or critical, amber for what was sent back or refused,
// green for what was approved or closed, navy for what asks you to act, grey for the rest.

export type NotificationTone = 'act' | 'danger' | 'warning' | 'success' | 'neutral';

export type NotificationKind = { icon: LucideIcon; tone: NotificationTone };

const KINDS: Record<string, NotificationKind> = {
  'ticket.assigned': { icon: UserCheck, tone: 'act' },
  'ticket.unassigned': { icon: UserMinus, tone: 'neutral' },
  'transfer.requested': { icon: ArrowLeftRight, tone: 'act' },
  'transfer.approved': { icon: CircleCheck, tone: 'success' },
  'transfer.rejected': { icon: Undo2, tone: 'warning' },
  'outsource.approval_needed': { icon: ClipboardCheck, tone: 'act' },
  'outsource.approved': { icon: CircleCheck, tone: 'success' },
  'outsource.returned': { icon: Undo2, tone: 'warning' },
  'ticket.sent_back': { icon: Undo2, tone: 'warning' },
  'ticket.verify_requested': { icon: ClipboardCheck, tone: 'act' },
  'ticket.verified': { icon: CircleCheck, tone: 'success' },
  'ticket.cancelled': { icon: ArrowLeftRight, tone: 'neutral' },
  'ticket.moved_garage': { icon: ArrowLeftRight, tone: 'neutral' },
  'ticket.status_overridden': { icon: ArrowLeftRight, tone: 'warning' },
  'ticket.override_verification': { icon: ArrowLeftRight, tone: 'warning' },
  'ticket.priority_changed': { icon: ArrowLeftRight, tone: 'neutral' },
  'ticket.due_changed': { icon: CalendarClock, tone: 'neutral' },
  'ticket.due_soon': { icon: Clock, tone: 'warning' },
  'ticket.overdue': { icon: Clock, tone: 'danger' },
  'referral.received': { icon: Forward, tone: 'act' },
  'expedite.received': { icon: Forward, tone: 'warning' },
  'retirement.requested': { icon: ArrowLeftRight, tone: 'neutral' },
  'report.ready': { icon: FileText, tone: 'neutral' },
  'report.subscription_paused': { icon: FileText, tone: 'warning' },
  'knowledge.flag_outcome': { icon: BookOpen, tone: 'success' },
  'timelog.auto_stopped': { icon: Clock, tone: 'neutral' },
  'hold.requested': { icon: PauseCircle, tone: 'act' },
  'hold.confirmed': { icon: PauseCircle, tone: 'success' },
  'hold.rejected': { icon: Undo2, tone: 'warning' },
  'hold.late': { icon: PauseCircle, tone: 'warning' },
};

/**
 * The icon and tint for an item. A type the list doesn't know yet falls back on its severity, and
 * a critical item is always red. VMMS's retirement answer is amber when declined, green when done.
 */
export function notificationKind(item: Pick<NotificationItem, 'type' | 'severity'>): NotificationKind {
  if (item.severity === 'CRITICAL') return { icon: KINDS[item.type]?.icon ?? TriangleAlert, tone: 'danger' };
  if (item.type === 'retirement.decided') {
    return item.severity === 'WARNING' ? { icon: Undo2, tone: 'warning' } : { icon: CircleCheck, tone: 'success' };
  }
  return KINDS[item.type] ?? { icon: item.severity === 'WARNING' ? TriangleAlert : Bell, tone: item.severity === 'WARNING' ? 'warning' : 'neutral' };
}

/** The tile's background and icon colour per tone, from the status tokens. */
export const TONE_CLASS: Record<NotificationTone, string> = {
  act: 'bg-info-bg text-primary',
  danger: 'bg-error-bg text-error',
  warning: 'bg-warning-bg text-warning',
  success: 'bg-success-bg text-success',
  neutral: 'bg-muted text-muted-strong',
};
