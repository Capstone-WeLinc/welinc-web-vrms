import { useWatch, type Control } from 'react-hook-form';
import { FormField } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control';
import { Textarea } from '@/components/ui/textarea';
import { NOTE_MAX, type NoteFormValues } from '../lib/resolutionForm';

interface CloseFieldsProps {
  control: Control<NoteFormValues>;
  /** The opening reading: the closing one is at least this. */
  opening: number;
  /** AC-28: the caller may ask VMMS to retire the truck (ticket.verify, a truck VMMS knows). */
  canRetire: boolean;
}

/**
 * Spec 0029 (child 0005): the close's own fields. AC-31: the closing odometer, sent to VMMS with
 * Completed. AC-28: "Beyond repair" with its reason asks VMMS to retire the truck instead.
 */
export function CloseFields({ control, opening, canRetire }: CloseFieldsProps) {
  const outcome = useWatch({ control, name: 'close.outcome' });
  return (
    <>
      <FormField
        control={control}
        name="close.odometer"
        label="Closing odometer (km)"
        required
        description={<>After the road test. Opened at {opening.toLocaleString('en-US')}&nbsp;km.</>}
        render={({ field, controlProps }) => (
          <Input {...field} {...controlProps} value={field.value ?? ''} inputMode="numeric" autoComplete="off" className="tabular-nums" />
        )}
      />
      {canRetire && (
        <FormField
          control={control}
          name="close.outcome"
          label="Outcome"
          render={({ field, labelId }) => (
            <SegmentedControl aria-labelledby={labelId} className="self-start" value={field.value ?? 'REPAIRED'} onValueChange={field.onChange}>
              <SegmentedControlItem value="REPAIRED">Repaired</SegmentedControlItem>
              <SegmentedControlItem value="BEYOND_REPAIR">Beyond repair</SegmentedControlItem>
            </SegmentedControl>
          )}
        />
      )}
      {canRetire && outcome === 'BEYOND_REPAIR' && (
        <FormField
          control={control}
          name="close.reason"
          label="Why is it beyond repair?"
          required
          description={
            <>
              VMMMS is asked to retire the truck. It stays Under repair there until VMMMS answers. 5 to {NOTE_MAX}&nbsp;characters.
            </>
          }
          render={({ field, controlProps }) => <Textarea {...field} {...controlProps} value={field.value ?? ''} rows={3} />}
        />
      )}
      {canRetire && outcome === 'BEYOND_REPAIR' && (
        <FormField
          control={control}
          name="close.cost"
          label="Estimated repair cost (₱)"
          description="Optional. What fixing it would cost, so VMMMS can weigh it against retiring the truck."
          render={({ field, controlProps }) => (
            <Input {...field} {...controlProps} value={field.value ?? ''} inputMode="decimal" autoComplete="off" className="tabular-nums" />
          )}
        />
      )}
    </>
  );
}
