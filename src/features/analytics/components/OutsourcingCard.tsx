import type { OutsourcingMonth } from '../../../lib/api/analyticsApi';
import type { SectionState } from '../hooks/useAnalyticsData';
import { formatPeso } from '../../../lib/utils/format';
import { ChartCard, SectionGate } from './ChartPrimitives';

/**
 * Spec 0038, 0001 AC-14: tickets closed in house against tickets closed with a closed shop job,
 * this month and last month. Spend shows only when the server sends it (ticket.costs.view).
 */
export function OutsourcingCard({ months, state, onRetry }: { months: OutsourcingMonth[]; state: SectionState; onRetry: () => void }) {
  const showsSpend = months.some((m) => m.inHouse.spend !== null);
  return (
    <ChartCard title="In house vs outsourced">
      <SectionGate state={state} onRetry={onRetry} height={120}>
        <div className="overflow-x-auto">
          <table className="w-full text-body tabular-nums">
            <caption className="sr-only">Closed tickets and spend, in house against outside shops</caption>
            <thead>
              <tr className="text-left text-caption text-muted-foreground">
                <th scope="col" className="py-2 pr-4 font-medium">Month</th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">Closed in house</th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">Closed by a shop</th>
                {showsSpend && <th scope="col" className="py-2 pr-4 text-right font-medium">In house spend</th>}
                {showsSpend && <th scope="col" className="py-2 text-right font-medium">Outsourced spend</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {months.map((m) => (
                <tr key={m.month}>
                  <th scope="row" className="py-2 pr-4 text-left font-medium text-foreground">{m.label}</th>
                  <td className="py-2 pr-4 text-right">{m.inHouse.tickets}</td>
                  <td className="py-2 pr-4 text-right">{m.outsourced.tickets}</td>
                  {showsSpend && <td className="py-2 pr-4 text-right font-mono">{formatPeso(m.inHouse.spend ?? 0)}</td>}
                  {showsSpend && <td className="py-2 text-right font-mono">{formatPeso(m.outsourced.spend ?? 0)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionGate>
    </ChartCard>
  );
}
