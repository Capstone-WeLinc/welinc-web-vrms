import { useEffect, useId, useState, type ComponentProps } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm, useWatch, type Control, type UseFormSetValue } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { confirm } from '../../../components/shared/confirm/confirm';
import { FormAlert } from '../../../components/shared/FormAlert';
import { useToast } from '../../../context/toast';
import { getApiErrorMessage, getApiErrorStatus } from '../../../lib/api/errors';
import { updateRepairCosts } from '../../../lib/api/repairApi';
import { formatPeso } from '../../../lib/utils/format';
import type { RepairTicket } from '../../../types';
import { usePartsList } from '../hooks/usePartsList';
import { canEditCosts, COSTS_SECTION_ID, hasCosts, isClosed, SAVE_COSTS_LOCK_DESCRIPTION, STALE_TICKET_MESSAGE } from '../lib/nextAction';
import { costsChanged, costsPayload, costsSchema, countedAmount, EMPTY_PART, formTotal, formValues, partSubtotal, type CostValues } from '../lib/costForm';
import { formatLogged } from '../lib/timeLog';
import { DetailItem, DetailSection } from '../../../components/shared/DetailSection';
import { HoldPartsDialog } from './hold/HoldPartsDialog';
import { PartNameInput } from './PartNameInput';

const changedCostsMessage = (latest: RepairTicket) =>
  `Someone else changed the costs while you were editing. The saved total is now ${formatPeso(latest.totalCost ?? 0)}. Save again to replace it with yours, or Cancel to see it.`;

function LiveTotal({ control, storedShopCost }: { control: Control<CostValues>; storedShopCost: number }) {
  const [mode, partsCost, laborCost, parts, editsShopCost, outsourcedCost] = useWatch({
    control,
    name: ['mode', 'partsCost', 'laborCost', 'parts', 'editsShopCost', 'outsourcedCost'],
  });
  const total = formTotal({ mode, partsCost, laborCost, parts }, editsShopCost ? countedAmount(outsourcedCost) : storedShopCost);
  return (
    <p className="flex items-baseline justify-between gap-3 border-t border-border pt-3 text-body" aria-live="polite">
      <span className="font-medium text-foreground">Total</span>
      <span className="text-group font-semibold text-foreground font-mono">{formatPeso(total)}</span>
    </p>
  );
}

function PartSubtotal({ control, index }: { control: Control<CostValues>; index: number }) {
  const [unitCost, quantity] = useWatch({ control, name: [`parts.${index}.unitCost`, `parts.${index}.quantity`] });
  return <span className="font-mono">{formatPeso(partSubtotal(unitCost, quantity))}</span>;
}

/** Spec 0051, AC-13: the part name over the Parts list; the link lives beside the name in the form. */
function PartNameField({
  control,
  index,
  setValue,
  value,
  onChange,
  ...input
}: Omit<ComponentProps<typeof PartNameInput>, 'value' | 'onValueChange'> & {
  control: Control<CostValues>;
  index: number;
  setValue: UseFormSetValue<CostValues>;
  value: string;
  onChange: (text: string) => void;
}) {
  const partId = useWatch({ control, name: `parts.${index}.partId` });
  return (
    <PartNameInput
      {...input}
      value={{ text: value, partId }}
      onValueChange={(next) => {
        onChange(next.text);
        setValue(`parts.${index}.partId`, next.partId, { shouldDirty: true });
      }}
    />
  );
}

interface CostFormProps {
  ticket: RepairTicket;
  onSaved: (ticket: RepairTicket) => void;
  /** Reloads the ticket after a 409; resolves with it, or null if the reload failed. */
  onReload: () => Promise<RepairTicket | null>;
  onClose: () => void;
  /** Says whether there is typed work, so what holds the form can ask before closing it. */
  onDirtyChange?: (dirty: boolean) => void;
}

