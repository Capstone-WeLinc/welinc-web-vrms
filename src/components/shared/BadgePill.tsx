import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

// The one pill shared by StatusBadge and PriorityBadge (docs/context/vrms/design.md):
// sentence case like the text around it, a flat tint with coloured text (suite spec 0022, Soft
// square): no ring, no border, no dot.
export function BadgePill({ className, children }: { className: string; children: ReactNode }) {
  return <Badge className={cn(className)}>{children}</Badge>;
}
