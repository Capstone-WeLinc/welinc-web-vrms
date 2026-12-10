import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

function Block({ className }: { className?: string }) {
  return (
    <Card className={cn('gap-3 px-4 md:gap-3 md:px-5', className)}>
      <Skeleton className="h-6 w-40" />
      <Skeleton className="min-h-16 flex-1" />
    </Card>
  );
}

/** AC-25: the board's layout while it loads. */
export function BoardSkeleton({ mechanic }: { mechanic: boolean }) {
  return (
    <div role="status" aria-label="Loading the dashboard" className="flex flex-col gap-3 md:min-h-0 md:flex-1 md:flex-row">
      <div className="flex min-h-0 min-w-0 flex-col gap-3 md:flex-1">
        <Block className={mechanic ? 'h-40 shrink-0' : 'h-56 md:flex-1'} />
        <Block className="h-56 md:flex-1" />
      </div>
      <Block className="h-72 md:h-auto md:w-68 xl:w-80" />
    </div>
  );
}
