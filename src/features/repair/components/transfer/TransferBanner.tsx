import { Button } from '@/components/ui/button';
import { Callout } from '../../../../components/shared/Callout';
import { formatDateTime, formatRelativeTime } from '../../../../lib/utils/format';
import type { TransferRequest } from '../../../../types';

interface TransferBannerProps {
  request: TransferRequest;
  /** When the ticket loaded, for "Asked 5 minutes ago". */
  now: number;
  /** Null hides the button; the request's own flags decide (AC-5, AC-7, AC-10). */
  onApprove: (() => void) | null;
  onReject: (() => void) | null;
  onWithdraw: (() => void) | null;
}

/** Spec 0034, AC-4: the waiting transfer request, near the top of the ticket. */
export function TransferBanner({ request, now, onApprove, onReject, onWithdraw }: TransferBannerProps) {
  return (
    <Callout tone="info" title={`Transfer requested by ${request.requester.name}: ${request.reason.name}`} className="mb-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-0.5">
          {request.note && <p className="text-body break-words">{request.note}</p>}
          {request.suggestedMechanic && (
            <p className="text-body text-muted-strong">Suggested: {request.suggestedMechanic.name}</p>
          )}
          <p className="text-caption text-muted-foreground" title={formatDateTime(request.createdAt)}>
            Asked {formatRelativeTime(request.createdAt, new Date(now))}. The ticket keeps its status while it waits.
          </p>
        </div>
        {(onApprove || onReject || onWithdraw) && (
          <div className="flex shrink-0 gap-2">
            {onApprove && (
              <Button size="sm" className="min-h-11 md:min-h-0" onClick={onApprove}>
                Approve
              </Button>
            )}
            {onReject && (
              <Button size="sm" variant="outline" className="min-h-11 md:min-h-0" onClick={onReject}>
                Reject
              </Button>
            )}
            {onWithdraw && (
              <Button size="sm" variant="outline" className="min-h-11 md:min-h-0" onClick={onWithdraw}>
                Withdraw
              </Button>
            )}
          </div>
        )}
      </div>
    </Callout>
  );
}
