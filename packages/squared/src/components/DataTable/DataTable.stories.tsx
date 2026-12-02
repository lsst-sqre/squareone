import type { Meta, StoryObj } from '@storybook/react-vite';
import type { RowSelectionState } from '@tanstack/react-table';
import { useEffect, useMemo, useRef, useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { Badge } from '../Badge';
import { Button } from '../Button';
import {
  DataTable,
  type DataTableColumnDef,
  type DataTableSortingState,
} from './DataTable';

type NotificationRow = {
  recipient: string;
  sender: string;
  created: string;
  summary: string;
};

const columns: DataTableColumnDef<NotificationRow>[] = [
  { accessorKey: 'recipient', header: 'Recipient' },
  { accessorKey: 'sender', header: 'Sender' },
  { accessorKey: 'created', header: 'Created' },
  { accessorKey: 'summary', header: 'Summary', enableSorting: false },
];

// Server order is most-recent-first (created-desc); recipients are
// intentionally not alphabetical so an ascending sort visibly reorders.
const rows: NotificationRow[] = [
  {
    recipient: 'zoya',
    sender: 'times-square',
    created: '2026-06-17 10:00 UTC',
    summary: 'Your notebook finished executing.',
  },
  {
    recipient: 'amir',
    sender: 'mobu',
    created: '2026-06-16 09:30 UTC',
    summary: 'A monitored flock reported an error.',
  },
  {
    recipient: 'mina',
    sender: 'nublado',
    created: '2026-06-15 08:15 UTC',
    summary: 'Your CPU quota was increased.',
  },
];

const meta: Meta<typeof DataTable> = {
  title: 'Components/DataTable',
  component: DataTable,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'A generic, TanStack-Table-backed table. **Sorting caveat:** rows ' +
          'arrive in the server order (for example created-desc, as in the ' +
          'admin notifications UI). ' +
          'Clicking a sortable header sorts only the currently-loaded rows on ' +
          'the client — it does not re-query the server, so it is not a global ' +
          'sort across unloaded pages. For a global (server-side) sort, pass ' +
          '`sorting` and `onSortingChange`: the table then renders `data` in ' +
          'the order given and reports header clicks to the caller (see the ' +
          'Controlled sorting story). "Load more" is a caller-owned slot: the ' +
          'consumer fetches the next cursor page and appends it to `data`.',
      },
    },
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => <DataTable columns={columns} data={rows} />,
};

// The table under the dark toolbar theme, so the migration of the DataTable
// stylesheet from fixed `--rsd-color-gray-*` scale tokens onto adaptive
// `--rsd-component-*` tokens is visually verifiable in dark mode and can't
// silently rot — notably the column headers, which previously rendered
// near-black gray-700 on the dark background. Pins the `withThemeByDataAttribute`
// global to `dark` so the toolbar renders the story with `data-theme="dark"`
// (toggle the toolbar theme to compare against the light stories above).
export const Dark: Story = {
  // Pins the theme global to dark, which in docs mode would flip the shared
  // <html data-theme> for every story on the page; keep it out of autodocs.
  tags: ['!autodocs'],
  globals: {
    theme: 'dark',
  },
  render: () => <DataTable columns={columns} data={rows} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // The column headers render (they map to an adaptive, legible token in
    // both themes rather than the old near-black fixed gray-700).
    await expect(
      canvas.getByRole('columnheader', { name: /Recipient/ })
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole('columnheader', { name: /Sender/ })
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole('columnheader', { name: /Created/ })
    ).toBeInTheDocument();
  },
};

// Cells can render arbitrary React via a column `cell` renderer.
export const WithRenderedCells: Story = {
  name: 'With rendered cells',
  render: () => {
    const richColumns: DataTableColumnDef<NotificationRow>[] = [
      { accessorKey: 'recipient', header: 'Recipient' },
      {
        accessorKey: 'sender',
        header: 'Sender',
        cell: (info) => <Badge color="blue">{info.getValue<string>()}</Badge>,
      },
      { accessorKey: 'created', header: 'Created' },
      { accessorKey: 'summary', header: 'Summary', enableSorting: false },
    ];
    return <DataTable columns={richColumns} data={rows} />;
  },
};