export function CostForm({ ticket, onSaved, onReload, onClose, onDirtyChange }: CostFormProps) {
  const formId = useId();
  const { showToast } = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  // Filled once, when editing starts: a reload after a 409 must not wipe what the admin typed.
  const [defaults] = useState(() => formValues(ticket));
  // The saved costs the person knows about. A live refresh changes the ticket, never this.
  const [shown, setShown] = useState(defaults);
  const {
    control,
    handleSubmit,
    setValue,
    formState: { isDirty, isSubmitting, errors },
  } = useForm<CostValues>({ resolver: zodResolver(costsSchema), defaultValues: defaults });
  useEffect(() => {
    onDirtyChange?.(isDirty);
    return () => onDirtyChange?.(false);
  }, [isDirty, onDirtyChange]);
  const { fields, append, remove } = useFieldArray({ control, name: 'parts' });
  const mode = useWatch({ control, name: 'mode' });
  const partsList = usePartsList(mode === 'itemized');

  const save = async (values: CostValues) => {
    setFormError(null);
    // A refresh may have brought another person's costs: say so before saving over them
    if (costsChanged(shown, ticket)) {
      setShown(formValues(ticket));
      setFormError(changedCostsMessage(ticket));
      return;
    }
    if (isClosed(ticket)) {
      const ok = await confirm({
        title: `Save costs and lock ${ticket.repairNumber}?`,
        description: SAVE_COSTS_LOCK_DESCRIPTION,
        confirmText: 'Save and lock',
      });
      if (!ok) return;
    }
    try {
      const updated = await updateRepairCosts(ticket.id, costsPayload(values, ticket.updatedAt));
      onSaved(updated);
      showToast('Costs saved.', 'success');
      onClose();
    } catch (err) {
      if (getApiErrorStatus(err) !== 409) {
        setFormError(getApiErrorMessage(err, 'Costs didn’t save. Try again.'));
        return;
      }
      // Stale: keep the typed values, reload underneath so the next save sends the new lastUpdatedAt.
      const latest = await onReload();
      if (latest && !canEditCosts(latest)) {
        showToast(STALE_TICKET_MESSAGE, 'error');
        onClose();
        return;
      }
      if (latest && costsChanged(shown, latest)) {
        setShown(formValues(latest));
        setFormError(changedCostsMessage(latest));
      } else {
        setFormError('The ticket changed while you were editing. Save again.');
      }
    }
  };

  const modeButton = (value: CostValues['mode'], label: string) => (
    <Button
      type="button"
      variant={mode === value ? 'default' : 'outline'}
      size="sm"
      aria-pressed={mode === value}
      onClick={() => {
        setValue('mode', value);
        // An error about the other mode's boxes no longer applies
        setFormError(null);
      }}
    >
      {label}
    </Button>
  );

  const partsError = errors.parts?.root?.message ?? errors.parts?.message;

  return (
    <form id={formId} noValidate onSubmit={handleSubmit(save)} className="flex flex-col gap-4">
      <div role="group" aria-label="How parts are entered" className="flex gap-2">
        {modeButton('lump', 'Lump sum')}
        {modeButton('itemized', 'Itemized')}
      </div>

      {mode === 'lump' ? (
        <FormField
          control={control}
          name="partsCost"
          label="Parts cost (₱)"
          required
          render={({ field, controlProps }) => <Input {...field} {...controlProps} inputMode="decimal" autoComplete="off" />}
        />
      ) : (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 text-body font-medium text-foreground">Parts</legend>
          <ul className="flex flex-col gap-3">
            {fields.map((item, index) => (
              <li key={item.id} className="grid gap-3 border-b border-border pb-3 sm:grid-cols-12 sm:items-start">
                <FormField
                  control={control}
                  name={`parts.${index}.description`}
                  label="Description"
                  required
                  className="sm:col-span-12 lg:col-span-5"
                  render={({ field, controlProps }) => (
                    <PartNameField {...field} {...controlProps} control={control} index={index} parts={partsList} setValue={setValue} />
                  )}
                />
                <FormField
                  control={control}
                  name={`parts.${index}.unitCost`}
                  label="Unit cost (₱)"
                  required
                  className="sm:col-span-4 lg:col-span-3"
                  render={({ field, controlProps }) => <Input {...field} {...controlProps} inputMode="decimal" autoComplete="off" />}
                />
                <FormField
                  control={control}
                  name={`parts.${index}.quantity`}
                  label="Qty"
                  required
                  className="sm:col-span-3 lg:col-span-2"
                  render={({ field, controlProps }) => <Input {...field} {...controlProps} inputMode="numeric" autoComplete="off" />}
                />
                <div className="flex items-center justify-between gap-2 text-body sm:col-span-5 sm:mt-7 lg:col-span-2 lg:flex-col lg:items-end">
                  <PartSubtotal control={control} index={index} />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove part ${index + 1}`}
                    disabled={fields.length === 1}
                    onClick={() => remove(index)}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          {partsError && <p className="text-caption text-destructive">{partsError}</p>}
          <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => append(EMPTY_PART)}>
            <Plus aria-hidden="true" />
            Add part
          </Button>
        </fieldset>
      )}

      <FormField
        control={control}
        name="laborCost"
        label="Labor cost (₱)"
        required
        description={
          ticket.timeLog
            ? `Logged ${formatLogged(ticket.timeLog.totals.allSeconds)}. Enter 0 if there was no labor charge.`
            : 'Enter 0 if there was no labor charge.'
        }
        render={({ field, controlProps }) => <Input {...field} {...controlProps} inputMode="decimal" autoComplete="off" />}
      />

      {defaults.editsShopCost && (
        <FormField
          control={control}
          name="outsourcedCost"
          label="Outside shop cost (₱)"
          required
          description="What outside shops charged for this ticket, from the receipts."
          render={({ field, controlProps }) => <Input {...field} {...controlProps} inputMode="decimal" autoComplete="off" />}
        />
      )}

      <LiveTotal control={control} storedShopCost={ticket.outsourcedCost ?? 0} />

      {formError && <FormAlert message={formError} />}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" disabled={isSubmitting} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting}>
          Save costs
        </Button>
      </div>
    </form>
  );
}

function CostSummary({ ticket }: { ticket: RepairTicket }) {
  if (!hasCosts(ticket)) return <p className="text-body text-muted-foreground">No costs recorded yet.</p>;
  const money = (value: number | null | undefined) => (value == null ? '—' : formatPeso(value));
  const parts = ticket.isLumpSum === false ? (ticket.repairParts ?? []) : [];

  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-3 gap-3 tabular-nums">
        <DetailItem label="Parts">{money(ticket.partsCost)}</DetailItem>
        <DetailItem label="Labor">{money(ticket.laborCost)}</DetailItem>
        <DetailItem label="Total">
          <span className="text-group font-semibold">{money(ticket.totalCost)}</span>
        </DetailItem>
      </dl>
      {parts.length > 0 && (
        <table className="w-full text-body">
          <caption className="sr-only">Itemized parts</caption>
          <thead>
            <tr className="border-b border-border text-label text-muted-foreground">
              <th scope="col" className="py-2 pr-2 text-left font-medium">
                Description
              </th>
              <th scope="col" className="hidden px-2 py-2 text-right font-medium sm:table-cell">
                Unit cost
              </th>
              <th scope="col" className="px-2 py-2 text-right font-medium">
                Qty
              </th>
              <th scope="col" className="py-2 pl-2 text-right font-medium">
                Subtotal
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {parts.map((part) => (
              <tr key={part.id}>
                <td className="py-2 pr-2 break-words">{part.description}</td>
                <td className="hidden px-2 py-2 text-right font-mono text-small sm:table-cell">{formatPeso(part.unitCost)}</td>
                <td className="px-2 py-2 text-right tabular-nums">{part.quantity}</td>
                <td className="py-2 pl-2 text-right font-mono text-small">{formatPeso(part.subtotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

interface CostsSectionProps {
  ticket: RepairTicket;
  readOnly: boolean;
  onSaved: (ticket: RepairTicket) => void;
  onReload: () => Promise<RepairTicket | null>;
  onDirtyChange?: (dirty: boolean) => void;
}

/** Admins only; the API never sends costs to mechanics (spec 0004, AC-21). */
export function CostsSection({ ticket, readOnly, onSaved, onReload, onDirtyChange }: CostsSectionProps) {
  const [editing, setEditing] = useState(false);
  const [holdParts, setHoldParts] = useState(false);
  const { showToast } = useToast();
  const editable = !readOnly && canEditCosts(ticket);
  // Spec 0049, AC-18: the server counts the lines only while the caller may edit unlocked costs
  const holdPartsCount = editable ? (ticket.holdPartsToAdd ?? 0) : 0;

  return (
    <DetailSection
      id={COSTS_SECTION_ID}
      title="Costs"
      action={
        editable && !editing ? (
          <div className="flex flex-wrap justify-end gap-2">
            {holdPartsCount > 0 && (
              <Button variant="outline" size="sm" onClick={() => setHoldParts(true)}>
                Add parts from the hold ({holdPartsCount})
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              Edit costs
            </Button>
          </div>
        ) : null
      }
      className={cn(editing && 'ring-1 ring-primary/20')}
    >
      {holdParts && (
        <HoldPartsDialog
          ticket={ticket}
          onClose={() => setHoldParts(false)}
          onSaved={onSaved}
          onStale={() => {
            showToast(STALE_TICKET_MESSAGE, 'error');
            void onReload();
          }}
        />
      )}
      {editing && editable ? (
        <CostForm
          ticket={ticket}
          onSaved={onSaved}
          onReload={onReload}
          onClose={() => setEditing(false)}
          onDirtyChange={onDirtyChange}
        />
      ) : (
        <CostSummary ticket={ticket} />
      )}
    </DetailSection>
  );
}
