import { useEffect, useState } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '../../../components/shared/ErrorState';
import { ResponsiveDialog } from '../../../components/shared/ResponsiveDialog';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { getTicketReferrals, referralLabel, type ReferralInspectionData } from '../../../lib/api/referralsApi';
import { formatDateTime } from '../../../lib/utils/format';
import { ReferralInspection } from './referrals/ReferralInspection';

type Loaded = { items: ReferralInspectionData[] } | { message: string };

/**
 * Spec 0052, AC-26: the VMMS inspections behind a ticket, read only, for anyone who can see the
 * ticket. One section per referral. Mount it to open it: it loads when it mounts.
 */
export function VmmsInspectionDialog({ ticketId, onClose }: { ticketId: string; onClose: () => void }) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    let cancelled = false;
    getTicketReferrals(ticketId)
      .then((items) => {
        if (!cancelled) setLoaded({ items });
      })
      .catch((err) => {
        if (!cancelled) setLoaded({ message: getApiErrorMessage(err, 'The inspection didn’t load.') });
      });
    return () => {
      cancelled = true;
    };
  }, [ticketId, attempt]);

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="VMMMS inspection"
      description="What VMMMS found before it sent this truck for repair."
    >
      {!loaded && (
        <div className="flex flex-col gap-3" aria-busy="true">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-16 w-full" />
        </div>
      )}
      {loaded && 'message' in loaded && (
        <ErrorState
          kind="tile"
          subject="trucks"
          title="We couldn’t load the inspection"
          message={loaded.message}
          onRetry={() => {
            setLoaded(null);
            setAttempt((n) => n + 1);
          }}
        />
      )}
      {loaded && 'items' in loaded && (
        <InspectionSections items={loaded.items} onLinkError={async () => setLoaded({ items: await getTicketReferrals(ticketId) })} />
      )}
    </ResponsiveDialog>
  );
}

export function InspectionSections({ items, onLinkError }: { items: ReferralInspectionData[]; onLinkError: () => Promise<unknown> }) {
  if (items.length === 0) return <p className="text-body text-muted-foreground">VMMMS sent no inspection for this ticket.</p>;
  return (
    <div className="flex flex-col gap-8">
      {items.map((referral) => (
        <section key={referral.id} aria-labelledby={`inspection-${referral.id}`} className="flex flex-col gap-4">
          <header className="flex flex-col gap-0.5">
            <h2 id={`inspection-${referral.id}`} translate={referral.workOrderNumber ? 'no' : undefined} className="text-body font-semibold text-foreground">
              {referralLabel(referral)}
            </h2>
            <p className="text-small text-muted-foreground tabular-nums">
              Received {formatDateTime(referral.receivedAt)}, at {referral.odometerReading.toLocaleString()} km
            </p>
          </header>
          <ReferralInspection referral={referral} onLinkError={onLinkError} />
        </section>
      ))}
    </div>
  );
}