// `renderDetailRow` renders a full-width secondary row beneath each primary
// row. The sortable columns get the full table width while the wide content
// (here a summary) spans every column below — a two-row layout per item.
export const WithDetailRow: Story = {
  name: 'With detail row',
  render: () => {
    const primaryColumns: DataTableColumnDef<NotificationRow>[] = [
      { accessorKey: 'recipient', header: 'Recipient' },
      { accessorKey: 'sender', header: 'Sender' },
      { accessorKey: 'created', header: 'Created' },
    ];
    return (
      <DataTable
        columns={primaryColumns}
        data={rows}
        renderDetailRow={(row) => row.summary}
      />
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // The summary content appears full-width beneath its primary row.
    await expect(
      canvas.getByText('Your notebook finished executing.')
    ).toBeInTheDocument();

    // There is no "Summary" column header; the detail row carries it instead.
    await expect(
      canvas.queryByRole('columnheader', { name: /Summary/ })
    ).not.toBeInTheDocument();
  },
};

export const Empty: Story = {
  render: () => (
    <DataTable
      columns={columns}
      data={[]}
      emptyContent="No notifications match your filters."
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText('No notifications match your filters.')
    ).toBeInTheDocument();
  },
};

// Loading is owned by the caller; the table only reflects it on the button,
// which shows a spinner and is pending (`aria-disabled`, `aria-busy`) but not
// natively disabled, so it keeps keyboard focus.
export const LoadingMore: Story = {
  name: 'Loading more',
  render: () => (
    <DataTable
      columns={columns}
      data={rows}
      hasMore
      isLoadingMore
      onLoadMore={() => {}}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const loadMore = canvas.getByRole('button', { name: /load more/i });
    await expect(loadMore).toBeEnabled();
    await expect(loadMore).toHaveAttribute('aria-disabled', 'true');
    await expect(loadMore).toHaveAttribute('aria-busy', 'true');
  },
};

// Interaction test: clicking a sortable header sorts the loaded rows.
export const Sortable: Story = {
  render: () => <DataTable columns={columns} data={rows} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Server order: the first body row is for recipient "zoya".
    const initialBodyRows = canvas.getAllByRole('row').slice(1);
    await expect(
      within(initialBodyRows[0]).getByText('zoya')
    ).toBeInTheDocument();

    // Click the Recipient header to sort ascending.
    await userEvent.click(canvas.getByRole('button', { name: /Recipient/ }));

    await waitFor(async () => {
      const sortedBodyRows = canvas.getAllByRole('row').slice(1);
      await expect(
        within(sortedBodyRows[0]).getByText('amir')
      ).toBeInTheDocument();
    });

    // The header reports its sort state to assistive tech.
    const recipientHeader = canvas.getByRole('columnheader', {
      name: /Recipient/,
    });
    await expect(recipientHeader).toHaveAttribute('aria-sort', 'ascending');
  },
};

// Recipient and Created are sortable by the (mock) server; the other columns
// opt out of sorting.
const serverSortColumns: DataTableColumnDef<NotificationRow>[] = [
  { accessorKey: 'recipient', header: 'Recipient' },
  { accessorKey: 'sender', header: 'Sender', enableSorting: false },
  { accessorKey: 'created', header: 'Created' },
  { accessorKey: 'summary', header: 'Summary', enableSorting: false },
];

// Stands in for a server query: returns every row in the requested order, or
// in the server's default order (created-desc) when unsorted.
function querySortedRows(sorting: DataTableSortingState): NotificationRow[] {
  const [sort] = sorting;
  if (!sort) {
    return rows;
  }
  const key = sort.id as keyof NotificationRow;
  const direction = sort.desc ? -1 : 1;
  return [...rows].sort((a, b) => a[key].localeCompare(b[key]) * direction);
}

// A stateful host owning the sort state, as a server-sorted, cursor-paginated
// consumer would: a header click updates the state, the "server" returns the
// rows in that order, and the table renders them as given.
function ControlledSortingDemo() {
  const [sorting, setSorting] = useState<DataTableSortingState>([
    { id: 'created', desc: true },
  ]);
  const data = useMemo(() => querySortedRows(sorting), [sorting]);
  const [sort] = sorting;

  return (
    <div>
      <p style={{ marginBottom: 'var(--sqo-space-sm)' }}>
        Server sort:{' '}
        {sort ? `${sort.id} ${sort.desc ? 'desc' : 'asc'}` : 'default'}
      </p>
      <DataTable
        columns={serverSortColumns}
        data={data}
        sorting={sorting}
        onSortingChange={setSorting}
      />
    </div>
  );
}

