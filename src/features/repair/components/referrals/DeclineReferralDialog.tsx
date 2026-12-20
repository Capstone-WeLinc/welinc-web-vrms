import { useToast } from '../../../../context/toast';
import { referralLabel, rejectReferral } from '../../../../lib/api/referralsApi';
import { TicketNoteDialog } from '../TicketNoteDialog';

/** Spec 0029, AC-10: the referral goes back to VMMS with a reason, from its row or its sheet. */
export function DeclineReferralDialog({
  referral,
  open,
  onOpenChange,
  onDeclined,
}: {
  referral: { id: string; workOrderNumber: string | null };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeclined: () => void;
}) {
  const { showToast } = useToast();
  const decline = async (reason: string) => {
    await rejectReferral(referral.id, reason.trim());
    onOpenChange(false);
    showToast('Referral sent back to VMMMS', 'success', { body: referralLabel(referral) });
    onDeclined();
  };
  return (
    <TicketNoteDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Decline ${referralLabel(referral)}?`}
      description="VMMMS gets the referral back with your reason, and no ticket is opened."
      fieldLabel="Why"
      requiredMessage="Say why you’re sending it back."
      minLength={5}
      confirmLabel="Decline referral"
      destructive
      onSubmit={decline}
    />
  );
}
