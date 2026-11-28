import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getGroupedInbox,
  getGroupItems,
  markAllNotificationsRead,
  markNotificationRead,
  markNotificationUnread,
  markTicketNotificationsRead,
  type InboxCounts,
  type InboxFilter,
  type NotificationGroup,
  type NotificationItem,
} from '../../../lib/api/notificationsApi';
import { onNotificationEvent, setBadgeCounts } from '../../../lib/notifications/notificationStore';

// Spec 0031, AC-7 to AC-9: what the open bell shows. The first page loads when the panel opens or
// the tab changes; a new item or a reconnect refetches it. On Unread, a group the person opened
// stays (now read) until the panel closes, so nothing jumps away under the pointer.

type Status = 'loading' | 'ready' | 'error';

/** Items loaded past a group's first five, with the cursor for more. */
type GroupMore = { items: NotificationItem[]; cursor: string | null; loading: boolean; failed: boolean };

function readItem(item: NotificationItem, at: string): NotificationItem {
  return item.isRead ? item : { ...item, isRead: true, readAt: at };
}

function readGroup(group: NotificationGroup, at: string): NotificationGroup {
  return {
    ...group,
    latest: readItem(group.latest, at),
    items: group.items.map((i) => readItem(i, at)),
    unreadCount: 0,
  };
}

/** Newest group first, the same order the server pages in. */
function byLatest(a: NotificationGroup, b: NotificationGroup) {
  return b.latest.createdAt.localeCompare(a.latest.createdAt) || b.key.localeCompare(a.key);
}

