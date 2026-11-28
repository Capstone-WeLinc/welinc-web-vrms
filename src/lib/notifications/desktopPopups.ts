import type { NotificationItem } from '../api/notificationsApi';

// Spec 0031, AC-17 and Value sourcing ("Desktop pop up"): an opt in switch kept per browser in
// localStorage, plus the browser's own permission. The stream tab shows a system notification only
// when no VRMS tab of the browser is visible; the item id is its `tag`, so a browser where each
// tab runs its own stream still shows it once.

export const DESKTOP_KEY = 'vrms.desktopNotifications';

export type DesktopState = 'unsupported' | 'denied' | 'off' | 'on';

function supported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

function storedOn(): boolean {
  try {
    return window.localStorage.getItem(DESKTOP_KEY) === 'on';
  } catch {
    return false;
  }
}

function store(on: boolean) {
  try {
    if (on) window.localStorage.setItem(DESKTOP_KEY, 'on');
    else window.localStorage.removeItem(DESKTOP_KEY);
  } catch {
    // Storage blocked: the switch simply doesn't stick
  }
}

/** What the switch shows: on only when this browser chose it and still allows it. */
export function desktopState(): DesktopState {
  if (!supported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return storedOn() && Notification.permission === 'granted' ? 'on' : 'off';
}

/** Turning it on asks the browser's permission; a refusal leaves it off and says so. */
export async function setDesktop(on: boolean): Promise<DesktopState> {
  if (!supported()) return 'unsupported';
  if (!on) {
    store(false);
    return desktopState();
  }
  const answer = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
  store(answer === 'granted');
  return desktopState();
}

/** Shows one item as a system notification; `open` runs when it is clicked. */
export function showDesktop(item: NotificationItem, open: (item: NotificationItem) => void): void {
  if (desktopState() !== 'on') return;
  try {
    const popup = new Notification(item.title, { body: item.message, tag: item.id });
    popup.onclick = () => {
      window.focus();
      open(item);
      popup.close();
    };
  } catch {
    // Some browsers only allow notifications from a service worker: leave the bell to it
  }
}