// Interaction test: with controlled sorting the headers show the caller's sort
// state and report clicks to it; the caller supplies the rows in order.
export const ControlledSorting: Story = {
  name: 'Controlled sorting',
  render: () => <ControlledSortingDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const firstRecipient = () =>
      canvas.getAllByRole('row')[1].querySelector('td')?.textContent;

    // The initial controlled state: created, descending.
    await expect(canvas.getByText('Server sort: created desc')).toBeVisible();
    await expect(
      canvas.getByRole('columnheader', { name: /Created/ })
    ).toHaveAttribute('aria-sort', 'descending');
    await expect(firstRecipient()).toBe('zoya');

    // Clicking Recipient requests recipient ascending from the caller, which
    // re-queries and passes the rows back in that order.
    await userEvent.click(canvas.getByRole('button', { name: /Recipient/ }));
    await waitFor(async () => {
      await expect(
        canvas.getByText('Server sort: recipient asc')
      ).toBeVisible();
    });
    await expect(
      canvas.getByRole('columnheader', { name: /Recipient/ })
    ).toHaveAttribute('aria-sort', 'ascending');
    await expect(
      canvas.getByRole('columnheader', { name: /Created/ })
    ).toHaveAttribute('aria-sort', 'none');
    await expect(firstRecipient()).toBe('amir');

    // A second click requests descending.
    await userEvent.click(canvas.getByRole('button', { name: /Recipient/ }));
    await waitFor(async () => {
      await expect(
        canvas.getByText('Server sort: recipient desc')
      ).toBeVisible();
    });
    await expect(
      canvas.getByRole('columnheader', { name: /Recipient/ })
    ).toHaveAttribute('aria-sort', 'descending');
    await expect(firstRecipient()).toBe('zoya');

    // Columns that opt out of sorting have no sort button.
    await expect(
      canvas.queryByRole('button', { name: /Sender/ })
    ).not.toBeInTheDocument();
  },
};

// A stateful host that owns cursor loading; the table only exposes the slot.
function LoadMoreDemo() {
  const allRows: NotificationRow[] = Array.from({ length: 12 }, (_, i) => ({
    recipient: `user-${String(i).padStart(2, '0')}`,
    sender: 'mobu',
    created: `2026-06-${String(17 - i).padStart(2, '0')} 12:00 UTC`,
    summary: `Notification number ${i}`,
  }));
  const pageSize = 5;
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const data = allRows.slice(0, visibleCount);

  return (
    <DataTable
      columns={columns}
      data={data}
      hasMore={visibleCount < allRows.length}
      onLoadMore={() =>
        setVisibleCount((count) => Math.min(count + pageSize, allRows.length))
      }
    />
  );
}

// A stateful host owning controlled row-selection state, mirroring how the
// notifications inbox wires selection for its bulk "Mark read" action.
function SelectableDemo() {
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const selectedCount = Object.values(rowSelection).filter(Boolean).length;

  return (
    <div>
      <p style={{ marginBottom: 'var(--sqo-space-sm)' }}>
        {selectedCount} selected
      </p>
      <DataTable
        columns={columns}
        data={rows}
        rowSelection={rowSelection}
        onRowSelectionChange={setRowSelection}
      />
    </div>
  );
}

// Interaction test: the leading checkbox column selects individual rows and
// the header checkbox selects/clears all loaded rows.
export const Selectable: Story = {
  render: () => <SelectableDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // No rows selected to start.
    await expect(canvas.getByText('0 selected')).toBeInTheDocument();

    // Toggling a single row updates the controlled selection.
    const rowCheckboxes = canvas.getAllByRole('checkbox', {
      name: /select row/i,
    });
    await userEvent.click(rowCheckboxes[0]);
    await waitFor(async () => {
      await expect(canvas.getByText('1 selected')).toBeInTheDocument();
    });
    await expect(rowCheckboxes[0]).toBeChecked();

    // Select-all toggles every loaded row.
    await userEvent.click(
      canvas.getByRole('checkbox', { name: /select all/i })
    );
    await waitFor(async () => {
      await expect(
        canvas.getByText(`${rows.length} selected`)
      ).toBeInTheDocument();
    });
    for (const checkbox of canvas.getAllByRole('checkbox', {
      name: /select row/i,
    })) {
      await expect(checkbox).toBeChecked();
    }

    // Toggling select-all again clears the selection.
    await userEvent.click(
      canvas.getByRole('checkbox', { name: /select all/i })
    );
    await waitFor(async () => {
      await expect(canvas.getByText('0 selected')).toBeInTheDocument();
    });
  },
};

// Interaction test: the "Load more" slot invokes the caller's handler,
// which appends the next page of rows.
export const LoadMore: Story = {
  name: 'Load more',
  render: () => <LoadMoreDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // 5 body rows + 1 header row to start.
    await expect(canvas.getAllByRole('row')).toHaveLength(6);

    await userEvent.click(canvas.getByRole('button', { name: /load more/i }));

    await waitFor(() => {
      // 10 body rows + 1 header row after one page.
      expect(canvas.getAllByRole('row')).toHaveLength(11);
    });
  },
};

