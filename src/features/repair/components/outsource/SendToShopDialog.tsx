import { useEffect, useId, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { ChoiceChip, ChoiceChipGroup } from '@/components/ui/choice-chip';
import { Combobox } from '@/components/ui/combobox';
import { FormField } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FormAlert } from '../../../../components/shared/FormAlert';
import { ResponsiveDialog } from '../../../../components/shared/ResponsiveDialog';
import { getApiErrorMessage } from '../../../../lib/api/errors';
import { getOutsourceContext, type OutsourceContext, type SendToShopBody } from '../../../../lib/api/outsourceApi';
import { guardedClose } from '../../hooks/useEditSession';
import { toLocalInput } from '../../lib/expedite';
import {
  freeMechanicsText,
  REASON_NOTE_MAX,
  sendToShopBody,
  sendToShopSchema,
  WORK_MAX,
  type SendToShopValues,
} from '../../lib/outsource';

interface SendToShopDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticketId: string;
  repairNumber: string;
  /** The ticket's version as the dialog opened (optimistic lock). */
  lastUpdatedAt: string;
  /** ticket.outsource.costs: shows the authorized amount (0038 AC-3). */
  canSetAmount: boolean;
  /** Resolve once sent (the page closes the dialog); throw to show the message here. */
  onSubmit: (body: SendToShopBody) => Promise<void>;
}

/** VMMS down with no kept list, or a kept list only (0002 AC-16, AC-31). */
const VMMS_DOWN = 'VMMS can’t be reached, so the shop list isn’t available. Try again in a minute.';

/**
 * Spec 0038, 0002 AC-15: send the ticket to an outside shop from VMMS's list, with a reason, the
 * work requested, the dates and, for holders of ticket.outsource.costs, an authorized amount.
 */
