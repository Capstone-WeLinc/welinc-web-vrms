import { useRef, useState, type KeyboardEvent } from 'react';
import { ArrowDown, ArrowUp, ChevronRight, ChevronsUpDown, MoreVertical } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useFlashPhase } from '@/hooks/useFlashPhase';
import { cn } from '@/lib/utils';
import { EmptyState } from '../EmptyState';
import { ErrorState } from '../ErrorState';
import { Pagination } from './Pagination';
import { groupRows, hasRowMenu, phoneCell, phoneSlots, type Column, type DataTableProps, type RowAction, type TableSort } from './types';

/**
 * Opt in sort header: a button that flips the column, with aria-sort on its th. Samuel, Dec 2026:
 * a sortable column shows it, with a quiet up/down chevron; the active one an arrow its way.
 */
function SortHeader<T>({ column, sort }: { column: Column<T>; sort: TableSort }) {
  const active = sort.key === column.id;
  const Icon = sort.dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      disabled={column.sortable === 'disabled'}
      onClick={() => sort.onSort(column.id)}
      className={cn(
        '-mx-1 inline-flex items-center gap-1 rounded-sm px-1 py-0.5 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
        active && 'font-semibold text-foreground',
      )}
    >
      {column.header}
      {active ? (
        <Icon aria-hidden="true" data-sort-icon="active" className="size-3.5" />
      ) : (
        <ChevronsUpDown aria-hidden="true" data-sort-icon="idle" className="size-3.5 text-muted-foreground" />
      )}
    </button>
  );
}

const ariaSort = <T,>(column: Column<T>, sort?: TableSort) =>
  sort && column.sortable && sort.key === column.id ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined;

const SKELETON_ROWS = 5;

type RowActionsMenuProps = { actions: RowAction[]; touch: boolean; label: string; rowId: string };

