import { useId } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { InitialsTile } from '@/components/ui/initials-tile';
import type { TeamMember } from '../../../../types';
import { getAccountStatus } from '../../lib/accountStatus';
import { manageAccountUrl } from '../../lib/portalLinks';
import { UserRoleCell } from '../UserCells';

const PORTAL_NOTE = 'Name, email, role, reset codes, sessions and deactivation are in the portal.';

interface PersonHeaderProps {
  user: TeamMember;
  isSelf: boolean;
  /** The dialog's title element, as Radix wants it (DialogTitle or SheetTitle). */
  Title: React.ElementType;
  onClose: () => void;
  closeDisabled?: boolean;
}

/**
 * Spec 0050, AC-12: initials, name, role pill (plus Temporary, You, Inactive or Deleted), email, a
 * quiet Manage account ↗ link and Close. The old portal line rides on the link as its title and a
 * hidden description, since a title alone never reaches touch or screen readers.
 */
export function PersonHeader({ user, isSelf, Title, onClose, closeDisabled }: PersonHeaderProps) {
  const noteId = useId();
  const status = getAccountStatus(user);
  return (
    <div className="flex items-start gap-4">
      <InitialsTile name={user.name} size="header" className="size-11" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Title className="truncate text-heading text-foreground" title={user.name}>
          {user.name}
        </Title>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <UserRoleCell user={user} />
          {isSelf && (
            <Badge variant="secondary" className="text-muted-strong">
              You
            </Badge>
          )}
          {status === 'INACTIVE' && <Badge variant="outline">Inactive</Badge>}
          {status === 'DELETED' && <Badge variant="outline">Deleted</Badge>}
          <span title={user.email} className="min-w-0 truncate text-body text-muted-foreground">
            {user.email}
          </span>
        </div>
      </div>
      <a
        href={manageAccountUrl(user.id)}
        target="_blank"
        rel="noopener noreferrer"
        title={PORTAL_NOTE}
        aria-describedby={noteId}
        className="mt-1 inline-flex shrink-0 items-center gap-1.5 rounded-md px-1 text-small font-semibold text-muted-strong outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring max-md:mt-0 max-md:min-h-11"
      >
        Manage account
        <ExternalLink aria-hidden="true" className="size-3.5" />
        <span className="sr-only"> (opens the portal in a new tab)</span>
      </a>
      <span id={noteId} className="sr-only">
        {PORTAL_NOTE}
      </span>
      <Button type="button" variant="ghost" size="icon" aria-label="Close" disabled={closeDisabled} onClick={onClose} className="-mt-1 -mr-2 shrink-0">
        <X aria-hidden="true" />
      </Button>
    </div>
  );
}
