import { cn } from '@/lib/utils';
import { useGaragePicker } from './useGaragePicker';

export const NO_GARAGE_MESSAGE = 'You have no garage yet. Ask an Admin to add one.';

/** Spec 0046, AC-6: a limited person with no garage sees only their assigned tickets, and this line. */
export function NoGarageNotice({ className }: { className?: string }) {
  const { noGarage } = useGaragePicker();
  if (!noGarage) return null;
  return (
    <p role="status" className={cn('mb-4 rounded-lg border border-border bg-card px-4 py-3 text-body text-muted-strong', className)}>
      {NO_GARAGE_MESSAGE}
    </p>
  );
}
