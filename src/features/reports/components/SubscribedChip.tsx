import { Mail } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Spec 0041, AC-2: this report already comes to you, and how often. */
export function SubscribedChip({ frequency, className }: { frequency: string; className?: string }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-caption font-semibold text-primary', className)}>
      <Mail aria-hidden="true" className="size-3" />
      <span className="sr-only">Subscribed</span>
      {frequency}
    </span>
  );
}
