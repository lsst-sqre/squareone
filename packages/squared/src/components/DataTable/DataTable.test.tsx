import type { RowSelectionState } from '@tanstack/react-table';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  DataTable,
  type DataTableColumnDef,
  type DataTableProps,
  type DataTableSortingState,
} from './DataTable';
import styles from './DataTable.module.css';

type Row = { name: string; count: number };

const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'count', header: 'Count' },
];

// Intentionally not pre-sorted by name, so a single ascending sort click
// visibly reorders the rows. This mirrors the server's created-desc order
// being independent of any client-side column sort.
const data: Row[] = [
  { name: 'Bravo', count: 1 },
  { name: 'Alpha', count: 3 },
];

describe('DataTable', () => {
  it('renders a table element', () => {
    const { container } = render(<DataTable columns={columns} data={data} />);

    expect(container.querySelector('table')).toBeInTheDocument();
  });

  it('applies aria-label to the table when no caption is provided', () => {
    const { container } = render(
      <DataTable
        columns={columns}
        data={data}
        aria-label="Recent notifications"
      />
    );

    expect(container.querySelector('table')?.getAttribute('aria-label')).toBe(
      'Recent notifications'
    );
  });

  it('renders a visible caption', () => {
    render(
      <DataTable columns={columns} data={data} caption="Recent notifications" />
    );

    expect(screen.getByText('Recent notifications').tagName).toBe('CAPTION');
  });

  it('drops aria-label when a caption is present', () => {
    const { container } = render(
      <DataTable
        columns={columns}
        data={data}
        caption="Recent notifications"
        aria-label="Recent notifications"
      />
    );

    expect(container.querySelector('table')?.hasAttribute('aria-label')).toBe(
      false
    );
  });

  it('renders a column header for each column def', () => {
    render(<DataTable columns={columns} data={data} />);

    expect(
      screen.getByRole('columnheader', { name: /Name/ })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: /Count/ })
    ).toBeInTheDocument();
  });

  it('renders a body row for each data item with its cell values', () => {
    render(<DataTable columns={columns} data={data} />);

    // One header row + two data rows.
    expect(screen.getAllByRole('row')).toHaveLength(3);
    expect(screen.getByText('Alpha')).toBeInTheDocument();
    expect(screen.getByText('Bravo')).toBeInTheDocument();
  });

  it('shows the empty content when there are no rows', () => {
    render(
      <DataTable columns={columns} data={[]} emptyContent="No notifications" />
    );

    expect(screen.getByText('No notifications')).toBeInTheDocument();
  });

  it('does not render the Load more footer without onLoadMore', () => {
    render(<DataTable columns={columns} data={data} />);

    expect(
      screen.queryByRole('button', { name: /load more/i })
    ).not.toBeInTheDocument();
  });

  it('renders a Load more button and invokes the caller handler on click', async () => {
    const onLoadMore = vi.fn();
    render(
      <DataTable
        columns={columns}
        data={data}
        hasMore
        onLoadMore={onLoadMore}
      />
    );

    const button = screen.getByRole('button', { name: /load more/i });
    await userEvent.click(button);

    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('hides the Load more button when there is nothing more to load', () => {
    render(
      <DataTable
        columns={columns}
        data={data}
        hasMore={false}
        onLoadMore={() => {}}
      />
    );

    expect(
      screen.queryByRole('button', { name: /load more/i })
    ).not.toBeInTheDocument();
  });

  it('sorts loaded rows client-side when a sortable header is clicked', async () => {
    render(<DataTable columns={columns} data={data} />);

    // Default order follows the data prop (server order): Bravo, then Alpha.
    const initialCells = screen
      .getAllByRole('cell')
      .filter((cell) => /Alpha|Bravo/.test(cell.textContent ?? ''));
    expect(initialCells[0]).toHaveTextContent('Bravo');

    // Sorting by Name ascending reorders the loaded rows: Alpha before Bravo.
    await userEvent.click(screen.getByRole('button', { name: /Name/ }));

    const sortedCells = screen
      .getAllByRole('cell')
      .filter((cell) => /Alpha|Bravo/.test(cell.textContent ?? ''));
    expect(sortedCells[0]).toHaveTextContent('Alpha');
  });

  it('renders a detail row per data item with a full-width cell when renderDetailRow is provided', () => {
    const { container } = render(
      <DataTable
        columns={columns}
        data={data}
        renderDetailRow={(row) => <span>detail: {row.name}</span>}
      />
    );

    // One detail row per data item, each holding a single cell that spans
    // every column.
    const detailCells = Array.from(
      container.querySelectorAll('td[colspan]')
    ).filter((cell) => cell.getAttribute('colspan') === String(columns.length));
    expect(detailCells).toHaveLength(data.length);

    // The detail content is rendered for each item.
    expect(screen.getByText('detail: Alpha')).toBeInTheDocument();
    expect(screen.getByText('detail: Bravo')).toBeInTheDocument();
  });

  it('still renders the primary cell values alongside detail rows', () => {
    render(
      <DataTable
        columns={columns}
        data={data}
        renderDetailRow={(row) => <span>detail: {row.name}</span>}
      />
    );

    expect(screen.getByText('Alpha')).toBeInTheDocument();
    expect(screen.getByText('Bravo')).toBeInTheDocument();
  });

  it('applies a custom className to the table wrapper', () => {
    const { container } = render(
      <DataTable columns={columns} data={data} className="custom-class" />
    );

    expect(container.querySelector('.custom-class')).toBeInTheDocument();
  });

  it('right-aligns the header and body cells of a meta.align: right column', () => {
    const alignedColumns: DataTableColumnDef<Row>[] = [
      { accessorKey: 'name', header: 'Name' },
      { accessorKey: 'count', header: 'Count', meta: { align: 'right' } },
    ];
    render(<DataTable columns={alignedColumns} data={data} />);

    expect(screen.getByRole('columnheader', { name: /Count/ })).toHaveClass(
      styles.alignRight
    );
    expect(screen.getByText('3').closest('td')).toHaveClass(styles.alignRight);
    // Columns without the opt-in stay left-aligned.
    expect(screen.getByRole('columnheader', { name: /Name/ })).not.toHaveClass(
      styles.alignRight
    );
    expect(screen.getByText('Alpha').closest('td')).not.toHaveClass(
      styles.alignRight
    );
  });
});

