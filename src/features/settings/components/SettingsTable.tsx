import { DataTable } from '../../../components/shared/data-table/DataTable';
import type { DataTableProps } from '../../../components/shared/data-table/types';
import { cn } from '@/lib/utils';

/**
 * The shared table in the repair list's calmer look: 52px rows with one line each, and divider rows
 * on phones. `flush` drops the table's own card, for a table that fills a SettingsCard.
 */
export function SettingsTable<T>({ flush = false, ...table }: DataTableProps<T> & { flush?: boolean }) {
  return (
    <div className={cn(flush && 'border-t border-divider *:rounded-none *:border-0 *:shadow-none [&_td:first-child]:pl-5 [&_th:first-child]:pl-5')}>
      <DataTable variant="rows" compact {...table} />
    </div>
  );
}
