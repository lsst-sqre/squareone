'use client';

import {
  type ColumnDef,
  createSortedRowModel,
  flexRender,
  metaHelper,
  type OnChangeFn,
  type RowData,
  type RowSelectionState,
  rowSelectionFeature,
  rowSortingFeature,
  type SortingState,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import { ChevronDown, ChevronsUpDown, ChevronUp } from 'lucide-react';
import React from 'react';
import { Button } from '../Button';
import { Checkbox } from '../Checkbox';
import styles from './DataTable.module.css';

/**
 * Per-column options `DataTable` understands via a column definition's `meta`.
 */
export type DataTableColumnMeta = {
  /**
   * Horizontal alignment for the column's header and body cells. Defaults
   * to left; use `'right'` for numeric or timestamp columns whose values
   * compare down the column.
   */
  align?: 'left' | 'right';
};

// The TanStack Table feature bundle for every DataTable: client-side sorting
// and row selection, plus the sort functions that a column's default `'auto'`
// sort resolves to. The `columnMeta` slot types `meta` per table instead of
// augmenting TanStack's ColumnMeta interface globally.
const dataTableFeatures = tableFeatures({
  rowSortingFeature,
  rowSelectionFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    datetime: sortFn_datetime,
    text: sortFn_text,
    basic: sortFn_basic,
  },
  columnMeta: metaHelper<DataTableColumnMeta>(),
});

/** The TanStack feature set a {@link DataTable} is built with. */
export type DataTableFeatures = typeof dataTableFeatures;

/**
 * A column definition for {@link DataTable}, bound to its feature set.
 *
 * The value type is `any` per column rather than one shared generic, so a
 * heterogeneous set of columns — each with its own accessor value type — can
 * be passed without widening them all to a single type. This is TanStack's
 * idiomatic signature for table wrapper components.
 */
export type DataTableColumnDef<TData extends RowData> = ColumnDef<
  DataTableFeatures,
  TData,
  // biome-ignore lint/suspicious/noExplicitAny: per-column value types; TanStack's idiomatic wrapper signature
  any
>;

/**
 * A {@link DataTable} sort state: an ordered list of `{ id, desc }` entries,
 * one per sorted column, where `id` is the column id (its `accessorKey` or
 * `id`) and `desc` selects descending order. An empty array means unsorted.
 * This is TanStack Table's `SortingState`, re-exported so consumers need not
 * depend on `@tanstack/react-table` directly.
 */
export type DataTableSortingState = SortingState;

