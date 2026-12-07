import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Settings2 } from 'lucide-react';

import { cn } from '@/lib/utils';
import type { IssueCategory } from '../../../lib/api/knowledgeApi';
import type { LibraryFilterValues } from '../lib/libraryFilters';

interface SystemRailProps {
  value: LibraryFilterValues;
  systems: IssueCategory[];
  /** Guides per system id in the current view; null until the list answers. */
  counts: Record<string, number> | null;
  /** Whoever can manage categories gets a link to them at the foot. */
  canManage: boolean;
  onChange: (patch: Partial<LibraryFilterValues>) => void;
}

/**
 * The library's left rail: systems only. Suggestions is the one to-do list, and Drafts and Inactive
 * are the toolbar's Status menu. The picked system is a filled row with the count beside it.
 */
export function SystemRail({ value, systems, counts, canManage, onChange }: SystemRailProps) {
  const total = counts ? Object.values(counts).reduce((sum, n) => sum + n, 0) : undefined;

  return (
    <nav aria-label="Categories" className="flex min-h-full flex-col gap-1">
      <p className="px-3 pt-2 pb-1 text-label text-muted-foreground">Categories</p>
      <RailButton pressed={value.system === 'all'} count={total} onClick={() => onChange({ system: 'all' })}>
        All categories
      </RailButton>
      <div aria-hidden="true" className="mx-3 my-1 border-t border-divider" />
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
      {canManage && (
        <Link
          to="/settings/lookups"
          className="mt-auto flex min-h-11 items-center gap-2 rounded-lg border-t border-divider px-3 pt-2 text-body font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring lg:min-h-9"
        >
          <Settings2 aria-hidden="true" className="size-4" />
          Edit categories
        </Link>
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
        'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-body outline-none focus-visible:ring-2 focus-visible:ring-ring lg:min-h-9',
        pressed ? 'bg-primary font-semibold text-primary-foreground' : 'text-foreground hover:bg-accent',
      )}
    >
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {count != null && (
        <span
          className={cn(
            'min-w-6 rounded-pill px-1.5 text-center text-caption tabular-nums',
            pressed ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground',
          )}
        >
          {count}
        </span>
      )}
    </button>
  );
}
