import { cn } from '@/lib/utils';
import type { ReportBreakdown as Breakdown } from '@/lib/api/reportsApi';
import { breakdownCell, isNumericColumn } from '../lib/reports';

/**
 * Spec 0049, AC-24: a report's small table under the summary strip (the Holds report's "Time on
 * hold by reason"), under the same filters as the rows. It scrolls sideways on a narrow screen.
 */
export function ReportBreakdown({ breakdown }: { breakdown: Breakdown }) {
  if (breakdown.rows.length === 0) return null;
  return (
    <section aria-label={breakdown.title} className="border-b border-border px-4 py-3">
      <h3 className="mb-2 text-small font-semibold text-muted-strong">{breakdown.title}</h3>
      <div className="overflow-x-auto">
        <table className="w-full min-w-max border-separate border-spacing-0 text-body">
          <thead>
            <tr>
              {breakdown.columns.map((c) => (
                <th
                  key={c.id}
                  scope="col"
                  className={cn('border-b border-border py-1.5 pr-4 text-small font-semibold whitespace-nowrap text-muted-strong last:pr-0', isNumericColumn(c.type) ? 'text-right' : 'text-left')}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {breakdown.rows.map((row, i) => (
              <tr key={i}>
                {breakdown.columns.map((c) => (
                  <td
                    key={c.id}
                    className={cn('border-b border-divider py-1.5 pr-4 whitespace-nowrap last:pr-0', isNumericColumn(c.type) && 'text-right tabular-nums')}
                  >
                    {breakdownCell(row[c.id] ?? null, c.type)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