export function useNotificationPanel(open: boolean) {
  const [filter, setFilterState] = useState<InboxFilter>('unread');
  const [groups, setGroups] = useState<NotificationGroup[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [moreFailed, setMoreFailed] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [more, setMore] = useState<Record<string, GroupMore>>({});
  // Groups touched since the panel opened: kept on Unread until it closes (AC-7)
  const touched = useRef(new Set<string>());
  const request = useRef(0);
  const groupsRef = useRef(groups);
  useEffect(() => {
    groupsRef.current = groups;
  }, [groups]);

  const applyCounts = (counts: InboxCounts) => setBadgeCounts(counts);

  /** Loads the first page; on failure keeps what is shown and offers Retry (AC-7). */
  const loadFirst = useCallback((which: InboxFilter, keep: 'replace' | 'merge') => {
    const mine = ++request.current;
    if (keep === 'replace') setStatus('loading');
    getGroupedInbox(which)
      .then((page) => {
        if (mine !== request.current) return;
        applyCounts(page.counts);
        setGroups((shown) => {
          if (keep === 'replace') return page.groups;
          const fresh = new Set(page.groups.map((g) => g.key));
          const kept = shown.filter((g) => touched.current.has(g.key) && !fresh.has(g.key));
          return [...page.groups, ...kept].sort(byLatest);
        });
        setCursor(page.nextCursor);
        setStatus('ready');
      })
      .catch(() => {
        if (mine === request.current) setStatus('error');
      });
  }, []);

  /** Opening the panel starts fresh on Unread (the default tab). */
  const onOpen = useCallback(() => {
    touched.current = new Set();
    setFilterState('unread');
    setExpanded(new Set());
    setMore({});
    setMoreFailed(false);
    loadFirst('unread', 'replace');
  }, [loadFirst]);

  const setFilter = (next: InboxFilter) => {
    if (next === filter) return;
    touched.current = new Set();
    setFilterState(next);
    setExpanded(new Set());
    setMore({});
    setMoreFailed(false);
    loadFirst(next, 'replace');
  };

  const retry = () => loadFirst(filter, groups.length ? 'merge' : 'replace');

  const showMore = () => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    setMoreFailed(false);
    const mine = request.current;
    getGroupedInbox(filter, cursor)
      .then((page) => {
        if (mine !== request.current) return;
        applyCounts(page.counts);
        setGroups((shown) => {
          const have = new Set(shown.map((g) => g.key));
          return [...shown, ...page.groups.filter((g) => !have.has(g.key))];
        });
        setCursor(page.nextCursor);
      })
      .catch(() => setMoreFailed(true))
      .finally(() => setLoadingMore(false));
  };

  // AC-11 and AC-13: live items refetch the first page while the panel is open
  useEffect(() => {
    if (!open) return;
    return onNotificationEvent((event) => {
      if (event.type === 'notification') {
        loadFirst(filter, 'merge');
      } else if (event.type === 'resync') {
        loadFirst(filter, 'merge');
      } else if (event.type === 'read') {
        const at = new Date().toISOString();
        setGroups((shown) =>
          shown.map((g) => {
            if (event.all || (event.ticketId && g.ticket?.id === event.ticketId)) return readGroup(g, at);
            const ids = new Set(event.ids ?? []);
            const newlyRead = g.items.filter((i) => ids.has(i.id) && !i.isRead).length;
            if (newlyRead === 0 && !ids.has(g.latest.id)) return g;
            return {
              ...g,
              items: g.items.map((i) => (ids.has(i.id) ? readItem(i, at) : i)),
              latest: ids.has(g.latest.id) ? readItem(g.latest, at) : g.latest,
              unreadCount: Math.max(0, g.unreadCount - newlyRead),
            };
          }),
        );
      } else if (event.type === 'unread') {
        loadFirst(filter, 'merge');
      }
    });
  }, [open, filter, loadFirst]);

  /** AC-8: opening a group or one of its items marks every unread item of the group read. */
  const markGroupRead = (group: NotificationGroup) => {
    touched.current.add(group.key);
    if (group.unreadCount === 0) return;
    const at = new Date().toISOString();
    setGroups((shown) => shown.map((g) => (g.key === group.key ? readGroup(g, at) : g)));
    const call = group.ticket
      ? markTicketNotificationsRead(group.ticket.id)
      : markNotificationRead(group.latest.id);
    call.then(applyCounts).catch(() => {
      // The page they open works either way; the next refetch shows the true state
    });
  };

  /** AC-9: sets one item unread again. */
  const markUnread = (group: NotificationGroup, item: NotificationItem) => {
    touched.current.add(group.key);
    setGroups((shown) =>
      shown.map((g) =>
        g.key === group.key
          ? {
              ...g,
              latest: g.latest.id === item.id ? { ...g.latest, isRead: false, readAt: null } : g.latest,
              items: g.items.map((i) => (i.id === item.id ? { ...i, isRead: false, readAt: null } : i)),
              unreadCount: g.unreadCount + (item.isRead ? 1 : 0),
            }
          : g,
      ),
    );
    setMore((all) => {
      const extra = all[group.key];
      if (!extra) return all;
      return {
        ...all,
        [group.key]: {
          ...extra,
          items: extra.items.map((i) => (i.id === item.id ? { ...i, isRead: false, readAt: null } : i)),
        },
      };
    });
    markNotificationUnread(item.id)
      .then(applyCounts)
      .catch(() => loadFirst(filter, 'merge'));
  };

  const markAllRead = () => {
    const at = new Date().toISOString();
    groupsRef.current.forEach((g) => touched.current.add(g.key));
    setGroups((shown) => shown.map((g) => readGroup(g, at)));
    markAllNotificationsRead()
      .then(applyCounts)
      .catch(() => loadFirst(filter, 'merge'));
  };

  const toggleGroup = (key: string) => {
    touched.current.add(key);
    setExpanded((now) => {
      const next = new Set(now);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  /** Show more inside a group: its items past the first five (AC-7). */
  const showMoreInGroup = (group: NotificationGroup) => {
    if (!group.ticket) return;
    const ticketId = group.ticket.id;
    const current = more[group.key];
    if (current?.loading) return;
    setMore((all) => ({
      ...all,
      [group.key]: { items: current?.items ?? [], cursor: current?.cursor ?? null, loading: true, failed: false },
    }));
    getGroupItems(ticketId, filter, current?.cursor)
      .then((page) => {
        setMore((all) => {
          const before = all[group.key]?.items ?? [];
          const have = new Set([...group.items, ...before].map((i) => i.id));
          return {
            ...all,
            [group.key]: {
              items: [...before, ...page.items.filter((i) => !have.has(i.id))],
              cursor: page.nextCursor,
              loading: false,
              failed: false,
            },
          };
        });
      })
      .catch(() =>
        setMore((all) => ({
          ...all,
          [group.key]: { ...(all[group.key] ?? { items: [], cursor: null }), loading: false, failed: true },
        })),
      );
  };

  return {
    filter,
    setFilter,
    groups,
    status,
    hasMore: cursor !== null,
    loadingMore,
    moreFailed,
    expanded,
    more,
    onOpen,
    retry,
    showMore,
    markGroupRead,
    markUnread,
    markAllRead,
    toggleGroup,
    showMoreInGroup,
  };
}

export type NotificationPanelState = ReturnType<typeof useNotificationPanel>;
