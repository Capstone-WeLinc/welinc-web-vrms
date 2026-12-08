import { useId, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { FieldRequiredNote, FormField } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormAlert } from '../../../components/shared/FormAlert';
import { ResponsiveDialog } from '../../../components/shared/ResponsiveDialog';
import type { AddTimeEntryPayload, EditTimeEntryPayload } from '../../../lib/api/repairApi';
import { formatClockTime } from '../../../lib/utils/format';
import type { MechanicAssignment, TicketTimeEntry } from '../../../types';
import { guardedClose } from '../hooks/useEditSession';
import {
  TIME_REASON_MAX,
  TIME_REASON_MIN,
  addTimeEntrySchema,
  buildAddTimePayload,
  buildEditTimePayload,
  editTimeEntrySchema,
  timeReasonOnlySchema,
  toManilaInput,
  type AddTimeEntryValues,
  type EditTimeEntryValues,
  type TimeReasonOnlyValues,
} from '../lib/timeCorrections';
import { entryShownSeconds, formatEntrySpan, formatLogged } from '../lib/timeLog';

const REASON_HINT = `${TIME_REASON_MIN} to ${TIME_REASON_MAX} characters.`;

interface AddTimeEntryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Snapshot of the ticket's pickable mechanics (everyone assigned except the viewer). */
  mechanics: MechanicAssignment[];
  /** Returns an inline error message to keep in the dialog, or null when handled. */
  onSave: (payload: AddTimeEntryPayload) => Promise<string | null>;
}

/** Spec 0039, AC-27: add a missed time entry for an assigned mechanic with a reason. */
export function AddTimeEntryDialog({ open, onOpenChange, mechanics, onSave }: AddTimeEntryDialogProps) {
  const formId = useId();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { isDirty, isSubmitting },
  } = useForm<AddTimeEntryValues>({
    resolver: zodResolver(addTimeEntrySchema),
    mode: 'onTouched',
    defaultValues: {
      mechanicId: mechanics.length === 1 ? mechanics[0].id : '',
      startedAt: '',
      endedAt: '',
      reason: '',
    },
  });

  const changeOpen = guardedClose(isDirty, isSubmitting, onOpenChange);
  const submit = async (values: AddTimeEntryValues) => {
    setFormError(null);
    const error = await onSave(buildAddTimePayload(values));
    if (error) setFormError(error);
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => void changeOpen(next)}
      title="Add time"
      description="Record missed work time for a mechanic on this ticket. Times are Manila time."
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
          <Button type="submit" form={formId} size="touch" className="md:h-10 md:text-body" loading={isSubmitting}>
            Add time
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit(submit)} className="flex flex-col gap-5">
        <FieldRequiredNote />
        {formError && <FormAlert message={formError} />}
        <FormField
          control={control}
          name="mechanicId"
          label="Mechanic"
          required
          render={({ field, controlProps }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger {...controlProps} className="w-full" onBlur={field.onBlur}>
                <SelectValue placeholder="Choose a mechanic" />
              </SelectTrigger>
              <SelectContent>
                {mechanics.map((mechanic) => (
                  <SelectItem key={mechanic.id} value={mechanic.id}>
                    {mechanic.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        <FormField
          control={control}
          name="startedAt"
          label="Start"
          required
          render={({ field, controlProps }) => (
            <Input {...field} {...controlProps} type="datetime-local" className="w-full sm:w-fit" />
          )}
        />
        <FormField
          control={control}
          name="endedAt"
          label="End"
          required
          render={({ field, controlProps }) => (
            <Input {...field} {...controlProps} type="datetime-local" className="w-full sm:w-fit" />
          )}
        />
        <FormField
          control={control}
          name="reason"
          label="Reason"
          required
          description={`Shown in the ticket’s activity. ${REASON_HINT}`}
          render={({ field, controlProps }) => <Textarea {...field} {...controlProps} rows={2} />}
        />
      </form>
    </ResponsiveDialog>
  );
}

interface EditTimeEntryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Snapshot of the entry as the dialog opened, so 3 s ticket refetches never reset the form. */
  entry: TicketTimeEntry;
  /** Returns an inline error message to keep in the dialog, or null when handled. */
  onSave: (payload: EditTimeEntryPayload) => Promise<string | null>;
}

/** Spec 0039, AC-27: change the start or end of someone else's time entry, sending only what changed. */
export function EditTimeEntryDialog({ open, onOpenChange, entry, onSave }: EditTimeEntryDialogProps) {
  const formId = useId();
  const [formError, setFormError] = useState<string | null>(null);
  const [initial] = useState(() => ({
    startedAt: toManilaInput(entry.startedAt),
    endedAt: entry.endedAt ? toManilaInput(entry.endedAt) : '',
    running: entry.endedAt === null,
    rawStartedAt: entry.startedAt,
    rawEndedAt: entry.endedAt,
  }));
  const resolver = useMemo(() => zodResolver(editTimeEntrySchema(initial)), [initial]);
  const {
    control,
    handleSubmit,
    formState: { isDirty, isSubmitting },
  } = useForm<EditTimeEntryValues>({
    resolver,
    mode: 'onTouched',
    defaultValues: {
      startedAt: initial.startedAt,
      endedAt: initial.endedAt,
      reason: '',
    },
  });

  const changeOpen = guardedClose(isDirty, isSubmitting, onOpenChange);
  const submit = async (values: EditTimeEntryValues) => {
    setFormError(null);
    const payload = buildEditTimePayload(values, initial);
    if (!payload) {
      setFormError(initial.running ? 'Change the start time first.' : 'Change the start or end time first.');
      return;
    }
    const error = await onSave(payload);
    if (error) setFormError(error);
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => void changeOpen(next)}
      title="Change times"
      description={`${entry.mechanicName}, ${formatEntrySpan(entry)}. Times are Manila time.`}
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
          <Button type="submit" form={formId} size="touch" className="md:h-10 md:text-body" loading={isSubmitting}>
            Save times
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit(submit)} className="flex flex-col gap-5">
        <FieldRequiredNote />
        {formError && <FormAlert message={formError} />}
        <FormField
          control={control}
          name="startedAt"
          label="Start"
          required
          render={({ field, controlProps }) => (
            <Input {...field} {...controlProps} type="datetime-local" className="w-full sm:w-fit" />
          )}
        />
        {!initial.running && (
          <FormField
            control={control}
            name="endedAt"
            label="End"
            required
            render={({ field, controlProps }) => (
              <Input {...field} {...controlProps} type="datetime-local" className="w-full sm:w-fit" />
            )}
          />
        )}
        <FormField
          control={control}
          name="reason"
          label="Reason"
          required
          description={`Shown in the ticket’s activity. ${REASON_HINT}`}
          render={({ field, controlProps }) => <Textarea {...field} {...controlProps} rows={2} />}
        />
      </form>
    </ResponsiveDialog>
  );
}

interface TimeEntryReasonDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: 'stop' | 'remove';
  /** Snapshot of the entry as the dialog opened. */
  entry: TicketTimeEntry;
  /** Returns an inline error message to keep in the dialog, or null when handled. */
  onSave: (reason: string) => Promise<string | null>;
}

