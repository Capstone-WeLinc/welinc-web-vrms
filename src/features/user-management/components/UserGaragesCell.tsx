import type { TeamMember } from '../../../types';
import { hasNoGarage, isLimited } from '../lib/garagesHandled';

/** Spec 0046, AC-8: a limited person's garages by name, or "No garage"; nothing for anyone else. */
export function UserGaragesCell({ user }: { user: TeamMember }) {
  if (!isLimited(user))
    return (
      <span className="text-muted-foreground">
        <span aria-hidden="true">—</span>
        <span className="sr-only">All garages</span>
      </span>
    );
  if (hasNoGarage(user)) return <span className="text-warning">No garage</span>;
  return <span className="min-w-0 break-words">{(user.garages ?? []).map((g) => g.name).join(', ')}</span>;
}
