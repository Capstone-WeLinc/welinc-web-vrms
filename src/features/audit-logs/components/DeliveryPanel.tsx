import { useState, type Ref } from 'react';
import { Link } from 'react-router-dom';
import { RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { PlateText } from '../../../components/shared/PlateText';
import { cn } from '../../../lib/utils';
import type { DeliveryItemDetail } from '../../../lib/api/deliveriesApi';
import { manilaDateTime, manilaTime } from '../lib/auditQuery';
import { deliveryTitle, lastAnswer, lastErrorText } from '../lib/deliveries';
import { DeliveryResultPill } from './DeliveryResultPill';
import { Fact, PanelShell, type PanelNav } from './PanelShell';

const MIN_REASON = 5;

function Notice({ bad, title, children }: { bad?: boolean; title: string; children?: string }) {
  return (
    <div className={cn('rounded-lg px-3 py-2.5', bad ? 'bg-error-bg text-destructive' : 'bg-status-pending-bg text-status-pending-fg')}>
      <p className="font-semibold">{title}</p>
      {children && <p>{children}</p>}
    </div>
  );
}

function State({ delivery }: { delivery: DeliveryItemDetail }) {
  const { status, target, ticket, attempts, waitingBehind, lastStatusCode } = delivery;
  const answer = lastAnswer(delivery);
  if (status === 'FAILED') {
    return (
      <Notice bad title={answer || 'This message failed'}>
        {ticket
          ? `Later ${target} messages for this ticket wait until this one is sent or dismissed.`
          : 'It stays here until it is sent or dismissed.'}
      </Notice>
    );
  }
  if (waitingBehind) {
    return <Notice title="Waiting behind a failed message">It goes out once the earlier one is sent or dismissed.</Notice>;
  }
  if (status === 'PENDING' && attempts >= 3) {
    const grant = lastStatusCode === 401 || lastStatusCode === 403 ? ' A grant is probably missing in the sign in service.' : '';
    return (
      <Notice title={answer}>
        {`VRMS keeps trying for up to 24 hours. Next try at ${manilaTime(delivery.nextAttemptAt)}.${grant}`}
      </Notice>
    );
  }
  return (
    <p>
      <DeliveryResultPill row={delivery} />
    </p>
  );
}

/** Retry now and Dismiss; Dismiss opens a reason box first. */
function Actions({ onRetry, onDismiss }: { onRetry: () => void; onDismiss: (reason: string) => void }) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const [short, setShort] = useState(false);
  if (!asking) {
    return (
      <>
        <Button size="sm" onClick={onRetry}>
          <RotateCw aria-hidden="true" />
          Retry now
        </Button>
        <Button size="sm" variant="outline" onClick={() => setAsking(true)}>
          Dismiss
        </Button>
      </>
    );
  }
  return (
    <form
      className="flex w-full flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (reason.trim().length < MIN_REASON) return setShort(true);
        onDismiss(reason.trim());
      }}
    >
      <Label className="flex-col items-stretch gap-1">
        Why dismiss it?
        <Textarea autoFocus maxLength={500} aria-invalid={short || undefined} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Label>
      {short && <p role="alert" className="text-small text-destructive">Say why, in at least {MIN_REASON} characters</p>}
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="outline" onClick={() => setAsking(false)}>
          Keep it
        </Button>
        <Button type="submit" size="sm" variant="destructive">
          Dismiss message
        </Button>
      </div>
    </form>
  );
}

interface DeliveryPanelProps extends PanelNav {
  delivery: DeliveryItemDetail;
  headingRef: Ref<HTMLHeadingElement>;
  /** Both absent without the right to answer other systems. */
  onRetry?: () => void;
  onDismiss?: (reason: string) => void;
}

export function DeliveryPanel({ delivery, headingRef, onRetry, onDismiss, ...nav }: DeliveryPanelProps) {
  const { truck, ticket, referral, lastAttemptAt, attempts, manualRetryCount, dismissReason } = delivery;
  const error = lastErrorText(delivery);
  return (
    <PanelShell
      {...nav}
      title={deliveryTitle(delivery)}
      rowKey={delivery.id}
      headingRef={headingRef}
      footer={
        delivery.status === 'FAILED' && onRetry && onDismiss ? (
          <Actions key={delivery.id} onRetry={onRetry} onDismiss={onDismiss} />
        ) : undefined
      }
    >
      <div className="flex flex-col gap-4 text-body">
        <State delivery={delivery} />
        <dl className="audit-facts grid items-baseline gap-x-3 gap-y-1.5">
          {truck && (
            <Fact label="Truck">
              <PlateText plate={truck.plate} /> <span className="text-muted-foreground">{truck.model}</span>
            </Fact>
          )}
          {ticket ? (
            <Fact label="Ticket">
              <Link to={`/repairs/${ticket.id}`} className="font-mono font-semibold text-primary underline-offset-4 hover:underline">
                {ticket.repairNumber}
              </Link>
            </Fact>
          ) : (
            referral && <Fact label="Referral">{referral.workOrderNumber ?? 'VMMS fuel anomaly'}</Fact>
          )}
          <Fact label="Created">
            <span className="tabular-nums">{manilaDateTime(delivery.createdAt)}</span>
          </Fact>
          {lastAttemptAt && (
            <>
              <Fact label="Last try">
                <span className="tabular-nums">{manilaDateTime(lastAttemptAt)}</span>
              </Fact>
              <Fact label="Tries">
                {attempts}
                {manualRetryCount > 0 && ' since the retry by hand'}
              </Fact>
            </>
          )}
          {error && delivery.status !== 'SENT' && (
            <Fact label="Answer">
              <span className="font-mono wrap-break-word">{error}</span>
            </Fact>
          )}
          {dismissReason && <Fact label="Dismissed">{dismissReason}</Fact>}
        </dl>
        <details key={delivery.id} className="border-t pt-3">
          <summary className="cursor-pointer text-small font-semibold text-muted-strong">What it carried</summary>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-muted p-3 font-mono text-small">
            {JSON.stringify(delivery.payload, null, 2)}
          </pre>
        </details>
      </div>
    </PanelShell>
  );
}
