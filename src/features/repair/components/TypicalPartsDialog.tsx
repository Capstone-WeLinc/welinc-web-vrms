import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { FormAlert } from '../../../components/shared/FormAlert';
import { ResponsiveDialog } from '../../../components/shared/ResponsiveDialog';
import { useToast } from '../../../context/toast';
import { getApiErrorMessage, getApiErrorStatus } from '../../../lib/api/errors';
import { updateRepairCosts } from '../../../lib/api/repairApi';
import type { GuidePartLine, RepairTicket } from '../../../types';
import { COSTS_SECTION_ID } from '../lib/nextAction';
import { choiceErrors, partChoices, typicalPartsPayload, type PartChoice } from '../lib/typicalParts';

interface TypicalPartsDialogProps {
  ticket: RepairTicket;
  lines: GuidePartLine[];
  onClose: () => void;
  onSaved: (ticket: RepairTicket) => void;
  onStale: () => void;
}

/** Puts a guide's part lines on the ticket's itemized costs (spec 0044, AC-24). */
export function TypicalPartsDialog({ ticket, lines, onClose, onSaved, onStale }: TypicalPartsDialogProps) {
  const { showToast } = useToast();
  const [choices, setChoices] = useState(() => partChoices(lines));
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const lumpSum = ticket.isLumpSum === true;
  const picked = choices.filter((c) => c.checked);
  const change = (id: string, patch: Partial<PartChoice>) => setChoices((rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const save = async () => {
    setTried(true);
    if (picked.some((c) => Object.values(choiceErrors(c)).some(Boolean))) return;
    setSaving(true);
    setFailure(null);
    try {
      onSaved(await updateRepairCosts(ticket.id, typicalPartsPayload(ticket, choices)));
      showToast(picked.length === 1 ? '1 part added' : `${picked.length} parts added`, 'success');
      onClose();
    } catch (err) {
      if (getApiErrorStatus(err) === 409) {
        onClose();
        onStale();
        return;
      }
      setFailure(getApiErrorMessage(err, 'The parts weren’t added. Try again.'));
      setSaving(false);
    }
  };

  const toCosts = () => {
    onClose();
    // After the dialog has handed focus back, which would otherwise scroll back here.
    setTimeout(() => document.getElementById(COSTS_SECTION_ID)?.scrollIntoView({ block: 'start' }), 250);
  };

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && !saving && onClose()}
      title="Add typical parts"
      description={lumpSum ? undefined : 'They are added to the ticket’s itemized parts.'}
      footer={
        <>
          <Button type="button" variant="outline" size="touch" className="md:h-10 md:text-body" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          {lumpSum ? (
            <Button type="button" size="touch" className="md:h-10 md:text-body" onClick={toCosts}>
              Open Costs
            </Button>
          ) : (
            <Button type="button" size="touch" className="md:h-10 md:text-body" loading={saving} disabled={picked.length === 0} onClick={() => void save()}>
              Add parts
            </Button>
          )}
        </>
      }
    >
      {lumpSum ? (
        <p className="text-body text-foreground">This ticket’s parts are one lump sum. Switch to itemized parts in Costs to add these lines.</p>
      ) : (
        <div className="flex flex-col gap-3">
          <ul className="flex flex-col divide-y divide-divider">
            {choices.map((c) => {
              const errors = tried ? choiceErrors(c) : {};
              return (
                <li key={c.id} className="flex flex-col gap-2 py-3 first:pt-0">
                  <label className="flex min-h-11 items-center gap-3 text-body md:min-h-9">
                    <Checkbox className="size-5" checked={c.checked} onCheckedChange={(v) => change(c.id, { checked: v === true })} />
                    <span className="min-w-0 flex-1 break-words text-foreground">{c.name}</span>
                    {c.alreadyAdded && <span className="text-caption text-muted-foreground">Already added</span>}
                  </label>
                  {c.checked && (
                    <div className="flex gap-2 pl-8">
                      <label className="flex w-20 flex-col gap-1 text-caption font-medium text-muted-foreground">
                        Quantity
                        <Input inputMode="numeric" value={c.quantity} aria-invalid={errors.quantity ? true : undefined} onChange={(e) => change(c.id, { quantity: e.target.value })} />
                      </label>
                      <label className="flex flex-1 flex-col gap-1 text-caption font-medium text-muted-foreground">
                        Unit cost (₱)
                        <Input inputMode="decimal" value={c.unitCost} aria-invalid={errors.unitCost ? true : undefined} onChange={(e) => change(c.id, { unitCost: e.target.value })} />
                      </label>
                    </div>
                  )}
                  {(errors.quantity || errors.unitCost) && <p className="pl-8 text-caption text-error">{[errors.quantity, errors.unitCost].filter(Boolean).join(' ')}</p>}
                </li>
              );
            })}
          </ul>
          {failure && <FormAlert message={failure} />}
        </div>
      )}
    </ResponsiveDialog>
  );
}