// A controlled host owning row-selection state, mirroring how a consumer
// (the notifications inbox) wires the selection props.
function SelectableTable({
  onChange,
  getRowLabel,
  getRowId,
}: {
  onChange?: (selection: RowSelectionState) => void;
  getRowLabel?: (row: Row) => string;
  getRowId?: (row: Row) => string;
}) {
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});

  return (
    <DataTable
      columns={columns}
      data={data}
      rowSelection={rowSelection}
      getRowLabel={getRowLabel}
      getRowId={getRowId}
      onRowSelectionChange={(updater) => {
        setRowSelection((prev) => {
          const next = typeof updater === 'function' ? updater(prev) : updater;
          onChange?.(next);
          return next;
        });
      }}
    />
  );
}

// The first-column cell text of each body row, top to bottom.
function bodyRowNames(): string[] {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => row.querySelector('td')?.textContent ?? '');
}

describe('DataTable controlled sorting', () => {
  it('shows the controlled sort state on the sorted column header', () => {
    const { rerender } = render(
      <DataTable
        columns={columns}
        data={data}
        sorting={[{ id: 'name', desc: false }]}
        onSortingChange={() => {}}
      />
    );

    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute(
      'aria-sort',
      'ascending'
    );
    expect(screen.getByRole('columnheader', { name: /Count/ })).toHaveAttribute(
      'aria-sort',
      'none'
    );
    // The sorted column's indicator is active; the others stay inactive.
    expect(
      screen.getByRole('columnheader', { name: /Name/ }).querySelector('svg')
    ).not.toHaveClass(styles.sortIconInactive);
    expect(
      screen.getByRole('columnheader', { name: /Count/ }).querySelector('svg')
    ).toHaveClass(styles.sortIconInactive);

    rerender(
      <DataTable
        columns={columns}
        data={data}
        sorting={[{ id: 'name', desc: true }]}
        onSortingChange={() => {}}
      />
    );

    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute(
      'aria-sort',
      'descending'
    );
  });

  it('renders rows in data order whatever the controlled sort state says', () => {
    // data is Bravo, Alpha: a client-side ascending sort by name would put
    // Alpha first. Controlled sorting leaves the order to the caller.
    render(
      <DataTable
        columns={columns}
        data={data}
        sorting={[{ id: 'name', desc: false }]}
        onSortingChange={() => {}}
      />
    );

    expect(bodyRowNames()).toEqual(['Bravo', 'Alpha']);
  });

  it('reports a header click through onSortingChange', async () => {
    const onSortingChange = vi.fn();
    const current = [{ id: 'name', desc: false }];
    render(
      <DataTable
        columns={columns}
        data={data}
        sorting={current}
        onSortingChange={onSortingChange}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: /Name/ }));

    expect(onSortingChange).toHaveBeenCalledTimes(1);
    // TanStack passes an updater; resolving it against the current state
    // gives the requested next state (ascending → descending).
    const updater = onSortingChange.mock.calls[0][0];
    const next = typeof updater === 'function' ? updater(current) : updater;
    expect(next).toEqual([{ id: 'name', desc: true }]);
  });

  it('updates the header from the accepted state without reordering rows on click', async () => {
    // A host that accepts every requested sort but (like a server round trip
    // that has not landed yet) keeps passing the same data.
    function ControlledHost() {
      const [sorting, setSorting] = useState<DataTableSortingState>([]);
      return (
        <DataTable
          columns={columns}
          data={data}
          sorting={sorting}
          onSortingChange={setSorting}
        />
      );
    }
    render(<ControlledHost />);

    await userEvent.click(screen.getByRole('button', { name: /Name/ }));

    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute(
      'aria-sort',
      'ascending'
    );
    expect(bodyRowNames()).toEqual(['Bravo', 'Alpha']);
  });

  it('renders an enableSorting: false column header as plain, unsortable text', async () => {
    const onSortingChange = vi.fn();
    const partlySortable: DataTableColumnDef<Row>[] = [
      { accessorKey: 'name', header: 'Name' },
      { accessorKey: 'count', header: 'Count', enableSorting: false },
    ];
    render(
      <DataTable
        columns={partlySortable}
        data={data}
        sorting={[{ id: 'name', desc: false }]}
        onSortingChange={onSortingChange}
      />
    );

    const countHeader = screen.getByRole('columnheader', { name: /Count/ });
    expect(
      screen.queryByRole('button', { name: /Count/ })
    ).not.toBeInTheDocument();
    expect(countHeader.querySelector('svg')).toBeNull();
    expect(countHeader).not.toHaveAttribute('aria-sort');

    await userEvent.click(countHeader);
    expect(onSortingChange).not.toHaveBeenCalled();
  });

  it('sorts client-side when sorting is given without onSortingChange', async () => {
    render(<DataTable columns={columns} data={data} sorting={[]} />);

    await userEvent.click(screen.getByRole('button', { name: /Name/ }));

    expect(bodyRowNames()).toEqual(['Alpha', 'Bravo']);
  });
});

