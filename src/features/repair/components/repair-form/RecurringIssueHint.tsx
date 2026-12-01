import { Callout } from '../../../../components/shared/Callout';
import type { VehicleSummary } from '../../../../lib/api/vrmsConfigApi';
import { useCan } from '../../../../lib/permissions/usePermissions';
import { TruckHistoryLink } from '../truck-history/TruckHistoryLink';
import { recurringHintText } from './recurringHint';

/**
 * Spec 0036, AC-14: the truck's categories that already meet the recurring issue rule, counted on
 * the server with the same rule that marks a ticket. Full readers get a link to the truck history;
 * a mechanic on a new ticket has no open ticket on the truck yet, so the history would refuse them.
 */
export function RecurringIssueHint({ summary }: { summary: VehicleSummary }) {
  const readsHistory = useCan('ticket.view_all', 'vehicle.manage');
  const issues = summary.recurringIssues ?? [];
  if (issues.length === 0 || !summary.repeatWindowDays) return null;
  const windowDays = summary.repeatWindowDays;
  return (
    <Callout tone="info" title={issues.length === 1 ? 'Recurring issue' : 'Recurring issues'}>
      <ul className="flex flex-col gap-0.5">
        {issues.map((issue) => (
          <li key={issue.categoryId}>{recurringHintText(issue, windowDays)}</li>
        ))}
      </ul>
      {readsHistory && (
        <TruckHistoryLink vehicleId={summary.id} plate={summary.plateNumber} className="mt-1 inline-block">
          See the truck history
        </TruckHistoryLink>
      )}
    </Callout>
  );
}