export function SendToShopDialog({ open, onOpenChange, ticketId, repairNumber, lastUpdatedAt, canSetAmount, onSubmit }: SendToShopDialogProps) {
  const formId = useId();
  const [openedAt] = useState(() => Date.now());
  const [context, setContext] = useState<OutsourceContext | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const resolver = useMemo(() => zodResolver(sendToShopSchema(openedAt)), [openedAt]);
  const {
    control,
    handleSubmit,
    setValue,
    getFieldState,
    formState: { isDirty, isSubmitting },
  } = useForm<SendToShopValues>({
    resolver,
    mode: 'onTouched',
    defaultValues: {
      vmmsProviderId: '',
      reasonId: '',
      reasonNote: '',
      workRequested: '',
      sentAt: toLocalInput(new Date(openedAt).toISOString()),
      expectedAt: '',
      authorizedAmount: '',
    },
  });

  // The shops, reasons and draft, fresh each time the dialog opens (and on Try again)
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    getOutsourceContext(ticketId).then(
      (value) => {
        if (cancelled) return;
        setContext(value);
        setLoadError(null);
        // The draft fills the field once, unless the person already typed there
        if (!getFieldState('workRequested').isDirty) setValue('workRequested', value.workRequestedDraft);
      },
      (err: unknown) => {
        if (!cancelled) setLoadError(getApiErrorMessage(err, 'The shop list didn’t load.'));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [open, ticketId, attempt, getFieldState, setValue]);

  const shopOptions = useMemo(
    () =>
      (context?.shops ?? []).map((shop) => ({
        value: shop.id,
        label: shop.name,
        description: shop.address ?? undefined,
      })),
    [context],
  );
  // A kept copy can't be sent to: VMMS would refuse the repair event for a shop it no longer lists
  const blocked = context?.stale === true;

  const changeOpen = guardedClose(isDirty, isSubmitting, onOpenChange);
  const submit = async (values: SendToShopValues) => {
    setFormError(null);
    try {
      await onSubmit(sendToShopBody({ ...values, authorizedAmount: canSetAmount ? values.authorizedAmount : '' }, lastUpdatedAt));
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'That didn’t send. Try again.'));
      // A shop gone from VMMS's list: the picker reloads so it can't be picked again
      setAttempt((n) => n + 1);
    }
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => void changeOpen(next)}
      title={`Send ${repairNumber} to an outside shop`}
      description={
        context
          ? `Job order ${context.nextJobOrderNumber}. ${freeMechanicsText(context.freeMechanics)} Its mechanics are taken off the ticket.`
          : 'Its mechanics are taken off the ticket.'
      }
      footer={
        <>
          <Button type="button" variant="outline" size="touch" className="md:h-10 md:text-body" disabled={isSubmitting} onClick={() => void changeOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" form={formId} size="touch" className="md:h-10 md:text-body" loading={isSubmitting} disabled={!context || blocked}>
            Send to shop
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit(submit)} className="flex flex-col gap-5">
        {formError && <FormAlert message={formError} />}
        {(loadError || blocked) && (
          <p className="flex flex-wrap items-center gap-2 text-caption text-destructive">
            {blocked ? VMMS_DOWN : loadError}
            <Button type="button" variant="link" size="sm" className="h-auto min-h-11 px-0 md:min-h-0" onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </Button>
          </p>
        )}
        <FormField
          control={control}
          name="vmmsProviderId"
          label="Shop"
          required
          description="Approved shops from VMMS."
          render={({ field, controlProps }) => (
            <Combobox
              {...controlProps}
              options={shopOptions}
              value={field.value}
              onValueChange={field.onChange}
              onBlur={field.onBlur}
              placeholder={context ? 'Pick a shop' : 'Loading shops'}
              searchPlaceholder="Search shops"
              emptyText="No shop matches."
            />
          )}
        />
        <FormField
          control={control}
          name="reasonId"
          label="Reason"
          required
          description="Kept on the ticket for reports. Not printed on the job order."
          render={({ field, controlProps, labelId }) =>
            context ? (
              <ChoiceChipGroup id={controlProps.id} aria-labelledby={labelId} value={field.value} onValueChange={field.onChange} className="flex flex-wrap gap-2">
                {context.reasons.map((reason) => (
                  <ChoiceChip key={reason.id} value={reason.id} onBlur={field.onBlur}>
                    {reason.name}
                  </ChoiceChip>
                ))}
              </ChoiceChipGroup>
            ) : (
              <p className="text-caption text-muted-foreground">Loading reasons</p>
            )
          }
        />
        <FormField
          control={control}
          name="reasonNote"
          label={
            <>
              Note <span className="font-normal text-muted-foreground">(optional)</span>
            </>
          }
          render={({ field, controlProps }) => <Textarea {...field} {...controlProps} rows={2} maxLength={REASON_NOTE_MAX} />}
        />
        <FormField
          control={control}
          name="workRequested"
          label="Work requested"
          required
          description="Printed on the job order for the shop."
          render={({ field, controlProps }) => <Textarea {...field} {...controlProps} rows={4} maxLength={WORK_MAX} />}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            control={control}
            name="sentAt"
            label="Sent"
            required
            render={({ field, controlProps }) => <Input {...field} {...controlProps} type="datetime-local" />}
          />
          <FormField
            control={control}
            name="expectedAt"
            label="Expected return"
            required
            description="Becomes the ticket’s due date."
            render={({ field, controlProps }) => <Input {...field} {...controlProps} type="datetime-local" />}
          />
        </div>
        {canSetAmount && (
          <FormField
            control={control}
            name="authorizedAmount"
            label={
              <>
                Authorized up to <span className="font-normal text-muted-foreground">(optional, PHP)</span>
              </>
            }
            description="Printed on the job order. The shop calls before going over it."
            render={({ field, controlProps }) => <Input {...field} {...controlProps} inputMode="decimal" className="w-full sm:w-48" />}
          />
        )}
      </form>
    </ResponsiveDialog>
  );
}
