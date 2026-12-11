import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '../../../components/layout/PageHeader';
import type { ReferralStatus } from '../../../lib/api/referralsApi';
import { useGaragePicker } from '../../garages/useGaragePicker';
import { NoGarageNotice } from '../../garages/NoGarageNotice';
import { RepairViewChips } from '../components/RepairViewChips';
import { ReferralsView } from '../components/referrals/ReferralsView';
import { useReferrals } from '../hooks/useReferrals';
import { referralsSearch, readReferralsSearch } from '../lib/referrals';

/**
 * Spec 0029, AC-7: Referrals from VMMS, its own sub page under Repair tickets
 * (`/repairs/referrals`, ticket list QA Dec 2026). The route asks for `integration.respond`.
 */
export function ReferralsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { status, referralId } = readReferralsSearch(searchParams);
  const picker = useGaragePicker();
  const list = useReferrals(status, true);
  const show = (next: { status: ReferralStatus; referralId: string | null }) => setSearchParams(referralsSearch(next), { replace: true });

  return (
    <div>
      <PageHeader
        title="Referrals from VMMS"
        context={
          picker.single
            ? `Trucks VMMS inspections sent for repair to ${picker.label}. Open a ticket from each one.`
            : 'Trucks VMMS inspections sent for repair. Open a ticket from each one.'
        }
      />
      <NoGarageNotice />
      <RepairViewChips />
      <ReferralsView
        status={status}
        onStatusChange={(next) => show({ status: next, referralId: null })}
        openId={referralId}
        onOpenChange={(id) => show({ status, referralId: id })}
        showGarage={!picker.single}
        now={list.fetchedAt}
        list={list}
      />
    </div>
  );
}
