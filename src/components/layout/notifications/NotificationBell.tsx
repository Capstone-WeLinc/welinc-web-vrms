import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '../../ui/popover';
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '../../ui/sheet';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { useAuthStore } from '../../../store/authStore';
import { onNotificationEvent, useBadgeCounts } from '../../../lib/notifications/notificationStore';
import { announcement, badgeText, bellLabel } from '../../../lib/notifications/notificationDisplay';
import { NotificationPanel } from './NotificationPanel';
import { useNotificationPanel } from './useNotificationPanel';

const TRIGGER =
  'relative flex size-10 items-center justify-center rounded-full text-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-accent max-sm:size-11';

/**
 * Spec 0031, AC-5 and AC-10 (spec 0027 AC-9b): the 40px round bell in the top bar, left of the
 * system switcher. Its badge counts tickets with unread items (99+ above 99, nothing at 0). The
 * panel is a popover from 640px wide and a full height sheet below; both return focus to the bell.
 */
export function NotificationBell() {
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const { unread, unreadGroups } = useBadgeCounts(userId);
  const [open, setOpen] = useState(false);
  const [spoken, setSpoken] = useState('');
  const wide = useMediaQuery('(min-width: 640px)');
  const panel = useNotificationPanel(open);
  const navigate = useNavigate();
  const badge = badgeText(unreadGroups);

  // AC-10: new items are announced politely, whether or not the panel is open
  useEffect(
    () =>
      onNotificationEvent((event) => {
        if (event.type === 'notification') setSpoken(announcement(event.item));
      }),
    [],
  );

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) panel.onOpen();
  };
  const go = (path: string | null) => {
    setOpen(false);
    if (path) navigate(path);
  };

  const trigger = (
    <button type="button" aria-label={bellLabel(unreadGroups)} className={TRIGGER}>
      <Bell aria-hidden="true" className="size-5" />
      {badge && (
        <span
          aria-hidden="true"
          className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 font-mono text-caption font-semibold text-primary-foreground ring-2 ring-card"
        >
          {badge}
        </span>
      )}
    </button>
  );
  const content = <NotificationPanel panel={panel} unread={unread} onNavigate={go} className="h-full" />;

  return (
    <>
      <p aria-live="polite" className="sr-only">
        {spoken}
      </p>
      {wide ? (
        <Popover open={open} onOpenChange={onOpenChange}>
          <PopoverTrigger asChild>{trigger}</PopoverTrigger>
          <PopoverContent
            align="end"
            aria-label="Notifications"
            className="flex max-h-140 w-100 max-w-(--radix-popover-content-available-width) flex-col overflow-hidden p-0"
          >
            {content}
          </PopoverContent>
        </Popover>
      ) : (
        <Sheet open={open} onOpenChange={onOpenChange}>
          <SheetTrigger asChild>{trigger}</SheetTrigger>
          <SheetContent side="right" className="w-full gap-0 rounded-none p-0 sm:max-w-none">
            <SheetTitle className="sr-only">Notifications</SheetTitle>
            <SheetDescription className="sr-only">Your notifications, newest first</SheetDescription>
            {content}
          </SheetContent>
        </Sheet>
      )}
    </>
  );
}
