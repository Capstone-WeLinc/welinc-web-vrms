// Spec 0027, AC-2 and AC-4: the sidebar's sub pages are `view` presets of the repair list. A
// preset narrows the list; the other filters and search apply on top. `view=referrals` is the
// page's other tab (spec 0029), not a preset, so it reads as none here.

// Spec 0038, 0001 AC-13: atShop is reached from the dashboard's At outside shops card, not the sidebar
// Spec 0049, AC-20: onhold, every On hold ticket
export const REPAIR_VIEWS = ['open', 'signoff', 'onhold', 'mine', 'active', 'sentBack', 'done', 'atShop'] as const;
export type RepairView = (typeof REPAIR_VIEWS)[number];

/** The page title for each preset (AC-4: the header follows it). */
export const REPAIR_VIEW_TITLES: Record<RepairView, string> = {
  open: 'All open',
  signoff: 'Waiting for sign off',
  onhold: 'On hold',
  mine: 'Assigned to me',
  active: 'In progress',
  sentBack: 'Sent back to me',
  done: 'Done',
  atShop: 'At outside shops',
};

/** The context line under the title for each preset. */
export const REPAIR_VIEW_CONTEXT: Record<RepairView, string> = {
  open: 'Every open repair ticket across every garage.',
  signoff: 'Work sent for verification that you can sign off. Your own tickets are left out.',
  onhold: 'Tickets waiting on parts, an approval or a tool. Late holds first, then the oldest.',
  mine: 'Open tickets you are assigned to.',
  active: 'Your tickets that are assigned, in progress or on hold.',
  sentBack: 'Your tickets a chief sent back for more work.',
  done: 'Your closed tickets.',
  atShop: 'Tickets at an outside shop or waiting for approval of the shop’s cost.',
};

/** The list's header line for a preset: All open names the garage picked in the top bar (spec 0046, AC-12). */
export function repairViewContext(view: RepairView, garage: string | null) {
  if (view === 'open' && garage) return `Every open repair ticket at ${garage}.`;
  return REPAIR_VIEW_CONTEXT[view];
}

/** What an empty preset says (QA, Dec 2026): each view names what would show up in it. */
export const REPAIR_VIEW_EMPTY: Record<RepairView, { title: string; description: string }> = {
  open: { title: 'No open repair tickets', description: 'New tickets show up here.' },
  signoff: { title: 'Nothing waiting for sign off', description: 'Work a mechanic sends for verification shows up here.' },
  onhold: { title: 'No tickets on hold', description: 'Tickets paused for parts, an approval or a tool show up here.' },
  mine: { title: 'No open tickets assigned to you', description: 'Tickets you are assigned to show up here.' },
  active: { title: 'Nothing in progress', description: 'Your assigned, in progress and on hold tickets show up here.' },
  sentBack: { title: 'Nothing sent back to you', description: 'When a chief sends work back for more, it shows up here.' },
  done: { title: 'No closed tickets yet', description: 'Your tickets show up here once they are closed.' },
  atShop: { title: 'No tickets at outside shops', description: 'Tickets sent to an outside shop show up here.' },
};

export interface RepairViewAccess {
  seesAll: boolean;
  inRoster: boolean;
}

/** Which presets this viewer's sidebar offers (the server answers 403 to the rest). */
export function viewAllowed(view: RepairView, access: RepairViewAccess) {
  if (view === 'open' || view === 'signoff' || view === 'onhold' || view === 'atShop') return access.seesAll;
  if (view === 'mine') return access.seesAll && access.inRoster;
  return !access.seesAll;
}

export function readRepairView(raw: string | null): RepairView | null {
  return REPAIR_VIEWS.find((view) => view === raw) ?? null;
}
