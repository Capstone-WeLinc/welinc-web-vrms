import { ArrowDown, ArrowUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import type { CellValue, ColumnType, ReportPreview } from '@/lib/api/reportsApi';
import { PlateText } from '@/components/shared/PlateText';
import { PriorityBadge } from '@/components/shared/PriorityBadge';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { formatCell } from '../lib/reports';

type Column = ReportPreview['columns'][number];

const NUMERIC: ColumnType[] = ['peso', 'int', 'decimal', 'percent'];

/** Soft square pill for a due result: On time green, Late amber (never red), the rest plain words. */
function DueResult({ value }: { value: string }) {
  if (value === 'On time') return <Badge className="bg-status-completed-bg text-status-completed-fg">On time</Badge>;
  if (value === 'Late') return <Badge className="bg-warning-bg text-warning">Late</Badge>;
  return <>{value}</>;
}

export function Cell({ column, value, ticket }: { column: Column; value: CellValue; ticket?: CellValue }) {
  if (value === null || value === '') return null;
  if (column.type === 'plate') return <PlateText plate={String(value)} />;
  if (column.type === 'status') return <StatusBadge status={String(value)} />;
  if (column.type === 'priority') return <PriorityBadge priority={String(value)} />;
  if (column.id === 'dueResult' || column.id === 'dueState') return <DueResult value={String(value)} />;
  if (column.id === 'ticketId') {
    if (!ticket) return <span className="font-mono">{String(value)}</span>;
    return (
      <Link to={`/repairs/${ticket}`} className="rounded font-mono text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
        {String(value)}
      </Link>
    );
  }
  const text = formatCell(value, column.type);
  // Whole pesos, no ".00"
  return <>{column.type === 'peso' ? text.replace(/\.00$/, '') : text}</>;
}

interface TableProps {
  columns: Column[];
  rows: ReportPreview['rows'];
  totalsRow?: ReportPreview['totalsRow'];
  sort: { key: string; dir: 'asc' | 'desc' };
  sortable: Set<string>;
  onSort: (column: string) => void;
  loading: boolean;
  /** Phone: rows as divider cards (AC-41) */
  cards: boolean;
}

export function ReportTable({ columns, rows, totalsRow, sort, sortable, onSort, loading, cards }: TableProps) {
  if (cards) return <Cards columns={columns} rows={rows} loading={loading} />;
  return (
    <table className="w-full min-w-max border-separate border-spacing-0 text-body">
      <thead>
        <tr>
          {columns.map((c) => {
            const active = sort.key === c.id;
            const numeric = NUMERIC.includes(c.type);
            return (
              <th
                key={c.id}
                scope="col"
                aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                className={cn('sticky top-0 z-10 border-b border-border bg-card px-4 py-2.5 text-small font-semibold whitespace-nowrap text-muted-strong', numeric ? 'text-right' : 'text-left', active && 'text-foreground')}
              >
                {sortable.has(c.id) ? (
                  <button type="button" onClick={() => onSort(c.id)} className={cn('inline-flex items-center gap-1 rounded outline-none focus-visible:ring-2 focus-visible:ring-ring', numeric && 'flex-row-reverse')}>
                    {c.label}
                    {active && (sort.dir === 'asc' ? <ArrowUp aria-hidden="true" className="size-3.5" /> : <ArrowDown aria-hidden="true" className="size-3.5" />)}
                  </button>
                ) : (
                  c.label
                )}
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody className={cn(loading && rows.length > 0 && 'opacity-60 transition-opacity')}>
        {loading && rows.length === 0
          ? Array.from({ length: 8 }, (_, i) => (
              <tr key={i}>
                {columns.map((c) => (
                  <td key={c.id} className="border-b border-border px-4 py-3">
                    <Skeleton className="h-4 w-full max-w-28" />
                  </td>
                ))}
              </tr>
            ))
          : rows.map((row, i) => (
              <tr key={i} className="hover:bg-muted/50">
                {columns.map((c) => (
                  <td key={c.id} className={cn('border-b border-border px-4 py-2.5 whitespace-nowrap', NUMERIC.includes(c.type) && 'text-right tabular-nums')}>
                    <Cell column={c} value={row[c.id] ?? null} ticket={row.ticketUuid} />
                  </td>
                ))}
              </tr>
            ))}
      </tbody>
      {totalsRow && (
        <tfoot>
          <tr className="font-bold">
            {columns.map((c, i) => (
              <td key={c.id} className={cn('sticky bottom-0 border-t-2 border-border bg-card px-4 py-2.5 whitespace-nowrap', NUMERIC.includes(c.type) && 'text-right tabular-nums')}>
                {i === 0 && totalsRow[c.id] == null ? 'Total' : <Cell column={c} value={totalsRow[c.id] ?? null} />}
              </td>
            ))}
          </tr>
        </tfoot>
      )}
    </table>
  );
}

/** AC-41: line 1 the plate (or the first column) and the status, line 2 the next two columns, line 3 the rest. */
function Cards({ columns, rows, loading }: { columns: Column[]; rows: ReportPreview['rows']; loading: boolean }) {
  if (loading && rows.length === 0) {
    return (
      <div className="divide-y divide-border">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2 px-4 py-3">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-56" />
          </div>
        ))}
      </div>
    );
  }
  const plate = columns.find((c) => c.type === 'plate');
  const badge = columns.find((c) => c.type === 'status' || c.type === 'priority');
  const first = plate ?? columns[0];
  const rest = columns.filter((c) => c !== first && c !== badge);
  return (
    <ul className="divide-y divide-border">
      {rows.map((row, i) => (
        <li key={i} className="flex flex-col gap-1 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold">
              <Cell column={first} value={row[first.id] ?? null} ticket={row.ticketUuid} />
            </span>
            {badge && <Cell column={badge} value={row[badge.id] ?? null} />}
          </div>
          <p className="flex flex-wrap gap-x-3 text-body">
            {rest.slice(0, 2).map((c) => (
              <span key={c.id}>
                <Cell column={c} value={row[c.id] ?? null} ticket={row.ticketUuid} />
              </span>
            ))}
          </p>
          <p className="flex flex-wrap gap-x-3 text-small text-muted-strong">
            {rest.slice(2).map((c) => (
              <span key={c.id}>
                {c.label}: <Cell column={c} value={row[c.id] ?? null} ticket={row.ticketUuid} />
              </span>
            ))}
          </p>
        </li>
      ))}
    </ul>
  );
}
