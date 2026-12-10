import { History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '../../../components/shared/EmptyState';

const WIDTHS = ['w-1/2', 'w-2/3', 'w-3/5', 'w-1/3', 'w-3/4'];

export function TableSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="flex flex-col overflow-hidden">
      {Array.from({ length: 12 }, (_, index) => (
        <div key={index} className="flex h-11.5 shrink-0 items-center gap-3.5 border-b px-4.5">
          <Skeleton className="h-3 w-10" />
          <Skeleton className="size-7 rounded-full" />
          <Skeleton className="h-3 w-28 max-md:hidden" />
          <div className="flex-1">
            <Skeleton className={`h-3 ${WIDTHS[index % WIDTHS.length]}`} />
          </div>
          <Skeleton className="h-3 w-32 max-md:hidden" />
        </div>
      ))}
    </div>
  );
}

interface AuditEmptyProps {
  recent: boolean;
  /** The one garage picked, if any. */
  garageName: string | undefined;
  onSearch30Days: () => void;
  onClearAll: () => void;
  /** Absent when the person has only the one garage. */
  onShowAllGarages?: () => void;
}

export function AuditEmpty({ recent, garageName, onSearch30Days, onClearAll, onShowAllGarages }: AuditEmptyProps) {
  const hint = recent ? 'Remove a filter above, or look further back.' : 'Remove a filter to see more.';
  return (
    <EmptyState
      icon={History}
      title="No changes match these filters"
      description={garageName ? `Only ${garageName} is shown. ${hint}` : hint}
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="outline" className="max-md:h-11" onClick={recent ? onSearch30Days : onClearAll}>
            {recent ? 'Search the last 30 days' : 'Clear all'}
          </Button>
          {garageName && onShowAllGarages && (
            <Button variant="outline" className="max-md:h-11" onClick={onShowAllGarages}>
              Show all garages
            </Button>
          )}
        </div>
      }
    />
  );
}
