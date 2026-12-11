import { useId, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { FieldGroup, FormField } from '@/components/ui/field';
import { FormAlert } from '../../../components/shared/FormAlert';
import { PasswordInput } from '../../../components/shared/PasswordInput';
import { ResponsiveDialog } from '../../../components/shared/ResponsiveDialog';
import { deleteOwnAccount } from '../../../lib/api/authApi';
import { passwordCheckFailure } from '../lib/passwordCheck';
import { DELETION_STEPS, deleteAccountSchema, deleteFailure, type DeleteAccountValues } from '../lib/accountDeletion';

type DeleteAccountDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
};

/**
 * Give it a new `key` on each opening. Your password and what happens; the right password deletes
 * the account at once (`POST /auth/profile/delete-account`).
 */
export function DeleteAccountDialog({ open, onOpenChange, onDeleted }: DeleteAccountDialogProps) {
  const formId = useId();
  const [error, setError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    setError: setFieldError,
    formState: { isSubmitting },
  } = useForm<DeleteAccountValues>({
    resolver: zodResolver(deleteAccountSchema),
    defaultValues: { password: '' },
  });

  const onSubmit = async (values: DeleteAccountValues) => {
    setError(null);
    try {
      await deleteOwnAccount(values.password);
    } catch (err) {
      const password = passwordCheckFailure(err);
      if (password?.kind === 'wrong') {
        setFieldError('password', { message: password.message }, { shouldFocus: true });
      } else {
        setError(password?.message ?? deleteFailure(err));
      }
      return;
    }
    onDeleted();
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => !isSubmitting && onOpenChange(next)}
      title="Delete your account?"
      description="This deletes your WeLinc account in every system you use. You can’t undo it."
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Keep my account
          </Button>
          <Button type="submit" form={formId} variant="destructive" loading={isSubmitting}>
            {isSubmitting ? 'Deleting' : 'Delete my account'}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
        <div>
          <h3 className="text-body font-medium">What happens</h3>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-body text-muted-foreground">
            {DELETION_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
        <FieldGroup className="gap-5">
          <FormField
            control={control}
            name="password"
            label="Your password"
            required
            render={({ field, controlProps }) => (
              <PasswordInput {...field} {...controlProps} autoComplete="current-password" />
            )}
          />
        </FieldGroup>
        {error && <FormAlert message={error} />}
      </form>
    </ResponsiveDialog>
  );
}
