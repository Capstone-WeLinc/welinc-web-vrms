import { useEffect, useId, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { FormAlert } from '../../../components/shared/FormAlert';
import { ResponsiveDialog } from '../../../components/shared/ResponsiveDialog';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { getGarages, type GarageOption } from '../../../lib/api/vrmsConfigApi';
import type { RepairTicket } from '../../../types';
import { guardedClose } from '../hooks/useEditSession';
import {
  isCantMoveNow,
  movableGarages,
  MOVE_REASON_MAX,
  MOVE_REASON_MIN,
  moveGarageSchema,
  type MoveGarageValues,
} from '../lib/moveGarage';

interface MoveGarageDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The ticket as the dialog opened: keeps its garage and `updatedAt` snapshot. */
  ticket: RepairTicket;
  /** Resolve once saved (the page closes the dialog); throw to show the message inline. */
  onSave: (values: MoveGarageValues) => Promise<void>;
}

/**
 * Spec 0046, AC-17 and AC-18: move a ticket to another active garage with a reason and a choice
 * of whether the current mechanics stay on it.
 */
export function MoveGarageDialog({ open, onOpenChange, ticket, onSave }: MoveGarageDialogProps) {
  const formId = useId();
  const radioName = useId();
  const [garages, setGarages] = useState<GarageOption[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    getGarages()
      .then((rows) => {
        if (cancelled) return;
        setGarages(rows);
        setLoadFailed(false);
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open, attempt]);

  const choices = useMemo(() => movableGarages(garages ?? [], ticket), [garages, ticket]);

  const {
    control,
    handleSubmit,
    formState: { isDirty, isSubmitting },
  } = useForm<MoveGarageValues>({
    resolver: zodResolver(moveGarageSchema),
    mode: 'onTouched',
    defaultValues: { garageId: '', reason: '', keepMechanics: true },
  });

  const reason = useWatch({ control, name: 'reason' });
  const used = reason.trim().length;
  const noOtherGarages = garages !== null && choices.length === 0;
  const currentGarage = ticket.garage?.name ?? ticket.garageLocation;

  const changeOpen = guardedClose(isDirty, isSubmitting, onOpenChange);

  const submit = async (values: MoveGarageValues) => {
    setFormError(null);
    try {
      await onSave(values);
    } catch (err) {
      setFormError(
        getApiErrorMessage(
          err,
          isCantMoveNow(err)
            ? 'This ticket can’t be moved in its current status.'
            : 'That didn’t move the ticket. Try again.',
        ),
      );
    }
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => void changeOpen(next)}
      title={`Move ${ticket.repairNumber} to another garage`}
      description={
        currentGarage
          ? `Currently at ${currentGarage}. Due date, hours, photos and history move with it.`
          : 'Due date, hours, photos and history move with it.'
      }
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            size="touch"
            className="md:h-10 md:text-body"
            disabled={isSubmitting}
            onClick={() => void changeOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            size="touch"
            className="md:h-10 md:text-body"
            loading={isSubmitting}
            disabled={garages === null || noOtherGarages}
          >
            Move ticket
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit(submit)} className="flex flex-col gap-5">
        {formError && <FormAlert message={formError} />}
        <div className="flex flex-col gap-2">
          <FormField
            control={control}
            name="garageId"
            label="New garage"
            required
            description={noOtherGarages ? 'No other active garages are available.' : undefined}
            render={({ field, controlProps }) => (
              <Select
                name={field.name}
                value={field.value}
                onValueChange={field.onChange}
                disabled={garages === null || noOtherGarages}
              >
                <SelectTrigger {...controlProps} ref={field.ref} onBlur={field.onBlur} className="w-full">
                  <SelectValue placeholder={garages === null && !loadFailed ? 'Loading garages' : 'Choose a garage'} />
                </SelectTrigger>
                <SelectContent>
                  {choices.map((garage) => (
                    <SelectItem key={garage.id} value={garage.id}>
                      {garage.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {loadFailed && (
            <p className="flex flex-wrap items-center gap-2 text-caption text-destructive">
              Couldn’t load garages.
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto min-h-11 px-0 md:min-h-0"
                onClick={() => setAttempt((n) => n + 1)}
              >
                Try again
              </Button>
            </p>
          )}
        </div>

        <FormField
          control={control}
          name="reason"
          label="Reason"
          required
          description={
            used > MOVE_REASON_MAX ? (
              <>
                {used - MOVE_REASON_MAX} too many. Keep it to {MOVE_REASON_MAX}&nbsp;characters.
              </>
            ) : (
              <>
                {MOVE_REASON_MIN} to {MOVE_REASON_MAX}&nbsp;characters.{' '}
                <span className="tabular-nums">
                  {used}&nbsp;of&nbsp;{MOVE_REASON_MAX}&nbsp;used.
                </span>
              </>
            )
          }
          render={({ field, controlProps }) => <Textarea {...field} {...controlProps} rows={3} />}
        />

        <FormField
          control={control}
          name="keepMechanics"
          label="Assigned mechanics"
          render={({ field, labelId }) => (
            <div role="radiogroup" aria-labelledby={labelId} className="flex flex-col gap-2">
              <label
                className={cn(
                  'flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-input bg-card px-3 py-2 text-body text-foreground md:min-h-10',
                  field.value === true && 'border-primary',
                )}
              >
                <input
                  type="radio"
                  name={radioName}
                  className="size-4 accent-primary"
                  checked={field.value === true}
                  onChange={() => field.onChange(true)}
                  onBlur={field.onBlur}
                />
                <span>Keep the mechanics on it</span>
              </label>
              <label
                className={cn(
                  'flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-input bg-card px-3 py-2 text-body text-foreground md:min-h-10',
                  field.value === false && 'border-primary',
                )}
              >
                <input
                  type="radio"
                  name={radioName}
                  className="size-4 accent-primary"
                  checked={field.value === false}
                  onChange={() => field.onChange(false)}
                  onBlur={field.onBlur}
                />
                <span>Take them off</span>
              </label>
            </div>
          )}
        />
      </form>
    </ResponsiveDialog>
  );
}
