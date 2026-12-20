import type { Modules, PermissionKey } from '../../lib/permissions/keys';

// Spec 0054, Feature design: the Getting started steps, the intro lines and the About this page
// tips, as data. Who sees what follows keys and modules, never a role name (AC-3, AC-4, AC-10).
// The step and tip ids must equal the backend's `HELP_STEP_IDS` and `HELP_TIP_IDS` (help-ids.ts).

export type Can = (key: PermissionKey) => boolean;

export const HELP_STEP_IDS = [
  'repairs',
  'my-repairs',
  'ticket',
  'new-repair',
  'referrals',
  'reports',
  'analytics',
  'knowledge',
  'users',
] as const;
export type StepId = (typeof HELP_STEP_IDS)[number];

export const HELP_TIP_IDS = ['dashboard', 'repairs', 'ticket', 'new-repair', 'referrals', 'history', 'reports', 'knowledge'] as const;
export type TipId = (typeof HELP_TIP_IDS)[number];

/** AC-3: at most this many steps show. */
export const MAX_STEPS = 4;

export interface HelpStep {
  id: StepId;
  title: string;
  line: string;
  /** Where Open goes. `ticket` goes to the first ticket in My repairs when there is one. */
  to: string;
}

interface StepRule extends HelpStep {
  shows: (can: Can, modules: Modules) => boolean;
}

const STEPS: readonly StepRule[] = [
  {
    id: 'repairs',
    title: 'Repair tickets',
    line: 'Every open repair, with filters for status, garage and due date.',
    to: '/repairs',
    shows: (can) => can('ticket.view_all'),
  },
  {
    id: 'my-repairs',
    title: 'My repairs',
    line: 'The trucks you are assigned to, most urgent first.',
    to: '/repairs',
    shows: (can) => can('ticket.view') && !can('ticket.view_all'),
  },
  {
    id: 'ticket',
    title: 'Work a ticket',
    line: 'Start work, tick the steps, add photos and send it for checking.',
    to: '/repairs',
    shows: (can) => can('ticket.work'),
  },
  {
    id: 'new-repair',
    title: 'New repair',
    line: 'Open a ticket for a truck and pick its mechanics.',
    to: '/repairs/new',
    shows: (can) => can('ticket.create'),
  },
  {
    id: 'referrals',
    title: 'Referrals',
    line: 'Trucks VMMMS sends for repair. Accept or reject them here.',
    to: '/repairs/referrals',
    shows: (can) => can('integration.respond'),
  },
  {
    id: 'reports',
    title: 'Reports',
    line: 'Ready made reports you can preview, save and download.',
    to: '/reports',
    shows: (can) => can('reports.view'),
  },
  {
    id: 'analytics',
    title: 'Analytics',
    line: 'How the garages are doing over time.',
    to: '/analytics',
    shows: (can, modules) => modules.analytics && can('analytics.view'),
  },
  {
    id: 'knowledge',
    title: 'Knowledge base',
    line: 'Known fixes for the trouble in front of you.',
    to: '/knowledge-base',
    shows: (can, modules) => modules.knowledge && can('knowledge.view'),
  },
  {
    id: 'users',
    title: 'Users',
    line: 'Who works where, and who has too much on.',
    to: '/users',
    shows: (can) => can('team.manage'),
  },
];

function plain({ id, title, line, to }: StepRule): HelpStep {
  return { id, title, line, to };
}

/** Every step the person's keys allow, in the fixed order (what a visit may tick). */
export function allStepsFor(can: Can, modules: Modules): HelpStep[] {
  return STEPS.filter((step) => step.shows(can, modules)).map(plain);
}

/** AC-3: the steps the dialog shows, the first four that apply. */
export function stepsFor(can: Can, modules: Modules): HelpStep[] {
  return allStepsFor(can, modules).slice(0, MAX_STEPS);
}

/** AC-4: first match wins; never names a role. */
export function introFor(can: Can): string {
  if (can('ticket.work') && !can('ticket.view_all')) return 'Your repairs come to you here. Start with the trucks you are assigned to.';
  if (can('ticket.create')) return 'You run the repair desk: open tickets, assign mechanics and close finished work.';
  if (can('ticket.verify')) return 'You run the garage floor: assign the work, check it and sign it off.';
  if (can('ticket.view_all')) return 'You follow repairs and due dates across the garages, and answer the other systems.';
  return 'Here is where to start.';
}

export interface HelpTip {
  /** The page name, as its title reads. */
  title: string;
  text: string;
}

/** AC-10: the tip text, which may differ by key. Three short sentences at most. */
export function tipFor(id: TipId, can: Can): HelpTip {
  switch (id) {
    case 'dashboard':
      return {
        title: 'Dashboard',
        text: can('ticket.view_all')
          ? "What needs you today: late and due soon repairs, work waiting for sign off and each garage's load. Every number opens the list behind it."
          : 'What you are on now and what comes next. Start the clock here when you begin work.',
      };
    case 'repairs':
      return can('ticket.view_all')
        ? {
            title: 'Repair tickets',
            text: 'Every repair you can see. Filter by status, garage, priority or due date, and open a row for the whole ticket. Your filters stay in the address, so you can share the view.',
          }
        : { title: 'My repairs', text: 'The trucks assigned to you, most urgent first. Open one to start work.' };
    case 'ticket':
      return {
        title: 'Repair ticket',
        text: 'Everything about one repair: its issues and checklist, photos, people, due date and history. What you can change depends on your access; the main action sits at the top right (at the bottom on phones).',
      };
    case 'new-repair':
      return {
        title: 'New ticket',
        text: 'Pick the truck, describe each issue in your own words and choose the mechanics. Similar past fixes show up as you type.',
      };
    case 'referrals':
      return {
        title: 'Referrals',
        text: 'Trucks VMMMS sends for repair. Accepting one opens a ticket in its garage; rejecting it sends your reason back to VMMMS.',
      };
    case 'history':
      return { title: 'Repair history', text: "Closed and cancelled repairs. Search by plate to see a truck's whole repair record." };
    case 'reports':
      return {
        title: 'Reports',
        text: 'Ready made reports. Preview one, save it with your filters, download it or get it by email on a schedule.',
      };
    case 'knowledge':
      return {
        title: 'Knowledge base',
        text: can('knowledge.edit')
          ? "The company's fix library. Write and publish guides, and review what mechanics suggest."
          : "The company's fix library: known fixes with their steps and parts. Suggest a change when a fix worked differently.",
      };
  }
}
