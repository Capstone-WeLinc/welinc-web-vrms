import { TriangleAlert } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { noGarageChipText } from '../lib/personGarages';
import { USER_TABS, type UserTab } from '../lib/userFilters';

const LABELS: Record<UserTab, string> = { active: 'Active', inactive: 'Inactive', deleted: 'Deleted' };

interface UserTabsProps {
  tab: UserTab;
  /** Per tab, ignoring the filters; null while the list loads. */
  counts: Record<UserTab, number> | null;
  onTab: (tab: UserTab) => void;
  /** Active people with no garage; null hides the chip (another tab, or the workload hasn't landed). */
  noGarage: number | null;
  /** The Garage filter is exactly No garage. */
  noGaragePressed: boolean;
  onNoGarage: () => void;
}

/**
 * Spec 0050, AC-1 and AC-4: Active, Inactive and Deleted with their counts, and in the Active tab
 * the amber chip that toggles the Garage filter to No garage.
 */
export function UserTabs({ tab, counts, onTab, noGarage, noGaragePressed, onNoGarage }: UserTabsProps) {
  return (
    <div className="mb-4 flex flex-wrap items-end gap-x-6 gap-y-2 border-b">
      <div role="group" aria-label="Account status" className="flex gap-6">
        {USER_TABS.map((t) => {
          const on = t === tab;
          return (
            <button
              key={t}
              type="button"
              aria-pressed={on}
              onClick={() => onTab(t)}
              className={cn(
                '-mb-px inline-flex items-center gap-2 rounded-t-sm border-b-2 pb-2 text-body outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:min-h-11 max-md:items-end',
                on ? 'border-primary font-semibold text-foreground' : 'border-transparent font-medium text-muted-strong hover:text-foreground',
              )}
            >
              {LABELS[t]}
              {counts ? (
                <span className={cn('text-small tabular-nums', on ? 'font-semibold' : 'font-medium text-muted-foreground')}>{counts[t].toLocaleString('en-US')}</span>
              ) : (
                <Skeleton className="h-4 w-5" />
              )}
            </button>
          );
        })}
      </div>
      {noGarage !== null && noGarage > 0 && (
        <button
          type="button"
          aria-pressed={noGaragePressed}
          onClick={onNoGarage}
          className={cn(
            'mb-2 ml-auto inline-flex h-8 items-center gap-1.5 rounded-lg bg-status-pending-bg px-2.5 text-small font-semibold text-warning outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:h-11',
            noGaragePressed && 'ring-1 ring-warning',
          )}
        >
          <TriangleAlert aria-hidden="true" className="size-4" />
          {noGarageChipText(noGarage)}
        </button>
      )}
    </div>
  );
}