export type DataTableProps<TData extends RowData> = {
  /** Column definitions; see {@link DataTableColumnDef}. */
  columns: DataTableColumnDef<TData>[];
  /**
   * The currently-loaded rows.
   *
   * Rows are expected in the server's order — for example an API that
   * returns most-recent-first (created-desc), as the admin notifications
   * UI does. Client-side sorting (below) reorders only these loaded rows,
   * **not** the full server-side result set. See the caveat in the
   * component description.
   */
  data: TData[];
  /**
   * Sort state applied on first render. Defaults to unsorted (server order).
   * Ignored when sorting is controlled (`sorting` and `onSortingChange`).
   */
  initialSorting?: SortingState;
  /**
   * Controlled sort state, for a table whose rows are sorted by the caller
   * (typically the server, alongside cursor pagination). Providing this
   * together with `onSortingChange` opts the table into controlled sorting:
   *
   * - rows render in the order of `data`, with no client-side reordering;
   * - the column headers show this sort state (indicator and `aria-sort`);
   * - clicking a sortable header reports the requested change through
   *   `onSortingChange` instead of sorting the table itself.
   *
   * Each entry names a column by its id (the `accessorKey`, or `id`); an empty
   * array means unsorted. Columns opt out with `enableSorting: false`. When
   * either prop is omitted the table sorts its loaded rows client-side, as
   * before, starting from `initialSorting`.
   */
  sorting?: DataTableSortingState;
  /**
   * Invoked when the user clicks a sortable header while sorting is
   * controlled. Receives TanStack Table's updater (the next sort state, or a
   * function of the current one); the caller owns `sorting`, re-fetches or
   * re-sorts `data` in the new order, and passes the new state back. A plain
   * click requests the column's next direction — ascending first for text
   * values, descending first otherwise, then the other direction, then
   * unsorted (`[]`); a shift-click adds the column to a multi-column sort
   * instead of replacing it. Required, alongside `sorting`, to enable
   * controlled sorting.
   */
  onSortingChange?: OnChangeFn<DataTableSortingState>;
  /**
   * Whether more rows are available from the server. When `true` (and an
   * `onLoadMore` handler is supplied) the "Load more" footer is shown.
   */
  hasMore?: boolean;
  /**
   * Invoked when the user activates "Load more". The caller owns fetching
   * the next page and appending it to `data`; the table never loads data
   * itself.
   *
   * Keyboard focus survives paging: when the footer goes away (no more pages)
   * while its button holds focus, the table moves focus to the first row that
   * last "Load more" appended, so the next Tab continues into the new rows.
   */
  onLoadMore?: () => void;
  /**
   * Whether a "Load more" request is currently in flight. Loading is owned
   * by the caller; the table only reflects it on the button, which shows a
   * spinner and is marked `aria-disabled` and `aria-busy`. It stays focusable
   * (not natively `disabled`, which would drop keyboard focus) and ignores
   * activation until this clears.
   */
  isLoadingMore?: boolean;
  /** Label for the "Load more" button. */
  loadMoreLabel?: string;
  /** Content rendered in the table body when there are no rows. */
  emptyContent?: React.ReactNode;
  /**
   * Optionally render a full-width secondary row beneath each primary row.
   *
   * When provided, every data item renders as a pair of `<tr>`s inside its
   * own `<tbody>`: the primary row of column cells, followed by a secondary
   * row whose single cell spans all columns (`colSpan`) and holds whatever
   * this returns. The notifications listing uses this to place a rendered
   * Markdown summary full-width beneath its recipient/sender/created row.
   *
   * The detail `colSpan` tracks the leaf column count, so this is
   * forward-compatible with adding a leading expander column for a future
   * expand-to-detail interaction: the secondary slot can swap its content on
   * the row's expanded state without changing this signature's shape.
   *
   * When omitted, each item renders as a single `<tr>` (backward compatible).
   */
  renderDetailRow?: (row: TData) => React.ReactNode;
  /**
   * Controlled row-selection state, keyed by TanStack row id. Providing this
   * together with `onRowSelectionChange` opts the table into row selection: a
   * leading checkbox column and a select-all header checkbox render and drive
   * `@tanstack/react-table`'s row-selection model. When either prop is omitted
   * the table renders exactly as before, with no checkbox column.
   */
  rowSelection?: RowSelectionState;
  /**
   * Invoked when the selection changes (per-row toggle or select-all). Receives
   * TanStack's updater; the caller owns the `rowSelection` state. Required,
   * alongside `rowSelection`, to enable selection.
   */
  onRowSelectionChange?: OnChangeFn<RowSelectionState>;
  /**
   * Optionally derive a per-row accessible label for that row's selection
   * checkbox. Without it, every checkbox shares the generic `"Select row"`
   * label, which screen-reader users cannot tell apart. Return a stable,
   * human-readable identifier for the row (e.g. a name or title); it is
   * rendered as `Select row: <identifier>`. Only used when row selection is
   * enabled.
   */
  getRowLabel?: (row: TData) => string;
  /**
   * Optionally derive a stable row id from each row. When provided, the
   * row-selection state is keyed by this id instead of the row's index, so a
   * consumer can map the selection straight back to its domain ids (and the
   * selection survives reordering or paging of `data`). Mirrors TanStack
   * Table's own `getRowId`; only the row is exposed.
   */
  getRowId?: (row: TData) => string;
  /** Optional visible caption describing the table. */
  caption?: React.ReactNode;
  /**
   * Accessible label for the table. Used only when there is no visible
   * `caption`; if a `caption` is provided it takes precedence and this is
   * ignored.
   */
  'aria-label'?: string;
  /** Additional class name applied to the wrapper element. */
  className?: string;
};

type SortDirection = false | 'asc' | 'desc';

/**
 * The leading checkbox column prepended when row selection is enabled. Its
 * header drives select-all (with an indeterminate state when only some rows
 * are selected) and each cell toggles its own row through TanStack's
 * row-selection model.
 */
function createSelectionColumn<TData extends RowData>(
  getRowLabel?: (row: TData) => string
): ColumnDef<DataTableFeatures, TData, unknown> {
  return {
    id: 'select',
    enableSorting: false,
    header: ({ table }) => (
      <Checkbox
        aria-label="Select all rows"
        checked={
          table.getIsAllRowsSelected()
            ? true
            : table.getIsSomeRowsSelected()
              ? 'indeterminate'
              : false
        }
        onCheckedChange={(value) => table.toggleAllRowsSelected(value === true)}
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        aria-label={
          getRowLabel
            ? `Select row: ${getRowLabel(row.original)}`
            : 'Select row'
        }
        checked={row.getIsSelected()}
        disabled={!row.getCanSelect()}
        onCheckedChange={(value) => row.toggleSelected(value === true)}
      />
    ),
  };
}

/**
 * The table's body rows that can take focus, one per data row in display
 * order: every row, or each detail-row pair's primary row. They carry
 * `tabIndex={-1}`, so script can focus them but Tab passes over them.
 */
