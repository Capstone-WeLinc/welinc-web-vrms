import type { Column } from '../../../components/shared/data-table/types';
import type { MechanicWorkload } from '../../../lib/api/vrmsConfigApi';
import type { TeamMember } from '../../../types';
import { personGarages } from '../lib/personGarages';
import type { UserTab } from '../lib/userFilters';
import { UserPersonCell, UserRoleCell, UserStatusCell } from './UserCells';
import { UserGaragesCell } from './UserGaragesCell';
import { UserWorkCell } from './UserWorkCell';

type ColumnsContext = {
  currentUserId: string | undefined;
  isMobile: boolean;
  tab: UserTab;
  workload: ReadonlyMap<string, MechanicWorkload> | null;
};

/**
 * Spec 0050, AC-1 and AC-6: Name (with email), Role, Garage, and Work in the Active tab or Status in
 * the Inactive and Deleted tabs. Name, Role, Garage and Work sort; Work is off until the workload
 * lands (AC-11). A phone card takes the name and email apart as its title and subtitle.
 */
export function usersColumns({ currentUserId, isMobile, tab, workload }: ColumnsContext): Column<TeamMember>[] {
  const last: Column<TeamMember> =
    tab === 'active'
      ? {
          id: 'work',
          header: 'Work',
          mobile: 'field',
          sortable: workload ? true : 'disabled',
          className: 'w-3/10',
          cell: (user) => <UserWorkCell user={user} workload={workload} />,
        }
      : { id: 'status', header: 'Status', mobile: 'field', className: 'w-3/10', cell: (user) => <UserStatusCell user={user} /> };

  const rest: Column<TeamMember>[] = [
    { id: 'role', header: 'Role', mobile: 'field', sortable: true, className: 'w-1/6', cell: (user) => <UserRoleCell user={user} /> },
    {
      id: 'garage',
      header: 'Garage',
      mobile: 'field',
      sortable: true,
      className: 'w-1/5 max-w-0',
      cell: (user) => <UserGaragesCell view={personGarages(user, workload)} />,
    },
    last,
  ];

  if (isMobile) {
    return [
      { id: 'name', header: 'Name', mobile: 'title', cell: (user) => user.name },
      { id: 'email', header: 'Email', mobile: 'subtitle', cell: (user) => <span className="break-all">{user.email}</span> },
      ...rest,
    ];
  }

  return [
    {
      id: 'name',
      header: 'Name',
      sortable: true,
      className: 'max-w-0',
      cell: (user) => <UserPersonCell user={user} isSelf={user.id === currentUserId} />,
    },
    ...rest,
  ];
}
