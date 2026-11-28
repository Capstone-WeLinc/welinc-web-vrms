import { badgeText } from './notificationDisplay';

// Spec 0031, AC-6: the tab title starts with the bell's count, as `(3) ` before the page title
// (`(99+) ` above 99), and loses the prefix at 0. The page title comes from the breadcrumb trail
// (`Breadcrumbs.tsx`), the count from the bell; whichever changes, the title is put together here.

let base = typeof document === 'undefined' ? '' : document.title;
let count = 0;

export function titleWithCount(page: string, unread: number): string {
  const badge = badgeText(unread);
  return badge ? `(${badge}) ${page}` : page;
}

function apply() {
  if (typeof document !== 'undefined') document.title = titleWithCount(base, count);
}

/** The page's own title, set by the breadcrumb trail. */
export function setPageTitle(title: string): void {
  base = title;
  apply();
}

/** The bell's count (tickets with unread items, like the badge). */
export function setTitleCount(unreadGroups: number): void {
  if (unreadGroups === count) return;
  count = unreadGroups;
  apply();
}
