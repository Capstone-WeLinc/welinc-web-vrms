import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '../../ui/popover';
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '../../ui/sheet';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { useAuthStore } from '../../../store/authStore';
import { onNotificationEvent, useBadgeCounts } from '../../../lib/notifications/notificationStore';
import { announcement, badgeText, bellLabel } from '../../../lib/notifications/notificationDisplay';
import { NotificationPanel } from './NotificationPanel';
import { NotificationSettings } from './NotificationSettings';
import { useNotificationPanel } from './useNotificationPanel';
import { useLiveNotifications } from './useLiveNotifications';

const TRIGGER =
  'relative flex size-10 items-center justify-center rounded-full text-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-accent max-sm:size-11';

/**
 * Spec 0031, AC-5 and AC-10 (spec 0027 AC-9b): the 40px round bell in the top bar, left of the
 * system switcher. Its badge counts tickets with unread items (99+ above 99, nothing at 0). The
 * panel is a popover from 640px wide and a bottom sheet below (tap outside or Escape closes it);
 * both return focus to the bell.
 */
export function NotificationBell() {
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const { unread, unreadGroups } = useBadgeCounts(userId);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'inbox' | 'settings'>('inbox');
  const [spoken, setSpoken] = useState('');
  const [params, setParams] = useSearchParams();
  const wide = useMediaQuery('(min-width: 640px)');
  const panel = useNotificationPanel(open);
  const navigate = useNavigate();
  const badge = badgeText(unreadGroups);
  // AC-6, AC-15, AC-17: the tab title, the toasts and what a desktop pop up opens
  useLiveNotifications(unreadGroups);

  // AC-10: new items are announced politely, whether or not the panel is open
  useEffect(
    () =>
      onNotificationEvent((event) => {
        if (event.type === 'notification') setSpoken(announcement(event.item));
      }),
    [],
  );

  const [openedInbox, setOpenedInbox] = useState(false);
  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      panel.onOpen();
      setOpenedInbox(true);
    } else {
      setView('inbox');
      setOpenedInbox(false);
    }
  };
  const go = (path: string | null) => {
    setOpen(false);
    setView('inbox');
    setOpenedInbox(false);
    if (path) navigate(path);
  };

  // AC-24 (Value sourcing, "settings link"): an email's footer opens `?notifications=settings`,
  // which opens the bell on its gear view; the parameter is dropped so a reload doesn't reopen it
  const askedForSettings = params.get('notifications') === 'settings';
  if (askedForSettings && !(open && view === 'settings')) {
    setOpen(true);
    setView('settings');
  }
  useEffect(() => {
    if (!askedForSettings) return;
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete('notifications');
        return next;
      },
      { replace: true },
    );
  }, [askedForSettings, setParams]);

  const trigger = (
    <button type="button" aria-label={bellLabel(unreadGroups)} className={TRIGGER}>
      <Bell aria-hidden="true" className="size-5" />
      {badge && (
        <span
          aria-hidden="true"
          className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 tabular-nums text-caption font-semibold text-primary-foreground ring-2 ring-card"
        >
          {badge}
        </span>
      )}
    </button>
  );
  const content =
    view === 'settings' ? (
      <NotificationSettings
        onBack={() => {
          setView('inbox');
          // Opened straight onto settings (the email link): the inbox hasn't loaded yet
          if (!openedInbox) panel.onOpen();
        }}
        onNavigate={go}
      />
    ) : (
      <NotificationPanel
        panel={panel}
        unread={unread}
        unreadGroups={unreadGroups}
        onNavigate={go}
        onSettings={() => setView('settings')}
        className="min-h-0 flex-1"
      />
    );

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
          <SheetContent side="bottom" showCloseButton={false} className="h-5/6 gap-0 p-0 pb-safe">
            <span aria-hidden="true" className="mx-auto mt-2 mb-0.5 h-1.5 w-10 shrink-0 rounded-full bg-border" />
            <SheetTitle className="sr-only">Notifications</SheetTitle>
            <SheetDescription className="sr-only">Your notifications, newest first</SheetDescription>
            {content}
          </SheetContent>
        </Sheet>
      )}
    </>
  );
}