// Two pages of a paged listing whose rows each hold a focusable control, so a
// test can follow keyboard focus from "Load more" into the appended rows.
const pageOne: Row[] = data;
const pageTwo: Row[] = [
  { name: 'Charlie', count: 5 },
  { name: 'Delta', count: 4 },
];

const pagedColumns: DataTableColumnDef<Row>[] = [
  ...columns,
  {
    id: 'open',
    header: 'Open',
    enableSorting: false,
    cell: ({ row }) => <button type="button">Open {row.original.name}</button>,
  },
];

/** A DataTable over `pagedColumns` with a "Load more" handler by default. */
function PagedTable({
  onLoadMore = () => {},
  ...props
}: Omit<DataTableProps<Row>, 'columns'>) {
  return (
    <DataTable columns={pagedColumns} onLoadMore={onLoadMore} {...props} />
  );
}

function loadMoreButton(): HTMLElement {
  return screen.getByRole('button', { name: /load more/i });
}

/** The table row (the primary row, with detail rows) showing `name`. */
function rowOf(name: string): HTMLElement | null {
  return screen.getByText(name).closest('tr');
}

describe('DataTable "Load more" focus', () => {
  it('keeps focus on Load more, ignoring activation, while the next page loads', async () => {
    const user = userEvent.setup();
    const onLoadMore = vi.fn();
    const { rerender } = render(
      <DataTable
        columns={columns}
        data={data}
        hasMore
        onLoadMore={onLoadMore}
      />
    );
    const button = screen.getByRole('button', { name: /load more/i });
    button.focus();
    await user.keyboard('{Enter}');
    expect(onLoadMore).toHaveBeenCalledTimes(1);

    rerender(
      <DataTable
        columns={columns}
        data={data}
        hasMore
        isLoadingMore
        onLoadMore={onLoadMore}
      />
    );

    // Pending, but not natively disabled, which would drop its focus.
    expect(button).toHaveFocus();
    expect(button).toBeEnabled();
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('aria-busy', 'true');
    // The spinner is the button's only graphic.
    expect(button.querySelector('svg')).toBeInTheDocument();

    await user.keyboard('{Enter}');
    await user.click(button);
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('keeps focus on Load more when the next page arrives and more remain', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<PagedTable data={pageOne} hasMore />);
    const button = loadMoreButton();
    button.focus();
    await user.keyboard('{Enter}');
    rerender(<PagedTable data={pageOne} hasMore isLoadingMore />);

    rerender(<PagedTable data={[...pageOne, ...pageTwo]} hasMore />);

    expect(button).toHaveFocus();
  });

  it('moves focus to the first appended row when the last page arrives', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<PagedTable data={pageOne} hasMore />);
    loadMoreButton().focus();
    await user.keyboard('{Enter}');
    rerender(<PagedTable data={pageOne} hasMore isLoadingMore />);

    // The footer goes away with the last page, taking the button with it.
    rerender(<PagedTable data={[...pageOne, ...pageTwo]} hasMore={false} />);

    expect(rowOf('Charlie')).toHaveFocus();
    // The next Tab continues into the new row.
    await user.tab();
    expect(screen.getByRole('button', { name: 'Open Charlie' })).toHaveFocus();
  });

  it('moves focus to the first appended primary row with detail rows', async () => {
    const user = userEvent.setup();
    const renderDetailRow = (row: Row) => <span>detail: {row.name}</span>;
    const { rerender } = render(
      <PagedTable data={pageOne} hasMore renderDetailRow={renderDetailRow} />
    );
    loadMoreButton().focus();
    await user.keyboard('{Enter}');

    rerender(
      <PagedTable
        data={[...pageOne, ...pageTwo]}
        hasMore={false}
        renderDetailRow={renderDetailRow}
      />
    );

    const charlieRow = rowOf('Charlie');
    expect(charlieRow).toHaveFocus();
    // The primary row of the pair, not its detail row.
    expect(charlieRow).toContainElement(
      screen.getByRole('button', { name: 'Open Charlie' })
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Open Charlie' })).toHaveFocus();
  });

  it('moves focus to the first appended row in a client-side sort', async () => {
    const user = userEvent.setup();
    const sorting = [{ id: 'name', desc: false }];
    const { rerender } = render(
      <PagedTable data={pageOne} hasMore initialSorting={sorting} />
    );
    loadMoreButton().focus();
    await user.keyboard('{Enter}');

    // Sorted by name, "Apple" lands between the loaded Alpha and Bravo.
    rerender(
      <PagedTable
        data={[
          ...pageOne,
          { name: 'Delta', count: 4 },
          { name: 'Apple', count: 6 },
        ]}
        hasMore={false}
        initialSorting={sorting}
      />
    );

    expect(bodyRowNames()).toEqual(['Alpha', 'Apple', 'Bravo', 'Delta']);
    expect(rowOf('Apple')).toHaveFocus();
  });

  it('leaves focus alone when the footer goes while focus is elsewhere', () => {
    // A filter change, say, that shortens the list to a single page.
    const { rerender } = render(
      <>
        <input aria-label="Filter" />
        <PagedTable data={[...pageOne, ...pageTwo]} hasMore />
      </>
    );
    const filter = screen.getByRole('textbox', { name: 'Filter' });
    filter.focus();

    rerender(
      <>
        <input aria-label="Filter" />
        <PagedTable data={pageOne} hasMore={false} />
      </>
    );

    expect(filter).toHaveFocus();
  });
});

