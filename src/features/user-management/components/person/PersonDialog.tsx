import { useRef, useState, type RefObject } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useToast } from '../../../../context/toast';
import type { GarageOption, MechanicOpenTicket, MechanicWorkload } from '../../../../lib/api/vrmsConfigApi';
import type { TeamMember } from '../../../../types';
import type { CurrentGarages } from './GaragesSection';
import { PersonView } from './PersonView';
import { ReassignStep } from './ReassignStep';

/** One screen of the dialog; steps and pushed people stack, so Back never opens a second modal. */
type View =
  | { kind: 'person'; userId: string }
  | { kind: 'reassign'; userId: string; ticket: MechanicOpenTicket; mechanicId: string };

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
  const top = views[views.length - 1];
  const openerRef = useRef<HTMLElement | null>(null);
  const Title = isMobile ? SheetTitle : DialogTitle;
  const Description = isMobile ? SheetDescription : DialogDescription;

  const find = (id: string) => users.find((u) => u.id === id) ?? (id === user.id ? user : null);
  const push = (view: View) => setViews((v) => [...v, view]);
  const back = () => setViews((v) => (v.length > 1 ? v.slice(0, -1) : v));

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
        workload={workload}
        garages={garages}
        isSelf={person.id === currentUserId}
        Title={Title}
        onClose={onClose}
        onWorkChanged={onWorkChanged}
        onGaragesSaved={onGaragesSaved}
        readCurrent={readCurrent}
        onReassign={(ticket, mechanicId) => push({ kind: 'reassign', userId: person.id, ticket, mechanicId })}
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
  }

  const content = (
    <>
      <Description className="sr-only">{label}</Description>
      {body}
    </>
  );

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
        <SheetContent side="bottom" showCloseButton={false} className="max-h-11/12 gap-0" {...focusProps}>
          {content}
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent showCloseButton={false} className="flex max-h-17/20 flex-col gap-0 p-0 sm:max-w-180" {...focusProps}>
        {content}
      </DialogContent>
    </Dialog>
  );
}
