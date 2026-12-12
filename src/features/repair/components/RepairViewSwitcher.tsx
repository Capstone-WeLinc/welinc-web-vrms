import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control';
import { cn } from '@/lib/utils';
import { countName, countText, type NavCounts } from '../../../components/layout/navItems';
import type { RepairView, RepairViewTab } from '../lib/repairViews';

interface RepairViewSwitcherProps {
  tabs: RepairViewTab[];
  /** The view on now; none (a status picked from the filter) presses no segment. */
  value: RepairView | null;
  counts: NavCounts;
  onChange: (view: RepairView) => void;
}

/**
 * List board r1, board 2 (sidebar A): the views the sidebar's sub pages used to hold, as one
 * segmented control with counts above the filters. Picking one sets `?view=` and keeps the search
 * and filters. A count the server leaves out shows nothing; a hot one is red, like the sidebar.
 */
export function RepairViewSwitcher({ tabs, value, counts, onChange }: RepairViewSwitcherProps) {
  if (tabs.length === 0) return null;
  return (
    <SegmentedControl
      aria-label="Views"
      value={value ?? ''}
      onValueChange={(next) => onChange(next as RepairView)}
      // On a phone two views (a mechanic's) share the width; more scroll sideways. Both stay 44px tall
      className={cn('mb-3 max-md:h-12.5', tabs.length === 2 && 'max-md:flex max-md:w-full max-md:*:flex-1 max-md:*:text-group')}
    >
      {tabs.map((tab) => {
        const count = counts[tab.countKey];
        const showsHot = tab.hot && !!count;
        return (
          <SegmentedControlItem key={tab.view} value={tab.view}>
            {tab.label}
            {count !== undefined && (
              <>
                <span
                  aria-hidden="true"
                  className={cn(
                    'tabular-nums',
                    showsHot ? 'rounded-full bg-destructive px-1.5 text-caption font-semibold text-destructive-foreground' : 'text-caption font-medium text-muted-foreground',
                  )}
                >
                  {countText(count)}
                </span>
                <span className="sr-only">, {countName(tab.countKey, count)}</span>
              </>
            )}
          </SegmentedControlItem>
        );
      })}
    </SegmentedControl>
  );
}
