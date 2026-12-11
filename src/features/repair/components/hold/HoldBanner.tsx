import { Button } from '@/components/ui/button';
import { BadgePill } from '../../../../components/shared/BadgePill';
import { Callout } from '../../../../components/shared/Callout';
import { formatDateTime, formatNearDateTime } from '../../../../lib/utils/format';
import type { HoldDetail, HoldToDecide } from '../../../../types';
import { holdBannerText, holdIsLate, lateLabel } from '../../lib/hold';
import { TicketBannerStrip } from '../TicketBannerStrip';

interface HoldActions {
  /** Null hides the button; the hold's own flags decide (AC-9, AC-10, AC-13). */
  onResume: (() => void) | null;
  onChangeDate: (() => void) | null;
  onConfirm: (() => void) | null;
  onReject: (() => void) | null;
}

interface HoldBannerProps extends HoldActions {
  hold: HoldDetail;
  /** When the ticket loaded. */
  now: number;
  busy: boolean;
}

function ActionButtons({ onResume, onChangeDate, onConfirm, onReject, busy, touch }: HoldActions & { busy: boolean; touch: boolean }) {
  const size = touch ? 'min-h-11 md:min-h-0' : undefined;
  return (
    <>
      {onResume && (
        <Button size="sm" className={size} disabled={busy} onClick={onResume}>
          Resume
        </Button>
      )}
      {onChangeDate && (
        <Button size="sm" variant="outline" className={size} disabled={busy} onClick={onChangeDate}>
          Change date
        </Button>
      )}
      {onConfirm && (
        <Button size="sm" variant="outline" className={size} disabled={busy} onClick={onConfirm}>
          Confirm
        </Button>
      )}
      {onReject && (
        <Button size="sm" variant="outline" className={size} disabled={busy} onClick={onReject}>
          Reject
        </Button>
      )}
    </>
  );
}

/**
 * Spec 0049, AC-17: the open hold near the top of the ticket: the reason, since when, the date it
 * is back, the parts, the note, "Waiting for the Chief to confirm" while pending, and "Parts late"
 * in the danger style once the date has passed (AC-14).
 */
export function HoldBanner({ hold, now, busy, ...actions }: HoldBannerProps) {
  const late = hold.late || holdIsLate(hold, now);
  const text = holdBannerText(hold, new Date(now));
  const pending = hold.decision === 'PENDING';
  const flags = (
    <>
      {late && <BadgePill className="bg-destructive/10 text-destructive">{lateLabel(hold.reasonCode)}</BadgePill>}
      {pending && <BadgePill className="bg-highlight/15 text-foreground">Waiting for the Chief to confirm</BadgePill>}
    </>
  );
  const details = (
    <div className="flex min-w-0 flex-col gap-1">
      <p className="text-body">
        <span title={formatDateTime(hold.startedAt)}>{text.since}</span>, <span title={formatDateTime(hold.expectedAt)}>{text.back.toLowerCase()}</span>
      </p>
      {hold.parts.length > 0 && (
        <ul aria-label="Parts it waits for" className="flex flex-col gap-0.5 text-body">
          {hold.parts.map((part) => (
            <li key={part.id} className="break-words">
              {part.quantity} × {part.name}
              {part.supplier && <span className="text-muted-foreground">, from {part.supplier}</span>}
            </li>
          ))}
        </ul>
      )}
      {hold.note && <p className="text-body break-words">{hold.note}</p>}
      <p className="text-caption text-muted-foreground">Placed by {hold.requestedByName}.</p>
    </div>
  );
  const hasActions = Object.values(actions).some(Boolean);
  return (
    <>
      <Callout tone={late ? 'destructive' : 'info'} title={text.title} className="lg:hidden">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-1.5">{flags}</div>
          {details}
          {hasActions && (
            <div className="flex flex-wrap gap-2">
              <ActionButtons {...actions} busy={busy} touch />
            </div>
          )}
        </div>
      </Callout>
      <TicketBannerStrip
        tone={late ? 'danger' : 'info'}
        summary={
          <span className="inline-flex max-w-full items-center gap-2">
            <span className={late ? 'font-medium text-destructive' : 'font-medium text-primary'}>{text.title}</span>
            <span className="truncate text-muted-strong">
              {text.since}, {text.back.toLowerCase()}
            </span>
            {flags}
          </span>
        }
        actions={hasActions ? <ActionButtons {...actions} busy={busy} touch={false} /> : null}
        details={details}
      />
    </>
  );
}

interface HoldToConfirmNoteProps {
  hold: HoldToDecide;
  now: number;
  busy: boolean;
  onConfirm: (() => void) | null;
  onReject: (() => void) | null;
}

/** Spec 0049, AC-17: an ended hold nobody decided, for approvers, with Confirm and Reject. */
export function HoldToConfirmNote({ hold, now, busy, onConfirm, onReject }: HoldToConfirmNoteProps) {
  const ended = hold.endedAt ? `, ended ${formatNearDateTime(hold.endedAt, new Date(now))}` : '';
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-border bg-card px-3 py-2 text-body">
      <p className="min-w-0 flex-1">
        <span className="font-medium">Hold to confirm:</span> {hold.reasonName}, placed by {hold.requestedByName}{' '}
        {formatNearDateTime(hold.startedAt, new Date(now))}
        {ended}
      </p>
      {(onConfirm || onReject) && (
        <div className="flex shrink-0 gap-2">
          <ActionButtons onResume={null} onChangeDate={null} onConfirm={onConfirm} onReject={onReject} busy={busy} touch />
        </div>
      )}
    </div>
  );
}
