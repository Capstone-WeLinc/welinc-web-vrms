import { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, SearchX, UserPlus, Users } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useRoleLabel } from '@/lib/roles';
import { cn } from '@/lib/utils';
import { PageHeader } from '../../../components/layout/PageHeader';
import { confirmStore } from '../../../components/shared/confirm/confirm';
import { DataTable } from '../../../components/shared/data-table/DataTable';
import { lastPage, type RowAction } from '../../../components/shared/data-table/types';
import { getMechanicWorkload } from '../../../lib/api/vrmsConfigApi';
import { useAuthStore } from '../../../store/authStore';
import type { TeamMember } from '../../../types';
import { PersonDialog } from '../components/person/PersonDialog';
import type { CurrentGarages } from '../components/person/GaragesSection';
import { KeyboardHint } from '../components/KeyboardHint';
import { UserListFilters } from '../components/UserListFilters';
import { UserTabs } from '../components/UserTabs';
import { usersColumns } from '../components/usersColumns';
import { useGarageList } from '../hooks/useGarageList';
import { useUserFilters } from '../hooks/useUserFilters';
import { useUsers } from '../hooks/useUsers';
import { useVrmsRoles } from '../hooks/useVrmsRoles';
import { useWorkload } from '../hooks/useWorkload';
import { onMechanicRoster } from '../lib/accountStatus';
import { garageOptions, roleOptions } from '../lib/filterOptions';
import { stillListed } from '../lib/garageUndo';
import { rowFocusRef } from '../lib/focusReturn';
import { NO_GARAGE } from '../lib/personGarages';
import { addUserUrl, manageAccountUrl } from '../lib/portalLinks';
import { hasActiveFilters, nextSort, USERS_PAGE_SIZE, type SortKey } from '../lib/userFilters';
import { buildUserList, rangeText } from '../lib/userList';

/** The open person dialog, with the row as it was when it opened. */
type DialogState = { open: boolean; user: TeamMember | null; session: number };

/**
 * The VRMS team and their work (spec 0050; suite spec 0013, AC-31), behind `team.manage` in
 * App.tsx and on the server. Tabs, filters, sort and page live in the address. Account changes
 * happen in the portal: Manage account and Add user open it in a new tab, and the list refetches
 * when this tab is shown again.
 */
