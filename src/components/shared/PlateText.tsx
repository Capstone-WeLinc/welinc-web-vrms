import { cn } from '@/lib/utils';

// design.md "Plates": a truck's plate as plain text, no border or box (suite spec 0022).
export function PlateText({ plate, className }: { plate: string; className?: string }) {
  return (
    <span translate="no" className={cn('shrink-0 text-small font-semibold tracking-plate whitespace-nowrap text-foreground tabular-nums', className)}>
      {plate.toUpperCase()}
    </span>
  );
}
