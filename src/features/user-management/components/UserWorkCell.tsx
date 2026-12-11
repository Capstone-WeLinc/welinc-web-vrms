import { BadgePill } from '../../../components/shared/BadgePill';
import type { MechanicWorkload } from '../../../lib/api/vrmsConfigApi';
import type { TeamMember } from '../../../types';
import { openCountText } from '../lib/workCopy';
import { WORK_LABELS, WORK_STATE_CLASSES, workStateOf } from '../lib/workload';

/**
 * Spec 0050, AC-7: the Occupied or Free pill, "6 open" (or "No open tickets") and a red "1 overdue",
 * on one line. Off the roster shows nothing visible; before the workload lands, a dash (AC-11).
 */
export function UserWorkCell({ user, workload }: { user: TeamMember; workload: ReadonlyMap<string, MechanicWorkload> | null }) {
  if (!workload)
    return (
      <span className="text-muted-foreground">
        <span aria-hidden="true">—</span>
        <span className="sr-only">Loading</span>
      </span>
    );
  const row = workload.get(user.id);
  if (!row) return <span className="sr-only">Not on the mechanic roster</span>;
  const state = workStateOf(user, workload);
  const overdue = row.overdue ?? 0;
  return (
    <span className="flex min-w-0 items-center gap-2 whitespace-nowrap">
      {state && <BadgePill className={WORK_STATE_CLASSES[state]}>{WORK_LABELS[state]}</BadgePill>}
      <span className="text-small text-muted-foreground tabular-nums">{openCountText(row.total)}</span>
      {overdue > 0 && <span className="text-small font-semibold text-destructive tabular-nums">{overdue} overdue</span>}
    </span>
  );
}
