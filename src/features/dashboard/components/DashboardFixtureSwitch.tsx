import { useSearchParams } from 'react-router-dom';
import { FIXTURE_NAMES, type FixtureName } from '../fixtures/dashboardFixtures';

/** Development only: real data or one of the made up boards. Plain chrome, like the Demo data pill. */
export function DashboardFixtureSwitch({ current }: { current: FixtureName | null }) {
  const [, setParams] = useSearchParams();
  return (
    <label className="fixed bottom-20 left-1/2 md:bottom-2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-full border border-border bg-muted px-3 py-1 text-caption shadow-pop">
      Board
      <select value={current ?? 'real'} onChange={(e) => setParams({ dash: e.target.value }, { replace: true })} className="bg-transparent">
        <option>real</option>
        {FIXTURE_NAMES.map((name) => (
          <option key={name}>{name}</option>
        ))}
      </select>
    </label>
  );
}