function RowActionsMenu({ actions, touch, label, rowId }: RowActionsMenuProps) {
  if (!hasRowMenu(actions)) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size={touch ? 'icon-touch' : 'icon'}
          aria-label={label}
          // Lets a page hand focus back to this trigger once an action ends.
          data-row-actions={rowId}
          // The row or card may be clickable; opening the menu must not trigger it.
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <MoreVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuGroup>
          {actions.map((action) => {
            const text = action.hint ? (
              <span className="flex flex-col gap-0.5">
                {action.label}
                <span className="text-caption text-muted-foreground">{action.hint}</span>
              </span>
            ) : (
              action.label
            );
            if (action.externalHref) {
              return (
                <DropdownMenuItem key={action.label} asChild>
                  <a href={action.externalHref} target="_blank" rel="noopener noreferrer">
                    {text}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </DropdownMenuItem>
              );
            }
            return action.href ? (
              <DropdownMenuItem key={action.label} asChild>
                <Link to={action.href}>{text}</Link>
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem
                key={action.label}
                variant={action.destructive ? 'destructive' : 'default'}
                disabled={action.disabled}
                onSelect={action.onSelect}
              >
                {text}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const DEFAULT_ACTIONS_LABEL = () => 'Row actions';

function DesktopTable<T>({
  columns: allColumns,
  rows,
  getRowId,
  state,
  onRowClick,
  rowActions,
  rowActionsLabel = DEFAULT_ACTIONS_LABEL,
  pagination,
  label,
  groupBy,
  flashIds,
  sort,
  rowNavigation,
  rowHint,
  compact,
  fill,
}: DataTableProps<T>) {
  const phase = useFlashPhase(flashIds?.size ? flashIds : null);
  const columns = allColumns.filter((column) => column.desktop !== 'hidden');
  const bodyRef = useRef<HTMLTableSectionElement>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  // Roving tab stop: the last focused row while it is still shown, else the first row
  const tabStopId = rowNavigation ? (rows.some((row) => getRowId(row) === focusedId) ? focusedId : rows[0] ? getRowId(rows[0]) : null) : null;
  const skeletonCount = Math.min(pagination?.pageSize ?? SKELETON_ROWS, 10);
  const columnCount = columns.length + (rowActions ? 1 : 0);
  const alignClass = (column: Column<T>) => (column.align === 'end' ? 'text-right tabular-nums' : 'text-left');

  const onRowKeyDown = (e: KeyboardEvent<HTMLTableRowElement>, row: T) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onRowClick?.(row);
      return;
    }
    if (!rowNavigation || !['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
    const all = Array.from(bodyRef.current?.querySelectorAll<HTMLElement>('tr[data-row-id]') ?? []);
    const at = all.indexOf(e.currentTarget);
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : at + (e.key === 'ArrowDown' ? 1 : -1);
    const target = all[Math.max(0, Math.min(all.length - 1, to))];
    e.preventDefault();
    target?.focus();
  };

  return (
    <Table aria-label={label} aria-busy={state === 'loading' || undefined}>
      <TableHeader className="bg-muted">
        <TableRow>
          {columns.map((column) => (
            <TableHead
              key={column.id}
              aria-sort={ariaSort(column, sort)}
              className={cn('h-10 px-4 text-label text-muted-strong', fill && 'sticky top-0 z-10 bg-muted', alignClass(column), column.className)}
            >
              {sort && column.sortable ? <SortHeader column={column} sort={sort} /> : column.header}
            </TableHead>
          ))}
          {rowActions && (
            <TableHead className={cn('sticky right-0 z-10 bg-muted px-4', fill && 'top-0 z-20', rowHint ? 'w-28' : 'w-14')}>
              <span className="sr-only">Actions</span>
            </TableHead>
          )}
        </TableRow>
      </TableHeader>
      <TableBody ref={bodyRef}>
        {state === 'loading'
          ? Array.from({ length: skeletonCount }, (_, index) => (
              <TableRow key={index}>
                {columns.map((column) => (
                  <TableCell key={column.id} className={cn('px-4', compact ? 'h-13 py-1' : 'h-14')}>
                    <Skeleton className={cn('h-4', column.align === 'end' ? 'ml-auto w-16' : 'w-3/4')} />
                  </TableCell>
                ))}
                {rowActions && <TableCell className="px-4" />}
              </TableRow>
            ))
          : groupRows(rows, groupBy).flatMap((group) => [
              ...(group.label
                ? [
                    <TableRow key={`group-${group.key}`} className="hover:bg-transparent">
                      <TableHead
                        colSpan={columnCount}
                        scope="colgroup"
                        className="h-10 bg-card px-4 pt-4 text-body font-semibold text-foreground"
                      >
                        {group.label}
                      </TableHead>
                    </TableRow>,
                  ]
                : []),
              ...group.rows.map((row) => (
              <TableRow
                key={getRowId(row)}
                tabIndex={onRowClick ? (rowNavigation ? (getRowId(row) === tabStopId ? 0 : -1) : 0) : undefined}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                onKeyDown={onRowClick ? (e) => onRowKeyDown(e, row) : undefined}
                onFocus={rowNavigation ? (e) => e.target === e.currentTarget && setFocusedId(getRowId(row)) : undefined}
                data-row-id={rowNavigation ? getRowId(row) : undefined}
                data-flash={flashIds?.has(getRowId(row)) ? (phase ?? undefined) : undefined}
                className={cn(
                  'group/row',
                  onRowClick &&
                    'cursor-pointer outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                  onRowClick && !rowNavigation && 'focus-visible:bg-muted/50',
                  flashIds?.has(getRowId(row)) && phase && 'live-flash',
                )}
              >
                {columns.map((column) => (
                  <TableCell key={column.id} className={cn('px-4 whitespace-normal text-foreground', compact ? 'h-13 py-1' : 'h-14', alignClass(column), column.className)}>
                    {column.cell(row)}
                  </TableCell>
                ))}
                {rowActions && (
                  <TableCell className={cn('sticky right-0 bg-card px-4 text-right', compact && 'py-1', rowHint && 'group-hover/row:bg-transparent')}>
                    <span className="inline-flex items-center justify-end gap-1">
                      {rowHint && onRowClick && (
                        <span aria-hidden="true" className="inline-flex items-center text-small text-muted-foreground opacity-0 group-hover/row:opacity-100">
                          {rowHint}
                          <ChevronRight className="size-3.5" />
                        </span>
                      )}
                      <RowActionsMenu actions={rowActions(row)} touch={false} label={rowActionsLabel(row)} rowId={getRowId(row)} />
                    </span>
                  </TableCell>
                )}
              </TableRow>
              )),
            ])}
      </TableBody>
    </Table>
  );
}

function MobileCards<T>({
  columns,
  rows,
  getRowId,
  state,
  onRowClick,
  rowActions,
  rowActionsLabel = DEFAULT_ACTIONS_LABEL,
  pagination,
  label,
  groupBy,
  flashIds,
}: DataTableProps<T>) {
  const phase = useFlashPhase(flashIds?.size ? flashIds : null);
  const { title: titleColumn, subtitles, badges, fields } = phoneSlots(columns);

  if (state === 'loading') {
    const skeletonCount = Math.min(pagination?.pageSize ?? SKELETON_ROWS, 5);
    return (
      <ul aria-label={label} aria-busy="true" className="flex flex-col gap-3 p-3">
        {Array.from({ length: skeletonCount }, (_, index) => (
          <li key={index} className="flex flex-col gap-3 rounded-xl border border-transparent bg-card p-4 shadow-card">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/3" />
          </li>
        ))}
      </ul>
    );
  }

  const renderCard = (row: T) => (
        <li
          key={getRowId(row)}
          data-flash={flashIds?.has(getRowId(row)) ? (phase ?? undefined) : undefined}
          className={cn(
            'relative flex flex-col gap-3 rounded-xl border border-transparent bg-card p-4 shadow-card',
            flashIds?.has(getRowId(row)) && phase && 'live-flash',
            onRowClick && 'has-[[data-row-link]:focus-visible]:ring-2 has-[[data-row-link]:focus-visible]:ring-ring active:bg-muted/50',
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              {titleColumn &&
                (onRowClick ? (
                  // Stretched button: the whole card is the click target, and the menu sits above it.
                  <button
                    type="button"
                    data-row-link
                    onClick={() => onRowClick(row)}
                    className="text-left text-group font-semibold wrap-anywhere text-foreground outline-none after:absolute after:inset-0 after:rounded-xl"
                  >
                    {phoneCell(titleColumn, row)}
                  </button>
                ) : (
                  <p className="text-group font-semibold wrap-anywhere text-foreground">{phoneCell(titleColumn, row)}</p>
                ))}
              {subtitles.map((column) => (
                <p key={column.id} className="text-body wrap-anywhere text-muted-foreground">
                  {phoneCell(column, row)}
                </p>
              ))}
            </div>
            {(badges.length > 0 || rowActions) && (
              <div className="relative flex shrink-0 items-center gap-1">
                {badges.map((column) => (
                  <span key={column.id}>{phoneCell(column, row)}</span>
                ))}
                {rowActions && (
                  <RowActionsMenu actions={rowActions(row)} touch label={rowActionsLabel(row)} rowId={getRowId(row)} />
                )}
              </div>
            )}
          </div>
          {fields.length > 0 && (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
              {fields.map((column) => (
                <div key={column.id} className={cn('flex min-w-0 flex-col gap-0.5', column.mobileWide && 'col-span-2')}>
                  <dt className="text-caption font-medium text-muted-foreground">{column.header}</dt>
                  <dd className={cn('text-body wrap-anywhere text-foreground', column.align === 'end' && 'tabular-nums')}>{phoneCell(column, row)}</dd>
                </div>
              ))}
            </dl>
          )}
        </li>
  );

  if (!groupBy) {
    return (
      <ul aria-label={label} className="flex flex-col gap-3 p-3">
        {rows.map(renderCard)}
      </ul>
    );
  }

  // One labelled list per group, so the heading needs no fixed heading level.
  return (
    <div className="flex flex-col gap-4 p-3">
      {groupRows(rows, groupBy).map((group) => (
        <div key={group.key} className="flex flex-col gap-2">
          <p aria-hidden="true" className="px-1 text-body font-semibold text-foreground">
            {group.label}
          </p>
          <ul aria-label={label ? `${label}, ${group.label}` : (group.label ?? undefined)} className="flex flex-col gap-3">
            {group.rows.map(renderCard)}
          </ul>
        </div>
      ))}
    </div>
  );
}

/**
 * design.md "List rows" on phones: one card, `divider` lines between rows. Line 1 the title and
 * badges (and the row menu), line 2 the subtitles, line 3 the fields on one muted caption line,
 * then the meta columns last.
 */
function MobileRows<T>({
  columns,
  rows,
  getRowId,
  state,
  onRowClick,
  rowActions,
  rowActionsLabel = DEFAULT_ACTIONS_LABEL,
  pagination,
  label,
  groupBy,
  flashIds,
}: DataTableProps<T>) {
  const phase = useFlashPhase(flashIds?.size ? flashIds : null);
  const { title, subtitles, badges, fields, meta } = phoneSlots(columns, 'rows');

  if (state === 'loading') {
    const skeletonCount = Math.min(pagination?.pageSize ?? SKELETON_ROWS, 5);
    return (
      <ul aria-label={label} aria-busy="true" className="divide-y divide-divider">
        {Array.from({ length: skeletonCount }, (_, index) => (
          <li key={index} className="flex flex-col gap-2 px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-5 w-20" />
            </div>
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </li>
        ))}
      </ul>
    );
  }

  const renderRow = (row: T) => {
    const visibleFields = fields.flatMap((column) => {
      const content = phoneCell(column, row);
      // An empty value leaves no gap on the line
      return content === null || content === undefined || content === false ? [] : [{ column, content }];
    });
    const visibleMeta = meta.flatMap((column) => {
      const content = phoneCell(column, row);
      return content === null || content === undefined || content === false ? [] : [{ column, content }];
    });

    return (
      <li
        key={getRowId(row)}
        data-flash={flashIds?.has(getRowId(row)) ? (phase ?? undefined) : undefined}
        className={cn(
          'relative flex flex-col gap-1.5 px-4 py-3',
          flashIds?.has(getRowId(row)) && phase && 'live-flash',
          onRowClick && 'has-[[data-row-link]:focus-visible]:ring-2 has-[[data-row-link]:focus-visible]:ring-ring has-[[data-row-link]:focus-visible]:ring-inset active:bg-muted/50',
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            {title &&
              (onRowClick ? (
                // Stretched button: the whole row is the click target, and the menu sits above it.
                <button
                  type="button"
                  data-row-link
                  onClick={() => onRowClick(row)}
                  className="w-full text-left font-semibold wrap-anywhere text-foreground outline-none after:absolute after:inset-0"
                >
                  {phoneCell(title, row)}
                </button>
              ) : (
                <div className="font-semibold wrap-anywhere text-foreground">{phoneCell(title, row)}</div>
              ))}
          </div>
          {(badges.length > 0 || rowActions) && (
            <div className="relative flex shrink-0 items-center gap-1">
              {badges.map((column) => (
                <span key={column.id}>{phoneCell(column, row)}</span>
              ))}
              {rowActions && <RowActionsMenu actions={rowActions(row)} touch label={rowActionsLabel(row)} rowId={getRowId(row)} />}
            </div>
          )}
        </div>
        {subtitles.map((column) => (
          <div key={column.id} className="text-body wrap-anywhere text-foreground">
            {phoneCell(column, row)}
          </div>
        ))}
        {visibleFields.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted-foreground">
            {visibleFields.map(({ column, content }) => (
              <span key={column.id} className="inline-flex min-w-0 items-center gap-1">
                <span className="sr-only">{column.header}: </span>
                {content}
              </span>
            ))}
          </div>
        )}
        {visibleMeta.map(({ column, content }) => (
          <div key={column.id} className="text-caption text-muted-foreground">
            {content}
          </div>
        ))}
      </li>
    );
  };

  if (!groupBy) {
    return (
      <ul aria-label={label} className="divide-y divide-divider">
        {rows.map(renderRow)}
      </ul>
    );
  }

  return (
    <div className="flex flex-col">
      {groupRows(rows, groupBy).map((group) => (
        <div key={group.key} className="flex flex-col">
          <p aria-hidden="true" className="border-b border-divider px-4 pt-4 pb-2 text-body font-semibold text-foreground">
            {group.label}
          </p>
          <ul aria-label={label ? `${label}, ${group.label}` : (group.label ?? undefined)} className="divide-y divide-divider">
            {group.rows.map(renderRow)}
          </ul>
        </div>
      ))}
    </div>
  );
}

// One columns definition: a table from 768px up; below it stacked cards, or divider rows with `variant="rows"`.
export function DataTable<T>(props: DataTableProps<T>) {
  const isMobile = useIsMobile();
  const { state, rows, onRetry, errorMessage, errorKind = 'tile', errorSubject = 'list', empty, pagination, fill } = props;
  const failed = errorMessage ?? 'We could not load this list.';

  // Previous rows stay hidden, so stale data never looks current. A page's own table fails as the
  // page panel, which is a card itself, so the table's card goes (spec 0028, AC-3).
  if (state === 'error' && errorKind === 'page') {
    return <ErrorState kind="page" message={failed} onRetry={onRetry} />;
  }

  let body;
  if (state === 'error') {
    body = <ErrorState kind="tile" subject={errorSubject} message={failed} onRetry={onRetry} />;
  } else if (state === 'ready' && rows.length === 0) {
    body = <EmptyState title={empty.title} description={empty.description} icon={empty.icon} action={empty.action} />;
  } else if (isMobile) {
    body = props.variant === 'rows' ? <MobileRows {...props} /> : <MobileCards {...props} />;
  } else {
    body = <DesktopTable {...props} />;
    // The table's own container is the scroller, so its sticky header stays in view
    if (fill) body = <div className="min-h-0 flex-1 [&>[data-slot=table-container]]:h-full [&>[data-slot=table-container]]:overflow-auto">{body}</div>;
  }

  return (
    <div className={cn('overflow-hidden rounded-xl border border-transparent bg-card shadow-card', fill && 'md:flex md:min-h-0 md:flex-1 md:flex-col')}>
      {body}
      {pagination && state !== 'error' && pagination.total > 0 && <Pagination {...pagination} />}
    </div>
  );
}
