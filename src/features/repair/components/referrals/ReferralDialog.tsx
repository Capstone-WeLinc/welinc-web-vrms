import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ListPlus, Plus, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '../../../../components/shared/ErrorState';
import { ResponsiveDialog } from '../../../../components/shared/ResponsiveDialog';
import { PlateText } from '../../../../components/shared/PlateText';
import { formatDateTime } from '../../../../lib/utils/format';
import { useCan } from '../../../../lib/permissions/usePermissions';
import { getApiErrorMessage } from '../../../../lib/api/errors';
import { addReferralToTicket, referralLabel, retryReferralPhotos } from '../../../../lib/api/referralsApi';
import { useToast } from '../../../../context/toast';
import { AddReferralDialog } from './AddReferralDialog';
import { DeclineReferralDialog } from './DeclineReferralDialog';
import { Fact, ReferralInspection } from './ReferralInspection';
import { useReferral } from '../../hooks/useReferral';
import { referralBlocker } from '../../lib/referralPrefill';
import { REFERRAL_STATUS_LABEL } from '../../lib/referrals';

/**
 * Spec 0029, AC-7 to AC-11: one VMMS referral in a popup (Samuel, Dec 2026: a dialog instead of
 * the side panel; a bottom sheet on phones, like every `ResponsiveDialog`): the work order, the
 * truck, the odometer, every finding and the Chief Mechanic's remarks, with "Open a ticket" or
 * "Add to REP-…" (by whether the truck has an open ticket) and "Decline", for `integration.respond`.
 */
export function ReferralDialog({
  referralId,
  onClose,
  onDecided,
}: {
  referralId: string | null;
  onClose: () => void;
  /** After Add or Decline: the list refreshes and the popup closes. */
  onDecided: () => void;
}) {
  const referral = useReferral(referralId);
  const canCreate = useCan('ticket.create');
  const canRespond = useCan('integration.respond');
  const ready = referral.state === 'ready' ? referral.referral : null;
  const answers = !!ready && ready.status === 'WAITING' && canRespond;

  return (
    <ResponsiveDialog
      open={!!referralId}
      onOpenChange={(open) => !open && onClose()}
      title="VMMMS referral"
      description={ready ? referralLabel(ready) : 'A truck a VMMMS inspection sent for repair.'}
      footer={
        answers ? (
          <ReferralActions
            // A fresh dialog state per referral
            key={ready.id}
            referral={ready}
            canCreate={canCreate}
            onDecided={onDecided}
          />
        ) : undefined
      }
    >
      {referral.state === 'loading' && (
        <div className="flex flex-col gap-3" aria-busy="true">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-16 w-full" />
        </div>
      )}
      {referral.state === 'error' && (
        <ErrorState kind="tile" subject="trucks" title="We couldn’t load this referral" message={referral.message} onRetry={referral.retry} />
      )}
      {referral.state === 'ready' && <ReferralBody referral={referral.referral} refresh={referral.refresh} canRespond={canRespond} />}
    </ResponsiveDialog>
  );
}

type Ready = Extract<ReturnType<typeof useReferral>, { state: 'ready' }>['referral'];

function ReferralBody({ referral, refresh, canRespond }: { referral: Ready; refresh: () => Promise<void>; canRespond: boolean }) {
  const { vehicle } = referral;
  const { showToast } = useToast();
  // Spec 0052, AC-12
  const retry = async () => {
    try {
      await retryReferralPhotos(referral.id);
      await refresh();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t ask for the photos again. Try again.'), 'error');
    }
  };
  return (
    <div className="flex flex-col gap-5">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        <Fact label="Truck">
          <span className="flex flex-wrap items-center gap-2">
            <PlateText plate={vehicle.plateNumber} />
            <span className="text-muted-strong">{vehicle.model}</span>
          </span>
        </Fact>
        <Fact label="Garage">{vehicle.garage?.name ?? <span className="text-muted-foreground">—</span>}</Fact>
        <Fact label="Odometer">
          <span className="tabular-nums">{referral.odometerReading.toLocaleString()} km</span>
        </Fact>
        <Fact label="Received">
          <span className="tabular-nums">{formatDateTime(referral.receivedAt)}</span>
        </Fact>
        <Fact label="Status">{REFERRAL_STATUS_LABEL[referral.status]}</Fact>
        {referral.repairTicket && (
          <Fact label="Ticket">
            <Link to={`/repairs/${referral.repairTicket.id}`} className="font-medium text-primary underline-offset-2 hover:underline">
              {referral.repairTicket.repairNumber}
            </Link>
          </Fact>
        )}
      </dl>

      <ReferralInspection referral={referral} onRetryPhotos={canRespond ? retry : undefined} onLinkError={refresh} />

      {referral.rejectionReason && (
        <Fact label="Why it was declined">{referral.rejectionReason}</Fact>
      )}
    </div>
  );
}

/** The popup's footer: only for a waiting referral and someone with `integration.respond`. */
export function ReferralActions({ referral, canCreate, onDecided }: { referral: Ready; canCreate: boolean; onDecided: () => void }) {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<'add' | 'decline' | null>(null);
  const open = referral.vehicle.openTicket;
  const blocker = referralBlocker(referral);

  const add = async (issues: Parameters<typeof addReferralToTicket>[1]['issues']) => {
    if (!open) return;
    await addReferralToTicket(referral.id, { issues, updatedAt: open.updatedAt });
    setDialog(null);
    showToast(`Added to ${open.repairNumber}`, 'success', {
      body: 'VMMMS sees the link to this ticket.',
      action: { label: 'Open ticket', onClick: () => navigate(`/repairs/${open.id}`) },
    });
    onDecided();
  };

  // The footer stacks the last child on top on phones and puts it rightmost from 768px up
  return (
    <>
      <Button variant="destructive" className="max-md:h-11 md:mr-auto" onClick={() => setDialog('decline')}>
        <Undo2 aria-hidden="true" />
        Decline
      </Button>
      {open ? (
        <>
          <Button asChild variant="ghost" className="max-md:h-11">
            <Link to={`/repairs/${open.id}`}>
              Open {open.repairNumber}
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
          <Button className="max-md:h-11" onClick={() => setDialog('add')}>
            <ListPlus aria-hidden="true" />
            Add to {open.repairNumber}
          </Button>
        </>
      ) : blocker ? (
        <p className="self-center text-small text-muted-foreground">{blocker}</p>
      ) : canCreate ? (
        <Button asChild className="max-md:h-11">
          <Link to={`/repairs/new?referral=${encodeURIComponent(referral.id)}`}>
            <Plus aria-hidden="true" />
            Open a ticket
          </Link>
        </Button>
      ) : (
        <p className="self-center text-small text-muted-foreground">Only an admin can open the ticket for this referral.</p>
      )}

      {open && dialog === 'add' && (
        <AddReferralDialog
          open
          onOpenChange={(next) => !next && setDialog(null)}
          referral={referral}
          ticket={open}
          onSave={add}
        />
      )}
      <DeclineReferralDialog
        referral={referral}
        open={dialog === 'decline'}
        onOpenChange={(next) => !next && setDialog(null)}
        onDeclined={onDecided}
      />
    </>
  );
}
