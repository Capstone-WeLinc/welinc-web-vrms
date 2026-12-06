import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';
import type { IssueCategory } from '../../../lib/api/knowledgeApi';
import { LOOK_AT_VIEWS, type LibraryFilterValues, type LibraryView } from '../lib/libraryFilters';

interface SystemRailProps {
  value: LibraryFilterValues;
  systems: IssueCategory[];
  /** Guides per system id in the current view; null until the list answers. */
  counts: Record<string, number> | null;
  /** Totals for the "To look at" rows; left out for readers, who never see the group. */
  viewCounts?: Partial<Record<LibraryView, number>>;
  isEditor: boolean;
  onChange: (patch: Partial<LibraryFilterValues>) => void;
}

/** The library's left rail: systems, then "To look at" for editors (spec 0044, AC-6). */
export function SystemRail({ value, systems, counts, viewCounts, isEditor, onChange }: SystemRailProps) {
  const total = counts ? Object.values(counts).reduce((sum, n) => sum + n, 0) : undefined;
  const inActive = value.view === 'active';

  return (
    <nav aria-label="Systems" className="flex flex-col gap-0.5">
      <RailButton pressed={inActive && value.system === 'all'} count={total} onClick={() => onChange({ system: 'all', view: 'active' })}>
        All systems
      </RailButton>
      <p className="px-3 pt-3 pb-1 text-label text-muted-foreground">Systems</p>
      {systems.map((system) => (
        <RailButton
          key={system.id}
          pressed={value.system === system.id}
          count={counts ? (counts[system.id] ?? 0) : undefined}
          onClick={() => onChange({ system: system.id })}
        >
          {system.name}
        </RailButton>
      ))}
      {isEditor && (
        <>
          <p className="px-3 pt-3 pb-1 text-label text-muted-foreground">To look at</p>
          {LOOK_AT_VIEWS.map((view) => (
            <RailButton
              key={view.value}
              pressed={value.view === view.value}
              count={viewCounts?.[view.value]}
              onClick={() => onChange({ view: view.value, system: 'all' })}
            >
              {view.label}
            </RailButton>
          ))}
        </>
      )}
    </nav>
  );
}

function RailButton({ pressed, count, onClick, children }: { pressed: boolean; count?: number; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-body outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring lg:min-h-9',
        pressed ? 'bg-info-bg font-semibold text-primary' : 'text-foreground',
      )}
    >
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {count != null && <span className="tabular-nums text-caption text-muted-foreground">{count}</span>}
    </button>
  );
}
