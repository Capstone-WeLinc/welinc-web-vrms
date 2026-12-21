import { useState, type Ref } from 'react';
import { Link } from 'react-router-dom';
import { RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { PlateText } from '../../../components/shared/PlateText';
import { systemLabel } from '../../../lib/systemLabel';
import { cn } from '../../../lib/utils';
import type { DeliveryDetail } from '../../../lib/api/deliveriesApi';
import type { DeliveryState } from '../hooks/useDelivery';
import { manilaDateTime, manilaTime } from '../lib/auditQuery';
import { deliveryTitle, lastAnswer, lastErrorText, notReadyYet } from '../lib/deliveries';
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

function State({ delivery }: { delivery: DeliveryDetail }) {
  const { status, target, ticket, attempts, waitingBehind, lastStatusCode } = delivery;
  const answer = lastAnswer(delivery);
  if (notReadyYet(delivery)) {
    return <Notice title={answer}>Retry once it can, or dismiss this message.</Notice>;
  }
  if (status === 'FAILED') {
    return (
      <Notice bad title={answer || 'This message failed'}>
        {ticket
          ? `Later ${systemLabel(target)} messages for this ticket wait until this one is sent or dismissed.`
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
function Actions({
  busy,
  note,
  onRetry,
  onDismiss,
}: {
  busy: boolean;
  /** What dismissing this message also does, when it does more than set it aside. */
  note?: string;
  onRetry: () => void;
  onDismiss: (reason: string) => void;
}) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const [short, setShort] = useState(false);
  if (!asking) {
    return (
      <>
        <Button size="sm" disabled={busy} onClick={onRetry}>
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
      {note && <p className="text-small text-warning">{note}</p>}
      <Label className="flex-col items-stretch gap-1">
        Why dismiss it?
        <Textarea autoFocus maxLength={500} aria-invalid={short || undefined} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Label>
      {short && <p role="alert" className="text-small text-destructive">Say why, in at least {MIN_REASON} characters</p>}
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="outline" onClick={() => setAsking(false)}>
          Keep it
        </Button>
        <Button type="submit" size="sm" variant="destructive" disabled={busy}>
          Dismiss message
        </Button>
      </div>
    </form>
  );
}

interface DeliveryPanelProps extends PanelNav {
  openId: string;
  state: DeliveryState;
  headingRef: Ref<HTMLHeadingElement>;
  busy: boolean;
  /** Both absent without the right to answer other systems. */
  onRetry?: () => void;
  onDismiss?: (reason: string) => void;
}

/** One shell whatever the state, so focus and the sheet stay put while the message loads. */
export function DeliveryPanel({ openId, state, headingRef, busy, onRetry, onDismiss, ...nav }: DeliveryPanelProps) {
  const delivery = state.status === 'ready' ? state.delivery : null;
  return (
    <PanelShell
      {...nav}
      title={delivery ? deliveryTitle(delivery) : 'Message'}
      rowKey={openId}
      headingRef={headingRef}
      footer={
        delivery?.status === 'FAILED' && onRetry && onDismiss ? (
          <Actions
            key={delivery.id}
            busy={busy}
            note={
              delivery.kind === 'RETIREMENT_REQUEST'
                ? 'Dismissing cancels the retirement request. The truck stays in service and can take new tickets.'
                : undefined
            }
            onRetry={onRetry}
            onDismiss={onDismiss}
          />
        ) : undefined
      }
    >
      {delivery && <DeliveryBody delivery={delivery} />}
      {state.status === 'loading' && (
        <div aria-busy="true" aria-label="Loading" className="flex flex-col gap-3">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      )}
      {state.status === 'missing' && <p className="text-body text-muted-foreground">This message isn’t available.</p>}
      {state.status === 'error' && (
        <div role="alert" className="flex flex-col items-start gap-2 text-body">
          <p className="text-foreground">This message didn’t load.</p>
          <Button variant="outline" size="sm" onClick={state.retry}>
            Try again
          </Button>
        </div>
      )}
    </PanelShell>
  );
}

function DeliveryBody({ delivery }: { delivery: DeliveryDetail }) {
  const { truck, ticket, referral, lastAttemptAt, attempts, manualRetryCount, dismissReason } = delivery;
  const error = lastErrorText(delivery);
  return (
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
            referral && <Fact label="Referral">{referral.workOrderNumber ?? 'VMMMS fuel anomaly'}</Fact>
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
  );
}
