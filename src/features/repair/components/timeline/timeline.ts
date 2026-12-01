import type { TimelineCategory, TimelineEvent } from '../../../../lib/api/timelineApi';
import { getTimelineCatalog } from '../../../../lib/api/timelineApi';
import { changeOf } from '../../../audit-logs/lib/auditEvents';

// Spec 0036: pure rules for the ticket timeline, kept out of the components so the redesign can move them.

/** AC-4: the chip labels, in the catalog's order. */
export const CATEGORY_LABEL: Record<TimelineCategory, string> = {
  STATUS: 'Status',
  ASSIGNMENT: 'Assignment',
  EDITS: 'Edits',
  COSTS: 'Costs',
  FILES: 'Files',
  CHECKLIST: 'Checklist',
  KNOWLEDGE: 'Knowledge',
};

/** AC-4: what the request filters by. Every chip on is no filter; none on loads nothing. */
export function categoryFilter(
  all: readonly TimelineCategory[],
  on: ReadonlySet<TimelineCategory>,
): { load: false } | { load: true; categories?: TimelineCategory[] } {
  const picked = all.filter((c) => on.has(c));
  if (picked.length === 0) return { load: false };
  if (picked.length === all.length) return { load: true };
  return { load: true, categories: picked };
}

/** A chip toggled on or off, as a new set. */
export function toggleCategory(on: ReadonlySet<TimelineCategory>, category: TimelineCategory): Set<TimelineCategory> {
  const next = new Set(on);
  if (next.has(category)) next.delete(category);
  else next.add(category);
  return next;
}

/** AC-6: the close entry of a recurring repair carries the "Recurring issue" chip. */
export function isRecurringClose(event: Pick<TimelineEvent, 'type' | 'changes'>, isRepeatRepair: boolean): boolean {
  if (!isRepeatRepair) return false;
  if (event.type !== 'STATUS_CHANGE' && event.type !== 'STATUS_OVERRIDE') return false;
  return changeOf(event, 'repairStatus')?.after === 'CLOSED';
}

/** AC-3: photos show a thumbnail, everything else its name. */
export function isPhotoKind(kind: string): boolean {
  return kind === 'VEHICLE_PHOTO' || kind === 'PROOF';
}

/** One catalog request per page load; a failure is retried on the next call. */
let catalog: Promise<TimelineCategory[]> | null = null;
export function loadTimelineCatalog(): Promise<TimelineCategory[]> {
  catalog ??= getTimelineCatalog()
    .then((rows) => rows.map((r) => r.category))
    .catch((err: unknown) => {
      catalog = null;
      throw err;
    });
  return catalog;
}