function focusableBodyRows(table: HTMLTableElement): HTMLTableRowElement[] {
  return Array.from(table.tBodies).flatMap((tbody) =>
    Array.from(tbody.rows).filter((row) => row.hasAttribute('tabindex'))
  );
}

/** Body-cell class, honoring the column's `meta.align` opt-in. */
function bodyCellClassName(cell: {
  column: { columnDef: { meta?: { align?: 'left' | 'right' } } };
}): string {
  return cell.column.columnDef.meta?.align === 'right'
    ? [styles.cell, styles.alignRight].join(' ')
    : styles.cell;
}

function SortIndicator({ direction }: { direction: SortDirection }) {
  if (direction === 'asc') {
    return (
      <ChevronUp className={styles.sortIcon} size={16} aria-hidden="true" />
    );
  }
  if (direction === 'desc') {
    return (
      <ChevronDown className={styles.sortIcon} size={16} aria-hidden="true" />
    );
  }
  return (
    <ChevronsUpDown
      className={[styles.sortIcon, styles.sortIconInactive].join(' ')}
      size={16}
      aria-hidden="true"
    />
  );
}

/**
 * A generic, reusable table built on TanStack Table.
 *
 * `DataTable` renders the rows it is given (`data`) using the supplied
 * `columns`, with optional client-side sorting and a caller-owned
 * "Load more" footer for cursor pagination.
 *
 * ## Sorting + cursor pagination caveat
 *
 * Rows arrive in the server's order (for example created-desc, as in the
 * admin notifications UI). Clicking a sortable column header sorts only
 * the **currently-loaded** rows on the client — it does not re-query the
 * server, so it does not produce a globally-sorted result across pages
 * that have not been loaded. "Load more" appends the next cursor page (in
 * server order) and the active client sort is then re-applied to the
 * larger loaded set. This is acceptable for use cases like an admin triage
 * view; it is intentionally not a global sort.
 *
 * For a global sort, control the sort state with `sorting` and
 * `onSortingChange`: the table then renders `data` in the order given and
 * reports header clicks to the caller, which re-queries the server in the
 * requested order (restarting pagination) and passes the new state back.
 *
 * @example
 * ```tsx
 * <DataTable
 *   columns={columns}
 *   data={rows}
 *   hasMore={hasMore}
 *   isLoadingMore={isLoadingMore}
 *   onLoadMore={loadMore}
 * />
 * ```
 *
 * @example Controlled (server-side) sorting
 * ```tsx
 * <DataTable
 *   columns={columns}
 *   data={rows}
 *   sorting={sorting}
 *   onSortingChange={setSorting}
 * />
 * ```
 */
