import { PlateText } from '@/components/shared/PlateText';
import { PriorityBadge } from '@/components/shared/PriorityBadge';
import { StatusBadge } from '@/components/shared/StatusBadge';
import type { CellValue, ColumnType, ReportPreview } from '@/lib/api/reportsApi';
import { formatCell } from '../lib/reports';

export function Cell({ value, type }: { value: CellValue; type: ColumnType }) {
  if (value === null || value === '') return null;
  if (type === 'plate') return <PlateText plate={String(value)} />;
  if (type === 'status') return <StatusBadge status={String(value)} />;
  if (type === 'priority') return <PriorityBadge priority={String(value)} />;
  return <>{formatCell(value, type)}</>;
}

/** The first rows of a report, as it will look (AC-46). */
export function ReportSample({ data }: { data: ReportPreview }) {
  const columns = data.columns.slice(0, 4);
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-small whitespace-nowrap">
        <thead className="bg-muted">
          <tr>
            {columns.map((c) => (
              <th key={c.id} scope="col" className="px-2.5 py-1.5 text-left font-semibold text-muted-foreground">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.slice(0, 3).map((row, index) => (
            <tr key={index} className="border-t border-border">
              {columns.map((c) => (
                <td key={c.id} className="max-w-40 truncate px-2.5 py-1.5 text-foreground">
                  <Cell value={row[c.id] ?? null} type={c.type} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
