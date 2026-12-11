import { legacyReferralsLink } from './referrals';

// Spec 0027, AC-2 and AC-4: the sidebar's sub pages are `view` presets of the repair list. A
// preset narrows the list; the other filters and search apply on top. Referrals from VMMS is its
// own page (`/repairs/referrals`), not a preset.

// Spec 0038, 0001 AC-13: atShop, also a sidebar sub page since the ticket list QA (Dec 2026).
// `done` stays for old links; the mechanic's Finished sub page is Repair history.
// Spec 0049, AC-20: onhold, every On hold ticket
export const REPAIR_VIEWS = ['open', 'signoff', 'onhold', 'mine', 'active', 'sentBack', 'done', 'atShop'] as const;
export type RepairView = (typeof REPAIR_VIEWS)[number];

/** The page title for each preset (AC-4: the header follows it). */
export const REPAIR_VIEW_TITLES: Record<RepairView, string> = {
  open: 'All open',
  signoff: 'Waiting for sign off',
  onhold: 'On hold',
  mine: 'Assigned to me',
  active: 'To do',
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
  active: { title: 'Nothing to do', description: 'Your assigned, in progress and on hold tickets show up here.' },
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

/** The plain list (`/repairs`, the parent's own link) opens the first sub page. */
export function defaultRepairView(access: RepairViewAccess): RepairView {
  return access.seesAll ? 'open' : 'active';
}

/**
 * Ticket list QA (Dec 2026): where `/repairs?…` should go instead, or null to show it. The plain
 * list (the breadcrumb, an old link) and a preset this viewer's sidebar doesn't offer open the
 * first sub page, other filters kept, so the page never shows the parent's duplicate title. A
 * status picked from the filter clears the preset on purpose (it would contradict it), so that
 * list stays as it is. An old Referrals tab link goes to Referrals from VMMS.
 */
export function repairListRedirect(search: string, access: RepairViewAccess & { canRespond: boolean }): string | null {
  const params = new URLSearchParams(search);
  const legacy = access.canRespond ? legacyReferralsLink(params) : null;
  if (legacy) return legacy;
  const raw = params.get('view');
  const view = readRepairView(raw);
  if (view && viewAllowed(view, access)) return null;
  if (!raw && params.has('status')) return null;
  params.set('view', defaultRepairView(access));
  params.delete('referralStatus');
  params.delete('referral');
  return `/repairs?${params.toString()}`;
}

export function readRepairView(raw: string | null): RepairView | null {
  return REPAIR_VIEWS.find((view) => view === raw) ?? null;
}
