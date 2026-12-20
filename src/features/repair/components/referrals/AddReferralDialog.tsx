import { useEffect, useId, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormAlert } from '../../../../components/shared/FormAlert';
import { ResponsiveDialog } from '../../../../components/shared/ResponsiveDialog';
import type { FixOffer } from '../../../../lib/api/aiApi';
import { getApiErrorMessage } from '../../../../lib/api/errors';
import { getCategories, type IssueCategory } from '../../../../lib/api/knowledgeApi';
import { referralLabel, type ReferralDetail, type ReferralIssueLine } from '../../../../lib/api/referralsApi';
import { guardedClose } from '../../hooks/useEditSession';
import { referralAddDefaults, referralAddSchema, toIssueLines, type ReferralAddValues } from '../../lib/referralAdd';
import { IssueHints } from '../IssueHints';

interface AddReferralDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  referral: ReferralDetail;
  /** The open ticket the findings join, as the sheet loaded it. */
  ticket: { id: string; repairNumber: string; updatedAt: string };
  /** Resolve once handled (the sheet closes); throw to show the message here. */
  onSave: (issues: ReferralIssueLine[]) => Promise<void>;
}

/** Spec 0029, AC-9: one issue line per VMMS finding, added to the truck's open ticket. */
export function AddReferralDialog({ open, onOpenChange, referral, ticket, onSave }: AddReferralDialogProps) {
  const formId = useId();
  const [formError, setFormError] = useState<string | null>(null);
  const [categories, setCategories] = useState<IssueCategory[] | null>(null);
  const [listFailed, setListFailed] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { isDirty, isSubmitting },
  } = useForm<ReferralAddValues>({
    resolver: zodResolver(referralAddSchema),
    defaultValues: referralAddDefaults(referral),
  });
  const { fields } = useFieldArray({ control, name: 'issues' });
  const lines = useWatch({ control, name: 'issues' });
  /** By line number: the guides each line's hints showed. */
  const offers = useRef<Record<number, FixOffer[]>>({});

  useEffect(() => {
    let cancelled = false;
    getCategories()
      .then((cats) => {
        if (!cancelled) setCategories(cats.filter((c) => c.isActive));
      })
      .catch(() => {
        if (cancelled) return;
        setCategories([]);
        setListFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const changeOpen = guardedClose(isDirty, isSubmitting, onOpenChange);
  const submit = async (values: ReferralAddValues) => {
    setFormError(null);
    try {
      await onSave(toIssueLines(values).map((line, i) => (offers.current[i] ? { ...line, offers: offers.current[i] } : line)));
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'That didn’t save. Try again.'));
    }
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => void changeOpen(next)}
      title={`Add to ${ticket.repairNumber}`}
      description={`The findings from ${referralLabel(referral)} join this ticket’s work list, and VMMMS sees the link.`}
      footer={
        <>
          <Button type="button" variant="outline" size="touch" className="md:h-10 md:text-body" disabled={isSubmitting} onClick={() => void changeOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" form={formId} size="touch" className="md:h-10 md:text-body" loading={isSubmitting}>
            {fields.length === 1 ? 'Add 1 issue' : `Add ${fields.length} issues`}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={(event) => void handleSubmit(submit)(event)} className="flex flex-col gap-5">
        {formError && <FormAlert message={formError} />}
        <ol className="flex flex-col divide-y divide-divider">
          {fields.map((line, index) => (
            <li key={line.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
              <span className="text-label text-muted-strong">
                Finding <span className="tabular-nums">{index + 1}</span> of <span className="tabular-nums">{fields.length}</span>
              </span>
              <FormField
                control={control}
                name={`issues.${index}.categoryId`}
                label="System"
                required
                description={listFailed ? 'Couldn’t load the systems. Close and open this again to retry.' : undefined}
                render={({ field, controlProps }) => (
                  <Select name={field.name} value={field.value} onValueChange={field.onChange} disabled={categories === null}>
                    <SelectTrigger {...controlProps} ref={field.ref} onBlur={field.onBlur} className="w-full">
                      <SelectValue placeholder={categories === null ? 'Loading systems' : 'Choose a system'} />
                    </SelectTrigger>
                    <SelectContent>
                      {(categories ?? []).map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FormField
                control={control}
                name={`issues.${index}.description`}
                label="Issue"
                required
                render={({ field, controlProps }) => <Textarea {...field} {...controlProps} rows={2} />}
              />
              <IssueHints
                text={lines[index]?.description ?? ''}
                ticketId={ticket.id}
                draftIssues={lines.slice(0, index).map((above) => above.description.trim() || 'Issue')}
                onOffers={(shown) => {
                  offers.current[index] = shown;
                }}
              />
            </li>
          ))}
        </ol>
      </form>
    </ResponsiveDialog>
  );
}