describe('DataTable row selection', () => {
  it('renders no checkbox column when the selection props are omitted', () => {
    render(<DataTable columns={columns} data={data} />);

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('renders a leading checkbox column with a select-all header checkbox when selection is enabled', () => {
    render(<SelectableTable />);

    // One select-all header checkbox plus one checkbox per loaded row.
    expect(screen.getAllByRole('checkbox')).toHaveLength(data.length + 1);
    expect(
      screen.getByRole('checkbox', { name: /select all/i })
    ).toBeInTheDocument();
  });

  it('select-all toggles every loaded row', async () => {
    render(<SelectableTable />);

    await userEvent.click(
      screen.getByRole('checkbox', { name: /select all/i })
    );

    const rowCheckboxes = screen.getAllByRole('checkbox', {
      name: /select row/i,
    });
    expect(rowCheckboxes).toHaveLength(data.length);
    for (const checkbox of rowCheckboxes) {
      expect(checkbox).toBeChecked();
    }
    expect(screen.getByRole('checkbox', { name: /select all/i })).toBeChecked();
  });

  it('toggling an individual row updates the controlled selection via the callback', async () => {
    const onChange = vi.fn();
    render(<SelectableTable onChange={onChange} />);

    const rowCheckboxes = screen.getAllByRole('checkbox', {
      name: /select row/i,
    });
    await userEvent.click(rowCheckboxes[0]);

    expect(rowCheckboxes[0]).toBeChecked();
    expect(rowCheckboxes[1]).not.toBeChecked();
    expect(onChange).toHaveBeenCalled();

    // The latest controlled selection has exactly one row selected.
    const latest = onChange.mock.calls.at(-1)?.[0] as RowSelectionState;
    expect(Object.values(latest).filter(Boolean)).toHaveLength(1);
  });

  it('clears the selection when select-all is toggled off', async () => {
    render(<SelectableTable />);

    const selectAll = screen.getByRole('checkbox', { name: /select all/i });
    await userEvent.click(selectAll);
    await userEvent.click(selectAll);

    for (const checkbox of screen.getAllByRole('checkbox', {
      name: /select row/i,
    })) {
      expect(checkbox).not.toBeChecked();
    }
  });

  it('keys the controlled selection by getRowId when provided', async () => {
    const onChange = vi.fn();
    render(
      <SelectableTable onChange={onChange} getRowId={(row) => row.name} />
    );

    // data[0] is Bravo. With getRowId the selection is keyed by that derived id
    // ("Bravo"), not by the row index ("0"), so a consumer can map selection
    // straight back to its domain ids without an index round-trip.
    const rowCheckboxes = screen.getAllByRole('checkbox', {
      name: /select row/i,
    });
    await userEvent.click(rowCheckboxes[0]);

    const latest = onChange.mock.calls.at(-1)?.[0] as RowSelectionState;
    expect(latest).toEqual({ Bravo: true });
  });

  it('gives each row checkbox a distinct accessible name when getRowLabel is provided', () => {
    render(<SelectableTable getRowLabel={(row) => row.name} />);

    // Each per-row checkbox gets a unique "Select row: <name>" label so a
    // screen-reader user can tell the rows apart.
    expect(
      screen.getByRole('checkbox', { name: /select row: bravo/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('checkbox', { name: /select row: alpha/i })
    ).toBeInTheDocument();

    // The labelled checkboxes still match the generic /select row/i query, so
    // backward compatibility with the default label holds.
    expect(
      screen.getAllByRole('checkbox', { name: /select row/i })
    ).toHaveLength(data.length);
  });
});