export function DataTable<TData extends RowData>({
  columns,
  data,
  initialSorting = [],
  hasMore = false,
  onLoadMore,
  isLoadingMore = false,
  loadMoreLabel = 'Load more',
  emptyContent = 'No data to display.',
  caption,
  'aria-label': ariaLabel,
  className,
  renderDetailRow,
  rowSelection,
  onRowSelectionChange,
  getRowLabel,
  getRowId,
  sorting,
  onSortingChange,
}: DataTableProps<TData>) {
  const [internalSorting, setInternalSorting] =
    React.useState<SortingState>(initialSorting);

  // Controlled sorting is opt-in: both the sort state and its change handler
  // must be supplied, as with row selection.
  const sortingControlled =
    sorting !== undefined && onSortingChange !== undefined;

  // Selection is opt-in: both the controlled state and its change handler must
  // be supplied. When enabled, prepend the leading checkbox column.
  const selectionEnabled =
    rowSelection !== undefined && onRowSelectionChange !== undefined;

  const tableColumns = React.useMemo(
    () =>
      selectionEnabled
        ? [createSelectionColumn<TData>(getRowLabel), ...columns]
        : columns,
    [selectionEnabled, columns, getRowLabel]
  );

  const table = useTable({
    features: dataTableFeatures,
    data,
    columns: tableColumns,
    state: {
      sorting: sortingControlled ? sorting : internalSorting,
      ...(selectionEnabled ? { rowSelection } : {}),
    },
    onSortingChange: sortingControlled ? onSortingChange : setInternalSorting,
    // Controlled sorting means the caller supplies `data` already sorted (for
    // example by the server), so skip the client-side sorted row model.
    manualSorting: sortingControlled,
    ...(getRowId ? { getRowId: (row: TData) => getRowId(row) } : {}),
    ...(selectionEnabled
      ? { enableRowSelection: true, onRowSelectionChange }
      : {}),
  });

  const rows = table.getRowModel().rows;
  const columnCount = table.getAllLeafColumns().length || 1;
  const showLoadMore = hasMore && typeof onLoadMore === 'function';

  const tableRef = React.useRef<HTMLTableElement>(null);
  // How many rows were loaded when "Load more" was last activated: the rows
  // from that index on are the ones it appended.
  const appendFromRef = React.useRef<number | null>(null);
  // Whether "Load more" held keyboard focus as the footer went away.
  const loadMoreHadFocusRef = React.useRef(false);

  const handleLoadMore = () => {
    appendFromRef.current = data.length;
    onLoadMore?.();
  };

  // A ref's cleanup runs as the button unmounts but before it leaves the
  // page, so it can still tell whether the button holds focus. The button
  // stays mounted, and keeps its focus, while a page loads (it is only marked
  // pending), so this matters only when the footer goes away.
  const loadMoreRef = React.useCallback((button: HTMLButtonElement | null) => {
    if (button === null) return undefined;
    return () => {
      loadMoreHadFocusRef.current =
        button === button.ownerDocument.activeElement;
    };
  }, []);

  // When the footer goes away (the last page has arrived) while its button
  // held focus, focus would otherwise drop to the page body. Move it to the
  // first appended row instead (the last row, if none was appended), so the
  // next Tab continues into the new rows.
  React.useLayoutEffect(() => {
    if (showLoadMore) return;
    const hadFocus = loadMoreHadFocusRef.current;
    const appendFrom = appendFromRef.current ?? rows.length;
    loadMoreHadFocusRef.current = false;
    appendFromRef.current = null;
    if (!hadFocus || tableRef.current === null) return;

    // Appended rows are the ones past `appendFrom` in `data`, which a
    // client-side sort may have spread through the table.
    const appended = rows.findIndex((row) => row.index >= appendFrom);
    const position = appended === -1 ? rows.length - 1 : appended;
    focusableBodyRows(tableRef.current)[position]?.focus();
  }, [showLoadMore, rows]);

  const wrapperClassName = [styles.wrapper, className]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={wrapperClassName}>
      <table
        ref={tableRef}
        className={styles.table}
        aria-label={caption ? undefined : ariaLabel}
      >
        {caption ? (
          <caption className={styles.caption}>{caption}</caption>
        ) : null}
        <thead className={styles.head}>
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id} className={styles.row}>
              {headerGroup.headers.map((header) => {
                const canSort = header.column.getCanSort();
                const sortDirection = header.column.getIsSorted();
                const ariaSort =
                  sortDirection === 'asc'
                    ? 'ascending'
                    : sortDirection === 'desc'
                      ? 'descending'
                      : canSort
                        ? 'none'
                        : undefined;
                const headerContent = header.isPlaceholder
                  ? null
                  : flexRender(
                      header.column.columnDef.header,
                      header.getContext()
                    );
                const headerCellClassName =
                  header.column.columnDef.meta?.align === 'right'
                    ? [styles.headerCell, styles.alignRight].join(' ')
                    : styles.headerCell;

                return (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={ariaSort}
                    className={headerCellClassName}
                  >
                    {canSort && !header.isPlaceholder ? (
                      <button
                        type="button"
                        className={styles.sortButton}
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        <span className={styles.headerLabel}>
                          {headerContent}
                        </span>
                        <SortIndicator direction={sortDirection} />
                      </button>
                    ) : (
                      headerContent
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        {rows.length === 0 ? (
          <tbody>
            <tr className={styles.row}>
              <td className={styles.emptyCell} colSpan={columnCount}>
                {emptyContent}
              </td>
            </tr>
          </tbody>
        ) : renderDetailRow ? (
          // Each item is its own <tbody> (multiple tbodies are valid HTML)
          // holding a primary row of cells plus a full-width detail row, so
          // the pair reads as one unit.
          rows.map((row) => (
            <tbody key={row.id} className={styles.rowGroup}>
              {/* Focusable from script only; see focusableBodyRows. */}
              <tr className={styles.primaryRow} tabIndex={-1}>
                {row.getAllCells().map((cell) => (
                  <td key={cell.id} className={bodyCellClassName(cell)}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
              <tr className={styles.detailRow}>
                <td className={styles.detailCell} colSpan={columnCount}>
                  {renderDetailRow(row.original)}
                </td>
              </tr>
            </tbody>
          ))
        ) : (
          <tbody>
            {rows.map((row) => (
              // Focusable from script only; see focusableBodyRows.
              <tr key={row.id} className={styles.row} tabIndex={-1}>
                {row.getAllCells().map((cell) => (
                  <td key={cell.id} className={bodyCellClassName(cell)}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        )}
      </table>

      {showLoadMore ? (
        <div className={styles.footer}>
          <Button
            ref={loadMoreRef}
            appearance="outline"
            tone="secondary"
            size="sm"
            onClick={handleLoadMore}
            loading={isLoadingMore}
            // Pending, not disabled, while a page loads: a disabled button
            // drops keyboard focus.
            focusableWhenLoading
          >
            {loadMoreLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export default DataTable;
