import type { RecurringIssue } from '../../../../lib/api/vrmsConfigApi';

/** Spec 0036, AC-14: "Brakes, 3 repairs in 90 days, last REP-20261102-0004". */
export function recurringHintText(issue: Pick<RecurringIssue, 'categoryName' | 'count' | 'lastRepairNumber'>, windowDays: number): string {
  return `${issue.categoryName}, ${issue.count} repairs in ${windowDays} days, last ${issue.lastRepairNumber}`;
}
