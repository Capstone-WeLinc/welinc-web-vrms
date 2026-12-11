import { Badge } from '@/components/ui/badge';
import { InitialsTile } from '@/components/ui/initials-tile';
import { RoleChip } from '@/components/ui/role-chip';
import { useRoleLabel } from '@/lib/roles';
import type { TeamMember } from '../../../types';
import { getAccountStatus, isTemporaryRole, vrmsRoles } from '../lib/accountStatus';
import { statusText } from '../lib/relativeTime';

/** Name, plus a "You" badge on the signed in user's own row (AC-6, AC-22). */
export function UserNameCell({ user, isSelf }: { user: TeamMember; isSelf: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="font-medium">{user.name}</span>
      {isSelf && (
        <Badge variant="secondary" className="text-muted-strong">
          You
        </Badge>
      )}
    </span>
  );
}

/**
 * Spec 0050, AC-8: initials, name and email, each on one line, cut with an ellipsis and a title.
 */
export function UserPersonCell({ user, isSelf }: { user: TeamMember; isSelf: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <InitialsTile name={user.name} className="size-8" />
      <span className="flex min-w-0 flex-col">
        <span className="flex min-w-0 items-center gap-2">
          <span title={user.name} className="truncate font-medium">
            {user.name}
          </span>
          {isSelf && (
            <Badge variant="secondary" className="shrink-0 text-muted-strong">
              You
            </Badge>
          )}
        </span>
        <span title={user.email} className="truncate text-small text-muted-foreground">
          {user.email}
        </span>
      </span>
    </span>
  );
}

/**
 * The first VRMS role, plus "+{n}" when the user holds more than one, and a Temporary tag when a
 * role comes from a temporary grant (suite spec 0014, task 13a), so nobody takes them for staff.
 */
export function UserRoleCell({ user }: { user: TeamMember }) {
  const roleLabel = useRoleLabel();
  const roles = vrmsRoles(user);
  const [first, ...rest] = roles;
  if (!first) return <span>—</span>;
  const temporary = roles.some((role) => isTemporaryRole(user, role));
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <RoleChip>{roleLabel(first)}</RoleChip>
      {rest.length > 0 && (
        <Badge variant="outline" className="tabular-nums">
          +{rest.length}
        </Badge>
      )}
      {temporary && <Badge variant="outline">Temporary</Badge>}
    </span>
  );
}

/** Spec 0050, AC-1: the Inactive and Deleted tabs' last column, "Deactivated Nov 12, 2026". */
export function UserStatusCell({ user }: { user: TeamMember }) {
  const status = getAccountStatus(user);
  if (status === 'ACTIVE') return null;
  return <span className="whitespace-nowrap text-muted-strong">{statusText(status, user.statusChangedAt)}</span>;
}
