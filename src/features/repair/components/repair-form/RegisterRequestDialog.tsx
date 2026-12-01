import { useId, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormAlert } from '../../../../components/shared/FormAlert';
import { ResponsiveDialog } from '../../../../components/shared/ResponsiveDialog';
import { getApiErrorMessage } from '../../../../lib/api/errors';
import type { CreateRegisterRequest } from '../../../../lib/api/registerRequestsApi';
import type { GarageOption } from '../../../../lib/api/vrmsConfigApi';

// The server's limits (register-requests.dto.ts)
const schema = z.object({
  plateNumber: z.string().trim().min(2, 'Enter the plate, 2 to 20 characters.').max(20, 'Enter the plate, 2 to 20 characters.'),
  model: z.string().trim().min(2, 'Enter the model, 2 to 100 characters.').max(100, 'Enter the model, 2 to 100 characters.'),
  garageId: z.string(),
  note: z.string().trim().max(500, 'Keep the note to 500 characters.'),
});
type Values = z.infer<typeof schema>;

const NO_GARAGE = 'none';

interface RegisterRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  garages: GarageOption[];
  /** Resolve once sent; throw to show the message in the dialog (409 when one already waits). */
  onSubmit: (body: CreateRegisterRequest) => Promise<void>;
}

/**
 * Spec 0029 (child 0005), AC-32: asks VMMS to add a truck it doesn't have. The trucks come from
 * VMMS, so VRMS never adds one itself; the request turns Ready when the truck arrives.
 */
export function RegisterRequestDialog({ open, onOpenChange, garages, onSubmit }: RegisterRequestDialogProps) {
  const formId = useId();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { plateNumber: '', model: '', garageId: NO_GARAGE, note: '' },
  });

  const submit = async (values: Values) => {
    setFormError(null);
    try {
      await onSubmit({
        plateNumber: values.plateNumber,
        model: values.model,
        ...(values.garageId !== NO_GARAGE && { garageId: values.garageId }),
        ...(values.note && { note: values.note }),
      });
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'That didn’t send. Try again.'));
    }
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => !isSubmitting && onOpenChange(next)}
      title="Ask VMMS to add a truck"
      description="VMMS Operations add it to the fleet. It shows here as Ready once it arrives."
      footer={
        <>
          <Button type="button" variant="outline" size="touch" className="md:h-10 md:text-body" disabled={isSubmitting} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={formId} size="touch" className="md:h-10 md:text-body" loading={isSubmitting}>
            Send to VMMS
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit(submit)} className="flex flex-col gap-4">
        <FormField
          control={control}
          name="plateNumber"
          label="Plate"
          required
          render={({ field, controlProps }) => <Input {...field} {...controlProps} autoComplete="off" className="font-mono uppercase" />}
        />
        <FormField
          control={control}
          name="model"
          label="Make and model"
          required
          render={({ field, controlProps }) => <Input {...field} {...controlProps} autoComplete="off" placeholder="Isuzu NQR" />}
        />
        <FormField
          control={control}
          name="garageId"
          label="Garage"
          render={({ field, controlProps }) => (
            <Select name={field.name} value={field.value} onValueChange={field.onChange}>
              <SelectTrigger {...controlProps} ref={field.ref} onBlur={field.onBlur} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_GARAGE}>Not sure</SelectItem>
                {garages.map((g) => (
                  <SelectItem key={g.id} value={g.id}>
                    {g.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        <FormField
          control={control}
          name="note"
          label="Note for VMMS"
          description="Where the truck came from, or anything VMMS needs to add it."
          render={({ field, controlProps }) => <Textarea {...field} {...controlProps} rows={3} />}
        />
        {formError && <FormAlert message={formError} />}
      </form>
    </ResponsiveDialog>
  );
}
