import { useRef, useState } from 'react';
import { confirm } from '../../../../components/shared/confirm/confirm';
import { useToast } from '../../../../context/toast';
import type { GarageOption, MechanicOpenTicket, MechanicWorkload } from '../../../../lib/api/vrmsConfigApi';
import { useCan } from '../../../../lib/permissions/usePermissions';
import type { TeamMember } from '../../../../types';
import { useOpenTickets } from '../../hooks/useOpenTickets';
import { getAccountStatus } from '../../lib/accountStatus';
import { moveErrorText, unassignTicket } from '../../lib/moveTicket';
import { personGarages } from '../../lib/personGarages';
import { summaryFacts } from '../../lib/summaryFacts';
import { namesSummary } from '../../lib/workload';
import { GaragesSection, type CurrentGarages } from './GaragesSection';
import { OpenTicketsSection } from './OpenTicketsSection';
import { PersonHeader } from './PersonHeader';
import { SummaryLine } from './SummaryLine';

export type PersonViewProps = {
  user: TeamMember;
  workload: ReadonlyMap<string, MechanicWorkload> | null;
  garages: GarageOption[] | null;
  isSelf: boolean;
  Title: React.ElementType;
  onClose: () => void;
  /** After an unassign lands, so the list's Work column catches up. */
  onWorkChanged: () => void;
  onGaragesSaved: () => void;
  readCurrent: (authUserId: string) => Promise<CurrentGarages | null>;
  /** Opens the Reassign step for one of their tickets. */
  onReassign: (ticket: MechanicOpenTicket, personMechanicId: string) => void;
};

/** What Unassign does to the ticket, in words, before the Admin confirms. */
function unassignEffect(ticket: MechanicOpenTicket, mechanicId: string) {
  const others = ticket.mechanics.filter((m) => m.id !== mechanicId);
  if (others.length > 0) return `${namesSummary(others.map((m) => m.name), 3, 'others')} stay on it.`;
  if (ticket.repairStatus === 'ASSIGNED') return 'It goes back to Open for someone else to pick up.';
  return 'It will have no mechanic until someone is added.';
}

/**
 * Spec 0050, AC-12 to AC-17 and AC-22 to AC-24: one person in the dialog. Header, the summary line,
 * then their work (Open tickets), then Garages.
 */
export function PersonView({ user, workload, garages, isSelf, Title, onClose, onWorkChanged, onGaragesSaved, readCurrent, onReassign }: PersonViewProps) {
  const { showToast } = useToast();
  const canAssign = useCan('ticket.assign');
  const canManageGarages = useCan('team.garages.manage');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const row = workload?.get(user.id);
  const onRoster = row !== undefined;
  const status = getAccountStatus(user);
  const tickets = useOpenTickets(user.id, onRoster);
  const data = tickets.state.status === 'ready' ? tickets.state.data : null;
  const view = personGarages(user, workload);
  const facts = summaryFacts({ user, row, workloadReady: workload !== null, tickets: data, garages: view });

  const unassign = async (ticket: MechanicOpenTicket) => {
    const mechanicId = data?.mechanicId;
    if (!mechanicId) return;
    const ok = await confirm({
      title: `Unassign ${user.name}?`,
      description: `They come off ${ticket.repairNumber}. ${unassignEffect(ticket, mechanicId)}`,
      confirmText: 'Unassign',
      tone: 'destructive',
    });
    if (!ok) return;
    setBusyId(ticket.id);
    try {
      await unassignTicket(ticket, mechanicId);
      showToast(`${user.name} unassigned from ${ticket.repairNumber}.`);
      onWorkChanged();
      headingRef.current?.focus();
    } catch (err) {
      showToast(moveErrorText(err, ticket.repairNumber, 'Couldn’t change the mechanics on this ticket.'), 'error');
    } finally {
      setBusyId(null);
      tickets.reload();
    }
  };

  let readOnly: string | null | 'hidden' = null;
  if (isSelf) readOnly = 'You can’t change your own garages. Ask another admin.';
  else if (status !== 'ACTIVE') readOnly = 'Inactive accounts can’t be changed.';
  else if (!canManageGarages) readOnly = 'hidden';

  const limited = user.limited === true;
  const empty =
    status === 'INACTIVE'
      ? ({ kind: 'inactive' } as const)
      : status === 'ACTIVE' && row && row.assignable && !row.occupied
        ? ({ kind: 'free', homeGarage: row.garage?.name ?? null } as const)
        : ({ kind: 'other' } as const);

  return (
    <>
      <div className="flex flex-col gap-4 px-6 pt-5 pb-4 max-md:px-4">
        <PersonHeader user={user} isSelf={isSelf} Title={Title} onClose={onClose} />
        <SummaryLine facts={facts} />
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 pb-6 max-md:px-4">
        {onRoster && (
          <OpenTicketsSection
            state={tickets.state}
            onRetry={tickets.retry}
            canAssign={canAssign}
            empty={empty}
            busyId={busyId}
            onReassign={(ticket) => data?.mechanicId && onReassign(ticket, data.mechanicId)}
            onUnassign={(ticket) => void unassign(ticket)}
            headingRef={headingRef}
          />
        )}
        {(onRoster || limited) && (
          <GaragesSection
            key={user.id}
            authUserId={user.id}
            onRoster={onRoster}
            limited={limited}
            worksAt={row?.garage ?? null}
            canSee={user.garages ?? []}
            garages={garages}
            readOnly={readOnly}
            onSaved={onGaragesSaved}
            readCurrent={() => readCurrent(user.id)}
          />
        )}
      </div>
    </>
  );
}
