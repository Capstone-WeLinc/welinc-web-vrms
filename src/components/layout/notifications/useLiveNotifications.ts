import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { showToast } from '../../../context/toast';
import type { NotificationItem } from '../../../lib/api/notificationsApi';
import { markOpened, onItsTicketPage, toastId, toastKind } from '../../../lib/notifications/liveNotifications';
import { targetPath } from '../../../lib/notifications/notificationDisplay';
import { onNotificationEvent, setNotificationOpener } from '../../../lib/notifications/notificationStore';
import { setTitleCount } from '../../../lib/notifications/tabTitle';

/**
 * Spec 0031, AC-6, AC-15 and AC-17: what a new item does outside the panel. A visible tab shows a
 * toast with an Open button (at most 3 toasts at once, `showToast`'s limit), except on that item's
 * own ticket page; the tab title carries the count; a desktop pop up opens the same way as Open.
 * Items found by a refetch after a gap arrive as `resync`, never as `notification`, so they raise
 * no toast (AC-13).
 */
export function useLiveNotifications(unreadGroups: number) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const path = useRef(pathname);
  useEffect(() => {
    path.current = pathname;
  }, [pathname]);

  useEffect(() => {
    setTitleCount(unreadGroups);
  }, [unreadGroups]);
  useEffect(() => () => setTitleCount(0), []);

  useEffect(() => {
    const open = (item: NotificationItem) => {
      markOpened(item);
      const to = targetPath(item.actionTarget);
      if (to) navigate(to);
    };
    setNotificationOpener(open);
    const off = onNotificationEvent((event) => {
      if (event.type !== 'notification') return;
      if (document.visibilityState !== 'visible') return;
      if (onItsTicketPage(path.current, event.item)) return;
      const { item } = event;
      showToast(item.title, toastKind(item), {
        id: toastId(item),
        body: item.message,
        action: { label: 'Open', onClick: () => open(item) },
      });
    });
    return () => {
      off();
      setNotificationOpener(null);
    };
  }, [navigate]);
}
