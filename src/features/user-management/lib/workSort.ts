import type { MechanicWorkload } from '../../../lib/api/vrmsConfigApi';
import type { TeamMember } from '../../../types';
import { getAccountStatus } from './accountStatus';
import type { GarageView } from './personGarages';
import type { SortDir, SortKey } from './userFilters';

// Spec 0050, AC-6: the table's sort keys. Every key ties on name (accent and case insensitive),
// then email; the tie break always reads ascending.

const collator = new Intl.Collator(undefined, { sensitivity: 'base' });

/** What the sort reads for one person. */
export type SortFacts = {
  user: Pick<TeamMember, 'name' | 'email' | 'isActive' | 'deleted'>;
  /** The label the Role column shows (the first VRMS role), or '' when none. */
  roleLabel: string;
  garages: GarageView;
  /** Their workload row; undefined when off the roster (or before the workload lands). */
  work?: Pick<MechanicWorkload, 'total' | 'occupied' | 'overdue'>;
};

export function compareNames(a: SortFacts['user'], b: SortFacts['user']) {
  return collator.compare(a.name.trim(), b.name.trim()) || collator.compare(a.email, b.email);
}

/** Named garages by their first name alphabetically, then "All garages", then "No garage" (then a dash). */
function compareGarages(a: GarageView, b: GarageView) {
  const rank = (v: GarageView) => (v.kind === 'list' ? (v.garages.length ? 0 : 2) : v.kind === 'all' ? 1 : 3);
  const ra = rank(a);
  const rb = rank(b);
  if (ra !== rb) return ra - rb;
  if (a.kind === 'list' && b.kind === 'list' && ra === 0) return collator.compare(a.garages[0].name, b.garages[0].name);
  return 0;
}

/** Roster and active: [overdue, total, occupied], each larger meaning busier. Null sits after either way. */
export function workKey(facts: SortFacts): [number, number, number] | null {
  if (!facts.work || getAccountStatus(facts.user) !== 'ACTIVE') return null;
  return [facts.work.overdue ?? 0, facts.work.total, facts.work.occupied ? 1 : 0];
}

function compareWork(a: SortFacts, b: SortFacts, dir: SortDir) {
  const ka = workKey(a);
  const kb = workKey(b);
  if (!ka || !kb) return ka ? -1 : kb ? 1 : 0;
  for (let i = 0; i < 3; i++) {
    if (ka[i] !== kb[i]) return dir === 'desc' ? kb[i] - ka[i] : ka[i] - kb[i];
  }
  return 0;
}

export function compareRows(a: SortFacts, b: SortFacts, sort: SortKey, dir: SortDir) {
  const flip = dir === 'desc' ? -1 : 1;
  if (sort === 'name') return flip * compareNames(a.user, b.user);
  let primary: number;
  if (sort === 'role') primary = flip * collator.compare(a.roleLabel, b.roleLabel);
  else if (sort === 'garage') primary = flip * compareGarages(a.garages, b.garages);
  else primary = compareWork(a, b, dir);
  return primary || compareNames(a.user, b.user);
}

export function sortRows<T extends SortFacts>(rows: readonly T[], sort: SortKey, dir: SortDir): T[] {
  return [...rows].sort((a, b) => compareRows(a, b, sort, dir));
}