/** Spec 0039, AC-27: stop a running clock or remove a time entry with a reason. */
export function TimeEntryReasonDialog({ open, onOpenChange, kind, entry, onSave }: TimeEntryReasonDialogProps) {
  const formId = useId();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { isDirty, isSubmitting },
  } = useForm<TimeReasonOnlyValues>({
    resolver: zodResolver(timeReasonOnlySchema),
    mode: 'onTouched',
    defaultValues: { reason: '' },
  });

  const changeOpen = guardedClose(isDirty, isSubmitting, onOpenChange);
  const submit = async (values: TimeReasonOnlyValues) => {
    setFormError(null);
    const error = await onSave(values.reason.trim());
    if (error) setFormError(error);
  };

  const isRemove = kind === 'remove';
  const title = isRemove ? 'Remove time entry' : 'Stop clock';
  const description = isRemove
    ? `${entry.mechanicName}, ${formatEntrySpan(entry)} (${formatLogged(entryShownSeconds(entry))}). The entry stays in the list, struck through, and no longer counts.`
    : `${entry.mechanicName}, running since ${formatClockTime(entry.startedAt)}. The clock stops now.`;

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => void changeOpen(next)}
      title={title}
      description={description}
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
            variant={isRemove ? 'destructive' : 'default'}
            size="touch"
            className="md:h-10 md:text-body"
            loading={isSubmitting}
          >
            {isRemove ? 'Remove entry' : 'Stop clock'}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit(submit)} className="flex flex-col gap-5">
        <FieldRequiredNote />
        {formError && <FormAlert message={formError} />}
        <FormField
          control={control}
          name="reason"
          label="Reason"
          required
          description={`Shown in the ticket’s activity. ${REASON_HINT}`}
          render={({ field, controlProps }) => <Textarea {...field} {...controlProps} rows={2} />}
        />
      </form>
    </ResponsiveDialog>
  );
}
