import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { RemovableChip } from './filterChip';

/**
 * Filters a link brought in (a dashboard bar part, the mechanic's Finished page), as chips that
 * each come off with one press: "Waiting, late left out ×". Same look as the Reports filter chips.
 */
export function RemovableChips({ chips, className }: { chips: RemovableChip[]; className?: string }) {
  if (chips.length === 0) return null;
  return (
    <ul aria-label="Filters from the link" className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {chips.map((chip) => (
        <li key={chip.id}>
          <button
            type="button"
            onClick={chip.onRemove}
            aria-label={`Remove filter: ${chip.label}`}
            className="inline-flex min-h-8 items-center gap-1 rounded-md bg-accent px-2 py-1 text-small font-semibold text-primary outline-none hover:bg-accent/70 focus-visible:ring-2 focus-visible:ring-ring max-md:min-h-11"
          >
            {chip.label}
            <X aria-hidden="true" className="size-3.5" />
          </button>
        </li>
      ))}
    </ul>
  );
}
