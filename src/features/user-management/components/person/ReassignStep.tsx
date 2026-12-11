import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { FormAlert } from '../../../../components/shared/FormAlert';
import type { MechanicOpenTicket, MechanicOption } from '../../../../lib/api/vrmsConfigApi';
import { useAvailableMechanics } from '../../hooks/useAvailableMechanics';
import { moveErrorText, moveTicket } from '../../lib/moveTicket';
import { dueWords } from '../../lib/ticketRows';
import { MechanicPicker } from './MechanicPicker';
import { StepHeader } from './StepHeader';

interface ReassignStepProps {
  ticket: MechanicOpenTicket;
  /** The person's Mechanic row id, swapped out of the ticket. */
  personMechanicId: string;
  personName: string;
  Title: React.ElementType;
  onBack: () => void;
  onClose: () => void;
  /** After the move lands: back to the person view with a toast. */
  onMoved: (to: MechanicOption) => void;
}

/**
 * Spec 0050, AC-16: Reassign as a step inside the person dialog. Saves through today's call with
 * the ticket's updatedAt; a 409 says the ticket changed.
 */
export function ReassignStep({ ticket, personMechanicId, personName, Title, onBack, onClose, onMoved }: ReassignStepProps) {
  const { mechanics, failed, retry } = useAvailableMechanics();
  const [picked, setPicked] = useState<MechanicOption | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!picked || saving) return;
    setSaving(true);
    setError(null);
    try {
      await moveTicket(ticket, personMechanicId, picked.id);
      onMoved(picked);
    } catch (err) {
      setError(moveErrorText(err, ticket.repairNumber));
      setSaving(false);
    }
  };

  const subtitle = (
    <>
      {ticket.work && <span>{ticket.work} · </span>}
      <span className="whitespace-nowrap">{ticket.repairNumber}</span>
      {' · '}
      <span className={cn(ticket.overdue && 'font-semibold text-destructive')}>{dueWords(ticket)}</span>
    </>
  );

  return (
    <>
      <div className="px-6 pt-5 pb-4 max-md:px-4">
        <StepHeader backTo={personName} onBack={onBack} Title={Title} title={`Reassign ${ticket.plateNumber}`} subtitle={subtitle} onClose={onClose} locked={saving} />
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-6 pb-4 max-md:px-4">
        {error && <FormAlert message={error} />}
        <MechanicPicker mechanics={mechanics} loadFailed={failed} onRetry={retry} ticket={ticket} pickedId={picked?.id ?? null} onPick={setPicked} disabled={saving} />
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t px-6 py-4 max-md:px-4">
        <p role="status" className="min-w-0 flex-1 text-small text-muted-foreground">
          {picked ? `Moves it from ${personName} to ${picked.name}` : 'Pick who takes it.'}
        </p>
        <div className="flex gap-2 max-md:w-full">
          <Button type="button" variant="outline" className="max-md:h-11 max-md:flex-1" disabled={saving} onClick={onBack}>
            Cancel
          </Button>
          <Button type="button" className="max-md:h-11 max-md:flex-1" disabled={!picked} loading={saving} onClick={() => void submit()}>
            Reassign
          </Button>
        </div>
      </div>
    </>
  );
}
