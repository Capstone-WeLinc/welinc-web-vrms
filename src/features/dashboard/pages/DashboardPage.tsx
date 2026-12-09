import { toast } from 'sonner';
import { PageHeader } from '../../../components/layout/PageHeader';
import { NoGarageNotice } from '../../garages/NoGarageNotice';
import { useGaragePicker } from '../../garages/useGaragePicker';
import { BoardSkeleton } from '../components/boards/BoardSkeleton';
import { CardError } from '../components/boards/BoardCard';
import { ManagerBoard } from '../components/boards/ManagerBoard';
import { MechanicBoard } from '../components/boards/MechanicBoard';
import { NothingForRole } from '../components/boards/NothingForRole';
import { DashboardFixtureSwitch } from '../components/DashboardFixtureSwitch';
import { useDashboard } from '../hooks/useDashboard';
import { isSectionError } from '../lib/boardFormat';

/**
 * Spec 0047: the boards follow what the response holds, never a role. `myWork` is the Mechanic board;
 * otherwise `garage` picks one garage or all of them.
 */
export function DashboardPage() {
  const { data, retry, fixture } = useDashboard();
  const { noGarage } = useGaragePicker();
  const loadedAt = data ? Date.parse(data.generatedAt) : 0;
  const myWork = data?.sections.myWork;

  const board = () => {
    if (!data) return <BoardSkeleton mechanic={fixture === 'mechanic'} />;
    if (myWork) {
      return isSectionError(myWork) ? (
        <CardError label="My work" onRetry={retry} />
      ) : (
        // Step 4 sends this to the time log routes (spec 0039)
        <MechanicBoard work={myWork} loadedAt={loadedAt} onToggleClock={() => toast('The clock connects with the real data.')} />
      );
    }
    if (Object.keys(data.sections).length === 0) return <NothingForRole />;
    return <ManagerBoard data={data} now={loadedAt} onRetry={retry} />;
  };

  return (
    // One laptop screen with no page scroll (AC-25): the cards share the height left under the top bar
    <div className="flex flex-col md:h-board md:min-h-128 [&>header]:mb-3">
      <PageHeader title="Dashboard" />
      <NoGarageNotice />
      {!noGarage && board()}
      {import.meta.env.DEV && <DashboardFixtureSwitch current={fixture} />}
    </div>
  );
}
