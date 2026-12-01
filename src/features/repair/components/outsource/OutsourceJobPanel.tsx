import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DetailItem, DetailSection } from '../../../../components/shared/DetailSection';
import { useToast } from '../../../../context/toast';
import { getApiErrorMessage } from '../../../../lib/api/errors';
import { retryJobOrder } from '../../../../lib/api/outsourceApi';
import { formatDateTime, formatPesoExact } from '../../../../lib/utils/format';
import type { OutsourceJob } from '../../../../types';
import { useTicketFiles } from '../../hooks/ticketFiles';
import { APPROVAL_RULE_TEXT, lateText, overAuthorizedText, shopDaysText } from '../../lib/outsource';

interface OutsourceJobPanelProps {
  ticketId: string;
  job: OutsourceJob;
  /** The time of the last fetch, for "N days late". */
  now: number;
  /** After a Retry stored the job order: the ticket reloads to pick up its id. */
  onJobOrderStored: () => void;
  /** 0003 AC-32: Close shop job; omitted unless the caller may close it now. */
  onClose?: () => void;
  /** 0004 AC-42: Approve and Return; omitted unless the caller may decide (never the closer for Approve). */
  onApprove?: () => void;
  onReturn?: () => void;
  /** 0004 AC-44: the viewer recorded this close. */
  viewerClosed?: boolean;
}

/** 0002 AC-26: the stored job order's download, or Retry when the send couldn't store it. */
function JobOrderLink({ ticketId, job, onStored }: { ticketId: string; job: OutsourceJob; onStored: () => void }) {
  const { attachments } = useTicketFiles();
  const { showToast } = useToast();
  const [retrying, setRetrying] = useState(false);
  const file = job.jobOrderId ? attachments.list?.items.find((item) => item.id === job.jobOrderId) : undefined;

  if (!job.jobOrderId) {
    const retry = async () => {
      setRetrying(true);
      try {
        await retryJobOrder(ticketId);
        await attachments.reload();
        onStored();
      } catch (err) {
        showToast(getApiErrorMessage(err, 'The job order still isn’t ready. Try again in a minute.'), 'error');
      } finally {
        setRetrying(false);
      }
    };
    return (
      <span className="flex flex-wrap items-center gap-x-2">
        <span className="text-muted-foreground">Job order not ready.</span>
        <Button type="button" variant="link" size="sm" className="h-auto min-h-11 px-0 md:min-h-0" loading={retrying} onClick={() => void retry()}>
          Retry
        </Button>
      </span>
    );
  }
  // A job order the caller may not see (it carries money) has no link in their file list
  if (!file) return null;
  return (
    <Button asChild variant="link" size="sm" className="h-auto min-h-11 gap-1 px-0 md:min-h-0">
      <a href={file.url} download={file.fileName} target="_blank" rel="noreferrer">
        <Download aria-hidden="true" className="size-4" />
        Download job order
      </a>
    </Button>
  );
}

/** 0003: the job's receipts, from the ticket's file list (the caller's money right decides what is in it). */
function JobReceipts({ jobId }: { jobId: string }) {
  const { attachments } = useTicketFiles();
  const receipts = (attachments.list?.items ?? []).filter((item) => item.kind === 'RECEIPT' && item.outsourcedJobId === jobId);
  if (receipts.length === 0) return null;
  return (
    <DetailItem label={receipts.length === 1 ? 'Receipt' : 'Receipts'}>
      {receipts.map((receipt) => (
        <a key={receipt.id} href={receipt.url} target="_blank" rel="noreferrer" className="block truncate underline-offset-2 hover:underline">
          {receipt.fileName}
        </a>
      ))}
    </DetailItem>
  );
}

