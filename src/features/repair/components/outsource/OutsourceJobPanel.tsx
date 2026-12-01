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
import { lateText } from '../../lib/outsource';

interface OutsourceJobPanelProps {
  ticketId: string;
  job: OutsourceJob;
  /** The time of the last fetch, for "N days late". */
  now: number;
  /** After a Retry stored the job order: the ticket reloads to pick up its id. */
  onJobOrderStored: () => void;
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

/** Spec 0038, 0002 AC-22: the open shop job, while the truck is at the shop or awaiting approval. */
export function OutsourceJobPanel({ ticketId, job, now, onJobOrderStored }: OutsourceJobPanelProps) {
  const late = lateText(job, now);
  return (
    <DetailSection title={`At ${job.shopName}`}>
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
        <DetailItem label="Work requested" className="sm:col-span-2">
          <span className="block whitespace-pre-line">{job.workRequested}</span>
        </DetailItem>
      </dl>
    </DetailSection>
  );
}
