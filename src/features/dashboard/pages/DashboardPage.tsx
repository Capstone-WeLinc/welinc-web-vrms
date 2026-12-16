import { NewRepairAction } from '../../../components/layout/NewRepairAction';
import { PageHeader } from '../../../components/layout/PageHeader';
import { ErrorState } from '../../../components/shared/ErrorState';
import { useCan } from '../../../lib/permissions/usePermissions';
import { NoGarageNotice } from '../../garages/NoGarageNotice';
import { useGaragePicker } from '../../garages/useGaragePicker';
import { BoardSkeleton } from '../components/boards/BoardSkeleton';
import { CardError } from '../components/boards/BoardCard';
import { ManagerBoard } from '../components/boards/ManagerBoard';
import { MechanicBoard } from '../components/boards/MechanicBoard';
import { NothingForRole } from '../components/boards/NothingForRole';
import { DashboardFixtureSwitch } from '../components/DashboardFixtureSwitch';
import { useClockToggle } from '../hooks/useClockToggle';
import { useDashboard } from '../hooks/useDashboard';
import { isSectionError } from '../lib/boardFormat';

/**
 * Spec 0047: the boards follow what the response holds, never a role. `myWork` is the Mechanic board;
 * otherwise `garage` picks one garage or all of them.
 */
export function DashboardPage() {
  const { data, error, retry, refresh, fixture } = useDashboard();
  const clock = useClockToggle(refresh);
  const { noGarage } = useGaragePicker();
  const works = useCan('ticket.work');
  const seesAll = useCan('ticket.view_all');
  const canCreate = useCan('ticket.create');
  const loadedAt = data ? Date.parse(data.generatedAt) : 0;
  const myWork = data?.sections.myWork;

  const board = () => {
    if (error) {
      return <ErrorState kind="page" title="We couldn’t load the dashboard" message={error} onRetry={retry} />;
    }
    if (!data) return <BoardSkeleton mechanic={fixture === 'mechanic' || (works && !seesAll)} />;
    if (myWork) {
      if (isSectionError(myWork)) return <CardError label="My work" onRetry={retry} />;
      const { onNow } = myWork;
      return (
        <MechanicBoard
          work={myWork}
          loadedAt={loadedAt}
          busy={clock.busy}
          onToggleClock={() => {
            // A made up truck has no ticket behind it
            if (onNow && !fixture) void clock.toggle(onNow);
          }}
        />
      );
    }
    if (Object.keys(data.sections).length === 0) return <NothingForRole />;
    return <ManagerBoard data={data} now={loadedAt} onRetry={retry} />;
  };

  return (
    // One laptop screen with no page scroll (AC-25): the cards share the height left under the top bar
    <div className="flex flex-col md:h-board md:min-h-128 [&>header]:mb-3">
      {/* Spec 0027, AC-8: New repair stays the dashboard header's action */}
      <PageHeader title="Dashboard" help="dashboard" action={canCreate ? <NewRepairAction /> : undefined} />
      <NoGarageNotice />
      {!noGarage && board()}
      {import.meta.env.DEV && <DashboardFixtureSwitch current={fixture} />}
    </div>
  );
}
