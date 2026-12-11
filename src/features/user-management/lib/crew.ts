import type { MechanicWorkload } from '../../../lib/api/vrmsConfigApi';
import type { TeamMember } from '../../../types';
import { getAccountStatus } from './accountStatus';
import { sortRows } from './workSort';

// Spec 0050, AC-20: a lead's crew, worked out in the browser from the workload plus Can see.

export type CrewMember = { user: TeamMember; row: MechanicWorkload };
export type Crew = { members: CrewMember[]; free: number; occupied: number; emptyText: string };

/** Whether the dialog shows a Crew for this person: an active lead (the workload's isLead). */
export function showsCrew(user: TeamMember, row: MechanicWorkload | undefined) {
  return row?.isLead === true && getAccountStatus(user) === 'ACTIVE';
}

/**
 * Every active, assignable roster person but the lead whose home garage is one the lead can see
 * (any garage when the lead is unlimited; no home garage is never in a crew), busiest first by the
 * Work order, with the free and occupied counts.
 */
export function crewOf(lead: TeamMember, users: readonly TeamMember[], workload: ReadonlyMap<string, MechanicWorkload>): Crew {
  const limited = lead.limited === true;
  const sees = new Set((lead.garages ?? []).map((g) => g.id));
  const members: CrewMember[] = [];
  for (const user of users) {
    const row = workload.get(user.id);
    if (!row || user.id === lead.id || !row.assignable || getAccountStatus(user) !== 'ACTIVE' || !row.garage) continue;
    if (limited && !sees.has(row.garage.id)) continue;
    members.push({ user, row });
  }
  const sorted = sortRows(
    members.map((m) => ({ ...m, roleLabel: '', garages: { kind: 'all' as const }, work: m.row })),
    'work',
    'desc',
  ).map(({ user, row }) => ({ user, row }));
  const occupied = sorted.filter((m) => m.row.occupied).length;

  let emptyText = 'No mechanics have a home garage yet.';
  if (limited) {
    const names = (lead.garages ?? []).map((g) => g.name);
    emptyText = names.length ? `No mechanics have a home garage in ${names.join(', ')} yet.` : 'Give them a garage to see their crew.';
  }
  return { members: sorted, free: sorted.length - occupied, occupied, emptyText };
}
