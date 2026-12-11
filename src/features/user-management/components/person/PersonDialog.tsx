import { useRef, useState, type RefObject } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useToast } from '../../../../context/toast';
import type { GarageOption, MechanicOpenTicket, MechanicWorkload } from '../../../../lib/api/vrmsConfigApi';
import type { TeamMember } from '../../../../types';
import type { CurrentGarages } from './GaragesSection';
import { crewOf } from '../../lib/crew';
import { PersonView } from './PersonView';
import { ReassignAllStep } from './ReassignAllStep';
import { ReassignStep } from './ReassignStep';

/** One screen of the dialog; steps and pushed crew members stack, so Back never opens a second modal. */
type View =
  | { kind: 'person'; userId: string; crewFocusId?: string }
  | { kind: 'reassign'; userId: string; ticket: MechanicOpenTicket; mechanicId: string }
  | { kind: 'reassignAll'; userId: string; tickets: MechanicOpenTicket[]; mechanicId: string };

/**
 * AC-21: the stack cut at the first pushed crew member who is gone from the list or from the
 * lead's crew, so a refetch that drops them goes back to the lead's view.
 */
function liveViews(views: View[], find: (id: string) => TeamMember | null, workload: ReadonlyMap<string, MechanicWorkload> | null, users: readonly TeamMember[]) {
  for (let i = 1; i < views.length; i++) {
    const view = views[i];
    const prev = views[i - 1];
    if (view.kind !== 'person' || prev.kind !== 'person') continue;
    const lead = find(prev.userId);
    if (!lead || !workload || !crewOf(lead, users, workload).members.some((m) => m.user.id === view.userId)) return views.slice(0, i);
  }
  return views;
}

interface PersonDialogProps {
  open: boolean;
  onClose: () => void;
  /** The row the dialog opened from, as it was then; the live row from `users` wins once found. */
  user: TeamMember;
  users: readonly TeamMember[];
  workload: ReadonlyMap<string, MechanicWorkload> | null;
  garages: GarageOption[] | null;
  currentUserId?: string;
  /** The list row the dialog opened from (AC-9). */
  finalFocusRef?: RefObject<HTMLElement | null>;
  /** After a ticket moved: refetches the list and the workload. */
  onWorkChanged: () => void;
  /** After a garage save or Undo: refetches the list and the workload. */
  onGaragesSaved: () => void;
  readCurrent: (authUserId: string) => Promise<CurrentGarages | null>;
}

/**
 * Spec 0050, AC-12: the person dialog, one column, 720px wide, at most 85% of the viewport high,
 * scrolling inside; a bottom sheet on phones (AC-29). A small view stack holds the steps.
 */
export function PersonDialog({ open, onClose, user, users, workload, garages, currentUserId, finalFocusRef, onWorkChanged, onGaragesSaved, readCurrent }: PersonDialogProps) {
  const isMobile = useIsMobile();
  const { showToast } = useToast();
  const [views, setViews] = useState<View[]>([{ kind: 'person', userId: user.id }]);
  const [locked, setLocked] = useState(false);
  const openerRef = useRef<HTMLElement | null>(null);
  const Title = isMobile ? SheetTitle : DialogTitle;
  const Description = isMobile ? SheetDescription : DialogDescription;

  const find = (id: string) => users.find((u) => u.id === id) ?? (id === user.id ? user : null);
  // Adjusted during render: a refetch dropped a crew member whose view was open
  const live = liveViews(views, find, workload, users);
  if (live !== views) setViews(live);
  const top = live[live.length - 1];
  const below = live.length > 1 ? live[live.length - 2] : null;

  const push = (view: View) => setViews((v) => [...v, view]);
  const back = () => setViews((v) => (v.length > 1 ? v.slice(0, -1) : v));
  /** Back from a crew member to the lead, with focus on their crew row. */
  const backToLead = (memberId: string) =>
    setViews((v) => {
      const rest = v.slice(0, -1);
      const lead = rest[rest.length - 1];
      return lead?.kind === 'person' ? [...rest.slice(0, -1), { ...lead, crewFocusId: memberId }] : rest;
    });
  const close = () => {
    if (!locked) onClose();
  };

  const focusProps = {
    onOpenAutoFocus: () => {
      openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    },
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault();
      const target = finalFocusRef?.current?.isConnected ? finalFocusRef.current : openerRef.current;
      if (target?.isConnected) target.focus();
    },
  };

  const person = find(top.userId);
  let body = null;
  let label = person?.name ?? 'Team member';
  if (person && top.kind === 'person') {
    body = (
      <PersonView
        key={person.id}
        user={person}
        users={users}
        workload={workload}
        garages={garages}
        isSelf={person.id === currentUserId}
        Title={Title}
        onClose={onClose}
        onWorkChanged={onWorkChanged}
        onGaragesSaved={onGaragesSaved}
        readCurrent={readCurrent}
        onReassign={(ticket, mechanicId) => push({ kind: 'reassign', userId: person.id, ticket, mechanicId })}
        onReassignAll={(tickets, mechanicId) => push({ kind: 'reassignAll', userId: person.id, tickets, mechanicId })}
        onOpenCrew={(memberId) => push({ kind: 'person', userId: memberId })}
        crewFocusId={top.crewFocusId}
        back={below?.kind === 'person' ? { name: find(below.userId)?.name ?? 'Back', onBack: () => backToLead(person.id) } : undefined}
      />
    );
  } else if (person && top.kind === 'reassign') {
    label = `Reassign ${top.ticket.plateNumber}`;
    body = (
      <ReassignStep
        key={top.ticket.id}
        ticket={top.ticket}
        personMechanicId={top.mechanicId}
        personName={person.name}
        Title={Title}
        onBack={back}
        onClose={onClose}
        onMoved={(to) => {
          back();
          showToast(`${top.ticket.repairNumber} moved from ${person.name} to ${to.name}.`);
          onWorkChanged();
        }}
      />
    );
  } else if (person && top.kind === 'reassignAll') {
    label = `Reassign all of ${person.name}’s tickets`;
    body = (
      <ReassignAllStep
        key={`all-${person.id}`}
        tickets={top.tickets}
        personMechanicId={top.mechanicId}
        personName={person.name}
        authUserId={person.id}
        Title={Title}
        onBack={back}
        onClose={close}
        onLockChange={setLocked}
        onWorkChanged={onWorkChanged}
        onDone={back}
      />
    );
  }

  const content = (
    <>
      <Description className="sr-only">{label}</Description>
      {body}
    </>
  );

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={(next) => !next && close()}>
        <SheetContent side="bottom" showCloseButton={false} className="max-h-11/12 gap-0" {...focusProps}>
          {content}
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent showCloseButton={false} className="flex max-h-17/20 flex-col gap-0 p-0 sm:max-w-180" {...focusProps}>
        {content}
      </DialogContent>
    </Dialog>
  );
}
