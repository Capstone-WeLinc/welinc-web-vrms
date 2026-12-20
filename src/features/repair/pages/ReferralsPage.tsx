import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '../../../components/layout/PageHeader';
import { useGaragePicker } from '../../garages/useGaragePicker';
import { NoGarageNotice } from '../../garages/NoGarageNotice';
import { ReferralsView } from '../components/referrals/ReferralsView';
import { useReferrals } from '../hooks/useReferrals';
import { referralsSearch, readReferralsSearch, type ReferralTab } from '../lib/referrals';

/**
 * Spec 0029, AC-7: Referrals, its own sidebar page under Repair tickets (`/repairs/referrals`,
 * list board r1 sidebar A). The route asks for `integration.respond`.
 */
export function ReferralsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { tab, referralId } = readReferralsSearch(searchParams);
  const picker = useGaragePicker();
  const list = useReferrals(tab);
  const show = (next: { tab: ReferralTab; referralId: string | null }) => setSearchParams(referralsSearch(next), { replace: true });

  return (
    <div>
      <PageHeader
        title="Referrals"
        help="referrals"
        context={
          picker.single
            ? `Trucks VMMMS inspections sent for repair to ${picker.label}. Accept to open a repair ticket with the findings.`
            : 'Trucks VMMMS inspections sent for repair. Accept to open a repair ticket with the findings.'
        }
      />
      <NoGarageNotice />
      <ReferralsView
        tab={tab}
        onTabChange={(next) => show({ tab: next, referralId: null })}
        openId={referralId}
        onOpenChange={(id) => show({ tab, referralId: id })}
        showGarage={!picker.single}
        now={list.fetchedAt}
        list={list}
      />
    </div>
  );
}
