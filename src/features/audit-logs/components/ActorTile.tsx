import { InitialsTile } from '@/components/ui/initials-tile';
import { cn } from '@/lib/utils';
import type { AuditRow } from '../../../lib/api/auditApi';

/** People get a round tile; System, VMMS and BMS a square grey one. */
export function ActorTile({ actor, className }: { actor: Pick<AuditRow['actor'], 'name' | 'source'>; className?: string }) {
  const person = actor.source === 'PERSON';
  return (
    <InitialsTile
      name={actor.name}
      shape={person ? 'round' : 'square'}
      className={cn(!person && 'bg-muted text-muted-foreground', className)}
    />
  );
}
