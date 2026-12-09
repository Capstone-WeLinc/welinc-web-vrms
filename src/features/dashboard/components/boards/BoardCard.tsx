import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

/** A board card: no inner gap or padding of its own, and it may shrink inside the one screen grid. */
export function BoardCard({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <Card role="region" aria-label={label} className={cn('min-h-0 min-w-0 gap-0 overflow-hidden py-0 md:gap-0 md:py-0', className)}>
      {children}
    </Card>
  );
}

/** AC-4: one section failed; the rest of the page stands. */
export function CardError({ label, onRetry, className }: { label: string; onRetry: () => void; className?: string }) {
  return (
    <BoardCard label={label} className={cn('items-center justify-center gap-3 p-5 text-center md:gap-3', className)}>
      <p role="status" className="text-body text-muted-foreground">
        Couldn’t load this.
      </p>
      <Button variant="outline" onClick={onRetry}>
        Try again
      </Button>
    </BoardCard>
  );
}
