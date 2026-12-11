import type { TileSubject } from '@/components/brand/scenes/tileSubjects';
import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

// Shaped like TanStack ColumnDef so a later swap is cheap.
export type Column<T> = {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Where the column goes on phone cards. Default 'field'. */
  mobile?: 'title' | 'subtitle' | 'badge' | 'field' | 'hidden';
  /** 'end' for money and counts (tabular-nums). */
  align?: 'start' | 'end';
  /** Opt in: the header sorts through DataTableProps.sort; 'disabled' shows it but can't be pressed. */
  sortable?: boolean | 'disabled';
  /** Desktop cell and header classes, such as a width. */
  className?: string;
};

export type RowAction = {
  label: string;
  onSelect?: () => void;
  destructive?: boolean;
  /** Shown but not selectable; say why in `hint`. */
  disabled?: boolean;
  /** A short line under the label, such as why the action is off. */
  hint?: string;
  /** Makes the item a link to this app path instead of calling onSelect. */
  href?: string;
  /** Makes the item a link to another app (the portal), opened in a new tab. */
  externalHref?: string;
};

export type PaginationState = {
  /** 1 based. */
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  /** The text on the left; "Page 1 of 3" by default. */
  pageInfo?: (page: number, last: number) => string;
  /** Leaves out the Go to page field. */
  hideGoTo?: boolean;
  /** Shown after the page text, such as a keyboard hint. */
  note?: ReactNode;
};

export type SortDirection = 'asc' | 'desc';

export type TableSort = {
  /** The id of the sorted column. */
  key: string;
  dir: SortDirection;
  onSort: (key: string) => void;
};

export type DataTableProps<T> = {
  columns: Column<T>[];
  rows: T[];
  getRowId: (row: T) => string;
  state: 'loading' | 'error' | 'ready';
  onRetry?: () => void;
  /** Shown in the ErrorState, usually from getApiErrorMessage. */
  errorMessage?: string;
  /**
   * VRMS spec 0028: `page` when the table is the page's main content (the scene panel, without the
   * table's card around it); `tile` (default) when it is one part of a page.
   */
  errorKind?: 'page' | 'tile';
  /** The tile's drawing when `errorKind` is `tile`; `list` by default. */
  errorSubject?: TileSubject;
  empty: { title: string; description?: string; icon?: LucideIcon; action?: ReactNode };
  onRowClick?: (row: T) => void;
  rowActions?: (row: T) => RowAction[];
  /** Accessible name of a row's actions trigger, such as "Actions for Juan". Default "Row actions". */
  /** Spec 0037, AC-11: ids of rows a background refetch changed or added; they get the landing flash. */
  flashIds?: ReadonlySet<string>;
  rowActionsLabel?: (row: T) => string;
  pagination?: PaginationState;
  /** Accessible name of the table, such as "Repair tickets". */
  label?: string;
  /**
   * Splits rows (already sorted) into runs that share a key: a full width heading row on desktop,
   * a heading between cards on phones. Only consecutive rows are merged.
   */
  groupBy?: (row: T) => { key: string; label: string };
  /** Opt in: headers of `sortable` columns become sort buttons with aria-sort. */
  sort?: TableSort;
  /**
   * Opt in (desktop): one row in the tab order at a time; ↑ ↓ move, Home and End jump, Enter
   * opens. Rows carry `data-row-id`, and the focused row shows the ring only, no tint.
   */
  rowNavigation?: boolean;
  /** Opt in (desktop): a quiet word shown before the row menu while the row is hovered, such as "Open". */
  rowHint?: string;
  /** Opt in: from 768px up the card fills its parent's height and the rows scroll inside it. */
  fill?: boolean;
};

export type RowGroup<T> = { key: string; label: string | null; rows: T[] };

/** Consecutive runs of rows with the same group key; one unlabelled group when there is no groupBy. */
export function groupRows<T>(rows: T[], groupBy?: DataTableProps<T>['groupBy']): RowGroup<T>[] {
  if (!groupBy) return [{ key: 'all', label: null, rows }];
  const groups: RowGroup<T>[] = [];
  for (const row of rows) {
    const { key, label } = groupBy(row);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.rows.push(row);
    else groups.push({ key, label, rows: [row] });
  }
  return groups;
}

export function lastPage(total: number, pageSize: number) {
  return Math.max(1, Math.ceil(total / pageSize));
}
