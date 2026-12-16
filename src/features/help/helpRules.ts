import type { HelpStep, StepId } from './helpContent';

// Spec 0054: the pure rules behind the help (which step a page ticks, when the dialog and the tips
// open by themselves). The provider and the components only feed them.

export interface HelpProgress {
  welcomeDismissedAt: string | null;
  stepsDone: string[];
  tipsSeen: string[];
}

export const EMPTY_PROGRESS: HelpProgress = { welcomeDismissedAt: null, stepsDone: [], tipsSeen: [] };

/** `sessionStorage` key: the dialog already opened by itself in this tab (AC-1). */
export function autoOpenKey(userId: string): string {
  return `welinc:help:auto:${userId}`;
}

/**
 * AC-5: the steps a pathname ticks (query ignored). `/repairs` ticks Repair tickets or My repairs,
 * whichever the person has; `/repairs/new` and `/repairs/referrals` are not a ticket.
 */
export function stepIdsForPath(pathname: string): StepId[] {
  const parts = pathname.split('/').filter(Boolean);
  const [first, second, third] = parts;
  if (first === 'repairs') {
    if (!second) return ['repairs', 'my-repairs'];
    if (third) return [];
    if (second === 'new') return ['new-repair'];
    if (second === 'referrals') return ['referrals'];
    return ['ticket'];
  }
  if (first === 'reports' && parts.length <= 2) return ['reports'];
  if (first === 'analytics' && parts.length === 1) return ['analytics'];
  if (first === 'knowledge-base') return ['knowledge'];
  if (first === 'users' && parts.length === 1) return ['users'];
  return [];
}

/** The one step of the person's own list this visit ticks, unless it is done already. */
export function stepToMark(pathname: string, mine: readonly HelpStep[], done: readonly string[]): StepId | null {
  const ids = stepIdsForPath(pathname);
  const step = mine.find((s) => ids.includes(s.id));
  return step && !done.includes(step.id) ? step.id : null;
}

export interface WelcomeAutoInput {
  /** The person's shown steps (AC-3). */
  steps: readonly HelpStep[];
  progress: HelpProgress;
  /** This tab already opened it by itself. */
  openedThisSession: boolean;
}

/** AC-1 and AC-6: whether the dialog may still open by itself in this tab, before the page checks. */
export function welcomeMayAutoOpen({ steps, progress, openedThisSession }: WelcomeAutoInput): boolean {
  if (steps.length === 0 || openedThisSession) return false;
  if (progress.welcomeDismissedAt) return false;
  return steps.some((step) => !progress.stepsDone.includes(step.id));
}

/** AC-1: the moment it opens, once the page has loaded and nothing else is open over it. */
export function welcomeOpensNow(mayOpen: boolean, page: PageState): boolean {
  return mayOpen && page.ready && !page.dialogOpen;
}

export interface TipAutoInput {
  seen: boolean;
  /** The Getting started dialog is open now. */
  welcomeOpen: boolean;
  /** The dialog has made up its mind for this page view (opened, or will not open). */
  welcomeDecided: boolean;
  /** The dialog opened by itself in this page view. */
  welcomeOpenedThisView: boolean;
  page: PageState;
}

/** AC-9: a tip opens by itself once, never with the dialog, and waits for the next visit after it. */
export function tipOpensNow(input: TipAutoInput): boolean {
  if (input.seen || input.welcomeOpen || input.welcomeOpenedThisView) return false;
  return input.welcomeDecided && input.page.ready && !input.page.dialogOpen;
}

export interface PageState {
  /** The page has its title and no skeleton, spinner or error left. */
  ready: boolean;
  /** Some other dialog (or a popover) is open. */
  dialogOpen: boolean;
}

interface Queryable {
  querySelector: (selector: string) => unknown;
}

const NOT_READY = '[data-slot="skeleton"], [aria-busy="true"], [role="alert"]';
const OPEN_DIALOG = '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]';

/**
 * AC-1 and AC-9: read from the page itself, so no page has to report in. A page counts as loaded
 * when its `h1` shows and no skeleton, busy region or error (the error panels and list errors are
 * `role="alert"`) is left in `main`.
 */
export function readPageState(main: Queryable | null, doc: Queryable): PageState {
  return {
    ready: !!main && !!main.querySelector('h1') && !main.querySelector(NOT_READY),
    dialogOpen: !!doc.querySelector(OPEN_DIALOG),
  };
}

/** Both sides' ids and the first dismiss date, so a late answer never takes back a newer tick. */
export function mergeProgress(a: HelpProgress, b: HelpProgress): HelpProgress {
  const union = (x: string[], y: string[]) => [...x, ...y.filter((id) => !x.includes(id))];
  return {
    welcomeDismissedAt: a.welcomeDismissedAt ?? b.welcomeDismissedAt,
    stepsDone: union(a.stepsDone, b.stepsDone),
    tipsSeen: union(a.tipsSeen, b.tipsSeen),
  };
}
