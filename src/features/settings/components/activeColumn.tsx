import type { Column } from '../../../components/shared/data-table/types';
import { StatusBadge } from '../../../components/shared/StatusBadge';

/** Active is the usual case, so it reads as plain text; only Inactive gets a pill. */
export function activeColumn<T extends { isActive: boolean }>(): Column<T> {
  return {
    id: 'status',
    header: 'Status',
    mobile: 'badge',
    className: 'w-28',
    cell: (row) => (row.isActive ? <span className="text-muted-foreground">Active</span> : <StatusBadge status="INACTIVE" />),
    mobileCell: (row) => (row.isActive ? null : <StatusBadge status="INACTIVE" />),
  };
}
