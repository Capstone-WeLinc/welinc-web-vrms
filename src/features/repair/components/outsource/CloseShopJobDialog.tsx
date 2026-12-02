import { useId, useMemo, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { FileText, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Callout } from '../../../../components/shared/Callout';
import { FormAlert } from '../../../../components/shared/FormAlert';
import { ResponsiveDialog } from '../../../../components/shared/ResponsiveDialog';
import { removeAttachment, uploadAttachment } from '../../../../lib/api/attachmentsApi';
import { getApiErrorMessage } from '../../../../lib/api/errors';
import type { CloseShopJobBody } from '../../../../lib/api/outsourceApi';
import { formatPesoExact } from '../../../../lib/utils/format';
import type { OutsourceJob } from '../../../../types';
import { useTicketFiles } from '../../hooks/ticketFiles';
import { guardedClose } from '../../hooks/useEditSession';
import { toLocalInput } from '../../lib/expedite';
import {
  approvalPreviewText,
  approvalRuleFor,
  closeShopJobBody,
  closeShopJobSchema,
  INSPECTION_NOTE_MAX,
  parsePeso,
  type CloseShopJobValues,
} from '../../lib/outsource';

interface CloseShopJobDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticketId: string;
  job: OutsourceJob;
  /** The ticket's version as the dialog opened (optimistic lock). */
  lastUpdatedAt: string;
  /** Resolve once closed (the page closes the dialog); throw to show the message here. */
  onSubmit: (body: CloseShopJobBody) => Promise<void>;
}

/** Spec 0017's receipt types: photos of the paper, or the shop's PDF. */
const RECEIPT_ACCEPT = 'image/jpeg,image/png,image/heic,application/pdf,.heic,.pdf';

/**
 * Spec 0038, 0003 AC-32 to AC-34: close the shop job with the shop's receipts, the final cost and
 * the return date. Receipts upload at once, linked to the job; the preview says whether the close
 * waits for approval, by the server's own rule.
 */