const pagedRows: NotificationRow[] = Array.from({ length: 9 }, (_, i) => ({
  recipient: `user-${String(i).padStart(2, '0')}`,
  sender: 'mobu',
  created: `2026-06-${String(17 - i).padStart(2, '0')} 12:00 UTC`,
  summary: `Notification number ${i}`,
}));

// A per-row action, so keyboard focus has somewhere to go within a row.
const viewColumn: DataTableColumnDef<NotificationRow> = {
  id: 'view',
  header: 'Action',
  enableSorting: false,
  cell: ({ row }) => (
    <Button
      size="sm"
      appearance="outline"
      tone="secondary"
      aria-label={`View ${row.original.recipient}`}
    >
      View
    </Button>
  ),
};

const pagedColumns: DataTableColumnDef<NotificationRow>[] = [
  ...columns,
  viewColumn,
];

// With detail rows, the summary moves out of the columns into the detail row.
const detailRowPagedColumns: DataTableColumnDef<NotificationRow>[] = [
  { accessorKey: 'recipient', header: 'Recipient' },
  { accessorKey: 'sender', header: 'Sender' },
  { accessorKey: 'created', header: 'Created' },
  viewColumn,
];

// A host that loads each page of three after a short delay, as a server
// would, so the pending "Load more" state is observable. `onRequest` hears
// every page request the table makes.
function DelayedLoadMoreDemo({
  withDetailRow,
  onRequest,
}: {
  withDetailRow: boolean;
  onRequest?: () => void;
}) {
  const pageSize = 3;
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const loadMore = () => {
    onRequest?.();
    setIsLoadingMore(true);
    timer.current = setTimeout(() => {
      setVisibleCount((count) => count + pageSize);
      setIsLoadingMore(false);
    }, 300);
  };

  return (
    <DataTable
      columns={withDetailRow ? detailRowPagedColumns : pagedColumns}
      data={pagedRows.slice(0, visibleCount)}
      renderDetailRow={withDetailRow ? (row) => row.summary : undefined}
      hasMore={visibleCount < pagedRows.length}
      isLoadingMore={isLoadingMore}
      onLoadMore={loadMore}
    />
  );
}

// Interaction test: a keyboard user keeps their place through "Load more".
// While a page loads the button keeps focus, pending and ignoring presses;
// while more pages remain it keeps focus after the rows arrive; and when the
// last page arrives, taking the footer with it, focus moves to the first new
// row, so the next Tab reaches that row's action.
const playLoadMoreKeyboard: Story['play'] = async ({ args, canvasElement }) => {
  const canvas = within(canvasElement);
  const loadMore = canvas.getByRole('button', { name: /load more/i });

  loadMore.focus();
  await userEvent.keyboard('{Enter}');

  // Pending: still focused, marked busy and unavailable, and a second press
  // requests nothing.
  await expect(loadMore).toHaveFocus();
  await expect(loadMore).toBeEnabled();
  await expect(loadMore).toHaveAttribute('aria-disabled', 'true');
  await expect(loadMore).toHaveAttribute('aria-busy', 'true');
  await userEvent.keyboard('{Enter}');
  await expect(args.onLoadMore).toHaveBeenCalledTimes(1);

  // More pages remain, so focus stays on "Load more" once the rows arrive.
  await waitFor(() => expect(canvas.getByText('user-05')).toBeVisible());
  await expect(loadMore).not.toHaveAttribute('aria-disabled');
  await expect(loadMore).toHaveFocus();

  // The last page takes the footer with it; focus moves to its first row.
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(canvas.getByText('user-08')).toBeVisible());
  await expect(args.onLoadMore).toHaveBeenCalledTimes(2);
  await expect(
    canvas.queryByRole('button', { name: /load more/i })
  ).not.toBeInTheDocument();
  await expect(canvas.getByText('user-06').closest('tr')).toHaveFocus();

  // The next Tab continues into that row.
  await userEvent.tab();
  await expect(
    canvas.getByRole('button', { name: 'View user-06' })
  ).toHaveFocus();
};

export const LoadMoreKeyboard: Story = {
  name: 'Load more (keyboard)',
  args: { onLoadMore: fn() },
  render: (args) => (
    <DelayedLoadMoreDemo withDetailRow={false} onRequest={args.onLoadMore} />
  ),
  play: playLoadMoreKeyboard,
};

export const LoadMoreKeyboardWithDetailRow: Story = {
  name: 'Load more (keyboard, detail rows)',
  args: { onLoadMore: fn() },
  render: (args) => (
    <DelayedLoadMoreDemo withDetailRow onRequest={args.onLoadMore} />
  ),
  play: playLoadMoreKeyboard,
};
