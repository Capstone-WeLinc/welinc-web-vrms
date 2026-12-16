import type { Option } from '../lib/options';
import { DECISION_OPTIONS, DUE_RESULTS, DUE_RESULT_LABELS, SOURCING_OPTIONS, YES_NO_OPTIONS } from '../lib/reportView';
import { useFilterOptions } from './useFilterOptions';

export type Choices = (name: string) => Option[];

const STATUS_OPTIONS: Option[] = [
  ['OPEN', 'Open'],
  ['ASSIGNED', 'Assigned'],
  ['IN_PROGRESS', 'In progress'],
  ['ON_HOLD', 'On hold'],
  ['FOR_VERIFICATION', 'For verification'],
  ['OUTSOURCED', 'Outsourced'],
  ['PENDING_APPROVAL', 'Pending approval'],
  ['CLOSED', 'Closed'],
  ['CANCELLED', 'Cancelled'],
].map(([value, label]) => ({ value, label }));

const PRIORITY_OPTIONS: Option[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((v) => ({ value: v, label: v[0] + v.slice(1).toLowerCase() }));
// Snapshots hold open tickets only (the server drops the finished ones)
const SNAPSHOT_STATUSES = STATUS_OPTIONS.slice(0, 7);

/** The choices for one id or value filter on this report. */
export function useChoices({ reportKey, filters, snapshot, withModel }: { reportKey: string; filters: string[]; snapshot: boolean; withModel?: boolean }): Choices {
  const lists = useFilterOptions(filters, reportKey, withModel);
  return (name: string): Option[] => {
    if (name === 'priority') return PRIORITY_OPTIONS;
    if (name === 'status') return snapshot ? SNAPSHOT_STATUSES : STATUS_OPTIONS;
    if (name === 'sourcing') return SOURCING_OPTIONS;
    if (name === 'decision') return DECISION_OPTIONS;
    if (name === 'repeatRepair' || name === 'fixedFirstTime') return YES_NO_OPTIONS;
    if (name === 'dueResult') return (DUE_RESULTS[reportKey] ?? []).map((v) => ({ value: v, label: DUE_RESULT_LABELS[v] ?? v }));
    return lists[name as keyof typeof lists] ?? [];
  };
}