export function CloseShopJobDialog({ open, onOpenChange, ticketId, job, lastUpdatedAt, onSubmit }: CloseShopJobDialogProps) {
  const formId = useId();
  const receiptsLabelId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const { attachments } = useTicketFiles();
  const [openedAt] = useState(() => Date.now());
  const [uploading, setUploading] = useState(0);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const resolver = useMemo(() => zodResolver(closeShopJobSchema(openedAt, job.sentAt)), [openedAt, job.sentAt]);
  const {
    control,
    handleSubmit,
    formState: { isDirty, isSubmitting },
  } = useForm<CloseShopJobValues>({
    resolver,
    mode: 'onTouched',
    // 0004 AC-45: after a return, the last submission is the starting point
    defaultValues: {
      finalCost: job.finalCost != null ? job.finalCost.toFixed(2) : '',
      returnedAt: toLocalInput(job.returnedAt ?? new Date(openedAt).toISOString()),
      inspectionNote: job.inspectionNote ?? '',
    },
  });
  const costText = useWatch({ control, name: 'finalCost' });

  const receipts = (attachments.list?.items ?? []).filter((item) => item.kind === 'RECEIPT' && item.outsourcedJobId === job.id);
  const cost = parsePeso(costText);
  const rule = job.approvalPolicy && Number.isFinite(cost) && cost > 0 ? approvalRuleFor(cost, job.authorizedAmount, job.approvalPolicy) : null;
  const preview = job.approvalPolicy ? approvalPreviewText(rule, job.approvalPolicy, job.authorizedAmount) : null;

  const addReceipts = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setReceiptError(null);
    setUploading((n) => n + files.length);
    for (const file of Array.from(files)) {
      try {
        await uploadAttachment(ticketId, file, { kind: 'RECEIPT', outsourcedJobId: job.id });
      } catch (err) {
        setReceiptError(getApiErrorMessage(err, `${file.name} didn’t upload. Try again.`));
      } finally {
        setUploading((n) => n - 1);
      }
    }
    await attachments.reload();
  };
  const dropReceipt = async (id: string) => {
    setReceiptError(null);
    try {
      await removeAttachment(ticketId, id);
      await attachments.reload();
    } catch (err) {
      setReceiptError(getApiErrorMessage(err, 'That receipt didn’t come off. Try again.'));
    }
  };

  const changeOpen = guardedClose(isDirty, isSubmitting || uploading > 0, onOpenChange);
  const submit = async (values: CloseShopJobValues) => {
    setFormError(null);
    if (receipts.length === 0) {
      setReceiptError('Add the shop’s receipt.');
      return;
    }
    try {
      await onSubmit(
        closeShopJobBody(
          values,
          receipts.map((r) => r.id),
          lastUpdatedAt,
        ),
      );
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'That didn’t save. Try again.'));
    }
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => void changeOpen(next)}
      title={`Close ${job.jobOrderNumber}`}
      description={`The truck is back from ${job.shopName}. The receipt is the proof of the work.`}
      footer={
        <>
          <Button type="button" variant="outline" size="touch" className="md:h-10 md:text-body" disabled={isSubmitting} onClick={() => void changeOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" form={formId} size="touch" className="md:h-10 md:text-body" loading={isSubmitting} disabled={uploading > 0}>
            {rule ? 'Send for approval' : 'Close shop job'}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit(submit)} className="flex flex-col gap-5">
        {formError && <FormAlert message={formError} />}
        <div role="group" aria-labelledby={receiptsLabelId} className="flex flex-col gap-2">
          <span id={receiptsLabelId} className="text-body font-medium">
            Receipts <span aria-hidden="true" className="text-destructive">*</span>
          </span>
          {receipts.length > 0 && (
            <ul className="flex flex-col gap-1">
              {receipts.map((receipt) => (
                <li key={receipt.id} className="flex min-w-0 items-center gap-2 text-body">
                  <FileText aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                  <a href={receipt.url} target="_blank" rel="noreferrer" className="min-w-0 truncate underline-offset-2 hover:underline">
                    {receipt.fileName}
                  </a>
                  {receipt.canRemove && (
                    <Button type="button" variant="ghost" size="icon" className="ml-auto size-11 shrink-0 md:size-8" aria-label={`Remove ${receipt.fileName}`} onClick={() => void dropReceipt(receipt.id)}>
                      <Trash2 aria-hidden="true" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <input
            ref={fileInput}
            type="file"
            accept={RECEIPT_ACCEPT}
            multiple
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              void addReceipts(e.target.files);
              e.target.value = '';
            }}
          />
          <Button type="button" variant="outline" size="sm" className="min-h-11 self-start md:min-h-0" loading={uploading > 0} onClick={() => fileInput.current?.click()}>
            {receipts.length > 0 ? 'Add another receipt' : 'Add receipt'}
          </Button>
          <p className="text-caption text-muted-foreground">Photos or PDF files of the shop’s receipt.</p>
          {receiptError && <p className="text-caption text-destructive">{receiptError}</p>}
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            control={control}
            name="finalCost"
            label="Final cost (PHP)"
            required
            description={job.authorizedAmount != null ? `Authorized up to ${formatPesoExact(job.authorizedAmount)}.` : 'No amount was authorized.'}
            render={({ field, controlProps }) => <Input {...field} {...controlProps} inputMode="decimal" />}
          />
          <FormField
            control={control}
            name="returnedAt"
            label="Returned"
            required
            render={({ field, controlProps }) => <Input {...field} {...controlProps} type="datetime-local" />}
          />
        </div>
        <FormField
          control={control}
          name="inspectionNote"
          label={
            <>
              Inspection note <span className="font-normal text-muted-foreground">(optional)</span>
            </>
          }
          render={({ field, controlProps }) => <Textarea {...field} {...controlProps} rows={2} maxLength={INSPECTION_NOTE_MAX} />}
        />
        {preview ? (
          <Callout tone="warning" title={preview}>
            The ticket waits in Pending approval until someone with the approval permission approves it.
          </Callout>
        ) : (
          Number.isFinite(cost) && cost > 0 && <p className="text-caption text-muted-foreground">No approval needed. The ticket closes and the cost joins its total.</p>
        )}
      </form>
    </ResponsiveDialog>
  );
}