export function UsersPage() {
  const currentUserId = useAuthStore((state) => state.user?.id);
  const isMobile = useIsMobile();
  const roleLabel = useRoleLabel();
  const [dialog, setDialog] = useState<DialogState>({ open: false, user: null, session: 0 });
  // Read by callbacks that run outside render: the debounced search and a refetch.
  const dialogRef = useRef(dialog);
  useEffect(() => {
    dialogRef.current = dialog;
  }, [dialog]);

  const { state, searchText, setSearchText, setFilters, setPage, clearFilters } = useUserFilters(
    () => dialogRef.current.open || confirmStore.getCurrent() !== null,
  );

  // A refetch that drops the open person from the whole list closes their dialog (AC-24).
  const list = useUsers((users) => {
    const { open, user } = dialogRef.current;
    if (!open || !user || stillListed(user.id, users)) return;
    setDialog((current) => ({ ...current, open: false }));
  });

  const openDialog = (user: TeamMember) => setDialog((current) => ({ open: true, user, session: current.session + 1 }));
  const closeDialog = () => setDialog((current) => ({ ...current, open: false }));

  // AC-22: Undo checks the person's values fresh from the server before it writes anything
  const readCurrent = async (authUserId: string): Promise<CurrentGarages | null> => {
    const [users, rows] = await Promise.all([list.refetch(), getMechanicWorkload().catch(() => null)]);
    if (!users) return null;
    const row = rows?.find((r) => r.authUserId === authUserId);
    return { worksAt: rows ? (row ? (row.garage ?? null) : undefined) : undefined, canSee: users.find((u) => u.id === authUserId)?.garages ?? [] };
  };

  const roles = useVrmsRoles();
  const garages = useGarageList();
  const { workload, reload: reloadWorkload } = useWorkload(list.users);

  const view = useMemo(
    () =>
      buildUserList({
        users: list.users,
        workload,
        state,
        roleLabel,
        garageIds: garages?.map((g) => g.id) ?? null,
      }),
    [list.users, workload, state, roleLabel, garages],
  );

  // A page past the end shows the last page; the address stays as it is.
  const total = view.rows.length;
  const shownPage = Math.min(state.page, lastPage(total, USERS_PAGE_SIZE));
  const pageRows = view.rows.slice((shownPage - 1) * USERS_PAGE_SIZE, shownPage * USERS_PAGE_SIZE);

  const dialogFocus = useMemo(() => (dialog.user ? rowFocusRef(dialog.user.id) : undefined), [dialog.user]);

  const rowActions = (user: TeamMember): RowAction[] => [
    ...(onMechanicRoster(user, workload) ? [{ label: 'Open tickets', onSelect: () => openDialog(user) }] : []),
    { label: 'Manage account', hint: 'Opens the portal', externalHref: manageAccountUrl(user.id) },
  ];

  const addUser = (
    <a href={addUserUrl()} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants(), 'w-full md:w-auto')}>
      <UserPlus aria-hidden="true" />
      Add user
      <ExternalLink aria-hidden="true" />
      <span className="sr-only"> (opens the portal in a new tab)</span>
    </a>
  );

  const clearAll = (
    <Button variant="outline" onClick={clearFilters}>
      Clear all
    </Button>
  );
  let empty;
  if (hasActiveFilters(state)) {
    empty = { title: 'No one matches these filters', description: 'Try another search, or clear the filters.', icon: SearchX, action: clearAll };
  } else if (state.tab === 'inactive') {
    empty = { title: 'No inactive people', icon: Users };
  } else if (state.tab === 'deleted') {
    empty = { title: 'No deleted people', icon: Users };
  } else {
    empty = { title: 'No users yet', description: 'Add the first admin or mechanic in the portal.', icon: Users, action: addUser };
  }

  const ready = list.status === 'ready';

  return (
    <div className="flex flex-col md:h-below-topbar">
      <PageHeader
        title="Users"
        context="Your VRMS team and their open work. Account changes happen in the portal."
        action={addUser}
      />

      {list.status !== 'error' && (
        <>
          <UserTabs
            tab={state.tab}
            counts={ready ? view.counts : null}
            onTab={(tab) => setFilters({ tab })}
            noGarage={ready ? view.noGarage : null}
            noGaragePressed={view.noGaragePressed}
            onNoGarage={() => setFilters({ garages: view.noGaragePressed ? [] : [NO_GARAGE] })}
          />
          <UserListFilters
            state={{ ...state, garages: view.garages }}
            searchText={searchText}
            onSearchTextChange={setSearchText}
            onChange={setFilters}
            onClear={clearFilters}
            roleOptions={roleOptions(roles.roles, view.tabUsers, state.roles)}
            garageOptions={garageOptions(garages ?? [])}
            workReady={view.workReady}
            count={ready ? total : null}
          />
        </>
      )}

      <DataTable
        errorKind="page"
        fill
        columns={usersColumns({ currentUserId, isMobile, tab: state.tab, workload })}
        rows={pageRows}
        getRowId={(user) => user.id}
        state={list.status}
        errorMessage={list.errorMessage}
        onRetry={list.retry}
        label="Users"
        onRowClick={openDialog}
        rowActions={rowActions}
        rowActionsLabel={(user) => `Actions for ${user.name}`}
        rowNavigation
        rowHint="Open"
        sort={{ key: view.sort.key, dir: view.sort.dir, onSort: (key) => setFilters(nextSort({ sort: view.sort.key, dir: view.sort.dir }, key as SortKey)) }}
        pagination={{
          page: shownPage,
          pageSize: USERS_PAGE_SIZE,
          total,
          onPageChange: setPage,
          pageInfo: (page) => rangeText(page, USERS_PAGE_SIZE, total),
          hideGoTo: true,
          note: <KeyboardHint />,
        }}
        empty={empty}
      />

      {dialog.user && (
        <PersonDialog
          key={dialog.session}
          open={dialog.open}
          onClose={closeDialog}
          user={dialog.user}
          users={list.users}
          workload={workload}
          garages={garages}
          currentUserId={currentUserId}
          finalFocusRef={dialogFocus}
          onWorkChanged={reloadWorkload}
          // The list landing refetches the workload too (useWorkload follows the list)
          onGaragesSaved={() => void list.refetch()}
          readCurrent={readCurrent}
        />
      )}
    </div>
  );
}
