import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * A board card: the suite card's surface without its own gap and padding, so each board sets them,
 * and it may shrink inside the one screen layout.
 */
export function BoardCard({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <section
      aria-label={label}
      className={cn('flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border border-transparent bg-card text-card-foreground shadow-card', className)}
    >
      {children}
    </section>
  );
}

/** AC-4: one section failed; the rest of the page stands. */
export function CardError({ label, onRetry, className }: { label: string; onRetry: () => void; className?: string }) {
  return (
    <BoardCard label={label} className={cn('items-center justify-center gap-3 p-5 text-center', className)}>
      <p role="status" className="text-body text-muted-foreground">
        Couldn’t load this.
      </p>
      <Button variant="outline" onClick={onRetry}>
        Try again
      </Button>
    </BoardCard>
  );
}
