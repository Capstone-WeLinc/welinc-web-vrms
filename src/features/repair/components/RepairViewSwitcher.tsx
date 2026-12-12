import { ViewTabs } from '../../../components/shared/ViewTabs';
import { countName, type NavCounts } from '../../../components/layout/navItems';
import type { RepairView, RepairViewTab } from '../lib/repairViews';

interface RepairViewSwitcherProps {
  tabs: RepairViewTab[];
  /** The view on now; none (a status picked from the filter) presses no tab. */
  value: RepairView | null;
  counts: NavCounts;
  onChange: (view: RepairView) => void;
}

/**
 * List board r1, board 2 (sidebar A): the views the sidebar's sub pages used to hold, above the
 * filters, as underline tabs with counts (Samuel, Dec 2026: calmer than the segmented strip).
 * Picking one sets `?view=` and keeps the search and filters. A count the server leaves out shows
 * nothing; only a hot one is red, like the sidebar.
 */
export function RepairViewSwitcher({ tabs, value, counts, onChange }: RepairViewSwitcherProps) {
  return (
    <ViewTabs
      aria-label="Views"
      className="mb-4"
      value={value}
      onChange={(next) => onChange(next as RepairView)}
      tabs={tabs.map((tab) => {
        const count = counts[tab.countKey];
        return {
          value: tab.view,
          label: tab.label,
          count,
          hot: tab.hot,
          countLabel: count === undefined ? undefined : countName(tab.countKey, count),
        };
      })}
    />
  );
}
