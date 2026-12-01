import { BadgePill } from './BadgePill';

/**
 * Spec 0029, AC-12: a ticket opened from a VMMS referral. Navy tint like an info tile, so it reads
 * as where the ticket came from and never competes with status or priority. Child 0005, AC-30: a
 * fuel anomaly referral has no work order, so it names its source instead.
 */
export function FromVmmsChip({ workOrderNumber, source }: { workOrderNumber?: string | null; source?: 'INSPECTION' | 'FUEL_ANOMALY' | null }) {
  return (
    <BadgePill className="bg-info-bg text-primary">
      {source === 'FUEL_ANOMALY' || !workOrderNumber ? (
        'From VMMS fuel anomaly'
      ) : (
        <>
          From VMMS{' '}
          <span translate="no" className="font-mono whitespace-nowrap">
            {workOrderNumber}
          </span>
        </>
      )}
    </BadgePill>
  );
}

/**
 * Spec 0029 (child 0005), AC-29: the close made an issue category reach the repeat count. Users
 * read it as "Recurring issue"; the API keeps isRepeatRepair.
 */
export function RecurringIssueChip() {
  return <BadgePill className="bg-warning-bg text-warning-text">Recurring issue</BadgePill>;
}