/** Spec 0038, 0002 AC-22: the open shop job, while the truck is at the shop or awaiting approval. */
export function OutsourceJobPanel({ ticketId, job, now, onJobOrderStored, onClose, onApprove, onReturn, viewerClosed = false }: OutsourceJobPanelProps) {
  const late = lateText(job, now);
  const submitted = job.state === 'AWAITING_APPROVAL';
  return (
    <DetailSection
      title={submitted ? `Back from ${job.shopName}` : `At ${job.shopName}`}
      action={
        onClose ? (
          <Button size="sm" onClick={onClose}>
            Close shop job
          </Button>
        ) : undefined
      }
    >
      {submitted && (
        <div className="-mt-2 flex flex-col gap-1">
          <p className="text-body text-muted-foreground">
            Waiting for approval.{job.approvalRule && job.moneyVisible ? ` ${APPROVAL_RULE_TEXT[job.approvalRule]}` : ''}
          </p>
          {viewerClosed && job.noOtherApprover && (
            <p className="text-body text-warning">
              No one else can approve this yet. Ask an Admin to give the approval permission to someone, or use a status override.
            </p>
          )}
        </div>
      )}
      {job.returnedCount > 0 && job.lastReturnReason && job.state === 'AT_SHOP' && (
        <p className="-mt-2 text-body break-words text-warning">Returned for changes: {job.lastReturnReason}</p>
      )}
      <dl className="grid gap-3 sm:grid-cols-2">
        <DetailItem label="Job order">
          <span className="block">{job.jobOrderNumber}</span>
          <JobOrderLink ticketId={ticketId} job={job} onStored={onJobOrderStored} />
        </DetailItem>
        <DetailItem label="Reason">
          <span className="block">{job.reasonName}</span>
          {job.reasonNote && <span className="block text-caption text-muted-foreground">{job.reasonNote}</span>}
        </DetailItem>
        <DetailItem label="Sent">
          <time dateTime={job.sentAt}>{formatDateTime(job.sentAt)}</time>
          <span className="block text-caption text-muted-foreground">by {job.sentByName}</span>
        </DetailItem>
        <DetailItem label="Expected return">
          <time dateTime={job.expectedAt}>{formatDateTime(job.expectedAt)}</time>
          {late && <span className="block text-caption font-medium text-destructive">{late}</span>}
        </DetailItem>
        {job.moneyVisible && (
          <DetailItem label="Authorized up to">{job.authorizedAmount != null ? formatPesoExact(job.authorizedAmount) : 'No amount set'}</DetailItem>
        )}
        {submitted && job.returnedAt && (
          <DetailItem label="Returned">
            <time dateTime={job.returnedAt}>{formatDateTime(job.returnedAt)}</time>
            {job.closedByName && <span className="block text-caption text-muted-foreground">closed by {job.closedByName}</span>}
          </DetailItem>
        )}
        {submitted && job.moneyVisible && job.finalCost != null && (
          <DetailItem label="Final cost">
            <span className="block">{formatPesoExact(job.finalCost)}</span>
            {overAuthorizedText(job.finalCost, job.authorizedAmount) && (
              <span className="block text-caption text-muted-foreground">{overAuthorizedText(job.finalCost, job.authorizedAmount)}</span>
            )}
          </DetailItem>
        )}
        {submitted && shopDaysText(job) && <DetailItem label="Time at the shop">{shopDaysText(job)}</DetailItem>}
        {submitted && job.moneyVisible && <JobReceipts jobId={job.id} />}
        {submitted && job.inspectionNote && (
          <DetailItem label="Inspection note" className="sm:col-span-2">
            <span className="block whitespace-pre-line">{job.inspectionNote}</span>
          </DetailItem>
        )}
        <DetailItem label="Work requested" className="sm:col-span-2">
          <span className="block whitespace-pre-line">{job.workRequested}</span>
        </DetailItem>
      </dl>
      {(onApprove || onReturn) && (
        <div className="flex flex-wrap gap-2">
          {onApprove && (
            <Button size="sm" className="min-h-11 md:min-h-0" onClick={onApprove}>
              Approve
            </Button>
          )}
          {onReturn && (
            <Button size="sm" variant="outline" className="min-h-11 md:min-h-0" onClick={onReturn}>
              Return
            </Button>
          )}
        </div>
      )}
    </DetailSection>
  );
}
