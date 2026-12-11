import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { FormAlert } from '../../../../components/shared/FormAlert';
import { ResponsiveDialog } from '../../../../components/shared/ResponsiveDialog';
import { useToast } from '../../../../context/toast';
import { getApiErrorMessage, getApiErrorStatus } from '../../../../lib/api/errors';
import { addHoldParts, getHoldPartsToAdd } from '../../../../lib/api/holdsApi';
import type { RepairTicket } from '../../../../types';
import { holdPartChoices, holdPartErrors, holdPartsBody, type HoldPartChoice } from '../../lib/hold';

interface HoldPartsDialogProps {
  ticket: RepairTicket;
  onClose: () => void;
  onSaved: (ticket: RepairTicket) => void;
  onStale: () => void;
}

/**
 * Spec 0049, AC-18: the parts a hold waited for, offered as the ticket's part lines. Ticked lines
 * go through the parts edit path with a unit cost; a line left unticked can be dismissed.
 */
export function HoldPartsDialog({ ticket, onClose, onSaved, onStale }: HoldPartsDialogProps) {
  const { showToast } = useToast();
  const [choices, setChoices] = useState<HoldPartChoice[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getHoldPartsToAdd(ticket.id)
      .then((lines) => {
        if (!cancelled) {
          setChoices(holdPartChoices(lines));
          setLoadFailed(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [ticket.id, attempt]);

  const change = (id: string, patch: Partial<HoldPartChoice>) =>
    setChoices((rows) => rows && rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const body = choices ? holdPartsBody(choices) : { lines: [], dismiss: [] };
  const added = body.lines.length;
  const dismissed = body.dismiss.length;

  const save = async () => {
    setTried(true);
    if (!choices || choices.some((c) => Object.values(holdPartErrors(c)).some(Boolean))) return;
    setSaving(true);
    setFailure(null);
    try {
      onSaved(await addHoldParts(ticket.id, { ...body, lastUpdatedAt: ticket.updatedAt }));
      showToast(added === 0 ? 'Parts dismissed' : added === 1 ? '1 part added' : `${added} parts added`, 'success');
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

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && !saving && onClose()}
      title="Add parts from the hold"
      description="The parts the ticket waited for, added to its itemized parts with their unit cost."
      footer={
        <>
          <Button type="button" variant="outline" size="touch" className="md:h-10 md:text-body" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            size="touch"
            className="md:h-10 md:text-body"
            loading={saving}
            disabled={added + dismissed === 0}
            onClick={() => void save()}
          >
            {added === 0 && dismissed > 0 ? 'Dismiss' : 'Add parts'}
          </Button>
        </>
      }
    >
      {loadFailed ? (
        <p className="flex flex-wrap items-center gap-2 text-caption text-destructive">
          Couldn’t load the parts.
          <Button type="button" variant="link" size="sm" className="h-auto min-h-11 px-0 md:min-h-0" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </Button>
        </p>
      ) : !choices ? (
        <p className="text-caption text-muted-foreground">Loading parts</p>
      ) : choices.length === 0 ? (
        <p className="text-body text-muted-foreground">No parts are waiting to be added.</p>
      ) : (
        <div className="flex flex-col gap-3">
          <ul className="flex flex-col divide-y divide-divider">
            {choices.map((c) => {
              const errors = tried ? holdPartErrors(c) : {};
              return (
                <li key={c.id} className="flex flex-col gap-2 py-3 first:pt-0">
                  <div className="flex min-h-11 items-center gap-3 text-body md:min-h-9">
                    <label className="flex min-w-0 flex-1 items-center gap-3">
                      <Checkbox
                        className="size-5"
                        checked={c.checked}
                        onCheckedChange={(v) => change(c.id, { checked: v === true, dismissed: false })}
                      />
                      <span className={c.dismissed ? 'min-w-0 flex-1 break-words text-muted-foreground line-through' : 'min-w-0 flex-1 break-words text-foreground'}>
                        {c.name}
                        {c.supplier && <span className="text-muted-foreground">, from {c.supplier}</span>}
                      </span>
                    </label>
                    {!c.checked && (
                      <Button type="button" variant="link" size="sm" className="h-auto px-0" onClick={() => change(c.id, { dismissed: !c.dismissed })}>
                        {c.dismissed ? 'Keep' : 'Dismiss'}
                      </Button>
                    )}
                  </div>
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
                  {(errors.quantity || errors.unitCost) && (
                    <p className="pl-8 text-caption text-error">{[errors.quantity, errors.unitCost].filter(Boolean).join(' ')}</p>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="text-caption text-muted-foreground">A line left unticked stays here for later unless you dismiss it.</p>
          {failure && <FormAlert message={failure} />}
        </div>
      )}
    </ResponsiveDialog>
  );
}
