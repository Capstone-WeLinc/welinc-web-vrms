import { ChevronRight } from 'lucide-react';
import { BadgePill } from './BadgePill';

/**
 * Spec 0029, AC-12: a ticket opened from a VMMS referral. Navy tint like an info tile, so it reads
 * as where the ticket came from and never competes with status or priority. Child 0005, AC-30: a
 * fuel anomaly referral has no work order, so it names its source instead. With `onOpen` it is a
 * button that opens the VMMS inspection (spec 0052, AC-26).
 */
export function FromVmmsChip({
  workOrderNumber,
  source,
  onOpen,
}: {
  workOrderNumber?: string | null;
  source?: 'INSPECTION' | 'FUEL_ANOMALY' | null;
  onOpen?: () => void;
}) {
  const chip = (
    <BadgePill className="bg-info-bg text-primary">
      {source === 'FUEL_ANOMALY' || !workOrderNumber ? (
        'From VMMMS fuel anomaly'
      ) : (
        <>
          From VMMMS{' '}
          <span translate="no" className="font-mono whitespace-nowrap">
            {workOrderNumber}
          </span>
        </>
      )}
      {onOpen && <ChevronRight aria-hidden="true" />}
    </BadgePill>
  );
  if (!onOpen) return chip;
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      title="See the VMMMS inspection"
      onClick={onOpen}
      className="inline-flex items-center rounded-md outline-none transition-opacity duration-150 hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring max-md:min-h-11"
    >
      {chip}
    </button>
  );
}

/**
 * Spec 0029 (child 0005), AC-29: the close made an issue category reach the repeat count. Users
 * read it as "Recurring issue"; the API keeps isRepeatRepair.
 */
export function RecurringIssueChip() {
  return <BadgePill className="bg-error-bg text-error">Came back</BadgePill>;
}
