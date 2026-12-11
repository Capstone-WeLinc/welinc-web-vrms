import type { GarageOption } from '../../../lib/api/vrmsConfigApi';
import type { TeamMember } from '../../../types';
import { sameIds } from './garagesHandled';

// Spec 0050, AC-22 and AC-24: Undo after a garage save, and when a refetch closes the dialog.

/** What a garage save wrote, and the value before it, for Undo. */
export type GarageSave =
  | { field: 'worksAt'; before: GarageOption | null; wrote: GarageOption | null }
  | { field: 'canSee'; before: GarageOption[]; wrote: GarageOption[] };

/**
 * Undo writes the previous value back only while the person's value still matches what the save
 * wrote, judged from the list refetched after the save; otherwise nothing is written.
 */
export function canUndo(save: GarageSave, now: { worksAt: GarageOption | null | undefined; canSee: readonly GarageOption[] | undefined }) {
  if (save.field === 'worksAt') {
    if (now.worksAt === undefined) return false;
    return (now.worksAt?.id ?? null) === (save.wrote?.id ?? null);
  }
  if (!now.canSee) return false;
  return sameIds(
    now.canSee.map((g) => g.id),
    save.wrote.map((g) => g.id),
  );
}

/** "Works at saved: Sta. Rosa", "Can see saved: Marikina, Pulilan", or "… No garage". */
export function savedText(save: GarageSave) {
  const names = save.field === 'worksAt' ? (save.wrote ? [save.wrote.name] : []) : save.wrote.map((g) => g.name);
  return `${save.field === 'worksAt' ? 'Works at' : 'Can see'} saved: ${names.length ? names.join(', ') : 'No garage'}`;
}

/** "Adds Marikina: its tickets show in their lists." for the Can see edit; '' when nothing changed. */
export function canSeeEffect(before: readonly GarageOption[], next: readonly GarageOption[]) {
  const added = next.filter((g) => !before.some((b) => b.id === g.id)).map((g) => g.name);
  const removed = before.filter((g) => !next.some((n) => n.id === g.id)).map((g) => g.name);
  const parts: string[] = [];
  if (added.length) parts.push(`Adds ${added.join(', ')}: ${added.length === 1 ? 'its' : 'their'} tickets show in their lists.`);
  if (removed.length) parts.push(`Removes ${removed.join(', ')}: ${removed.length === 1 ? 'its' : 'their'} tickets leave their lists.`);
  if (next.length === 0 && before.length > 0) parts.push('They will see only tickets assigned to them.');
  return parts.join(' ');
}

/**
 * AC-24: a refetch closes the dialog only when the open person left the whole people list, never
 * because a save moved them out of the current filter.
 */
export function stillListed(openUserId: string, users: readonly Pick<TeamMember, 'id'>[]) {
  return users.some((u) => u.id === openUserId);
}
