import {
  mockServiceTokens,
  type SortOrder,
  type TokenInfo,
  type TokenSort,
} from '@lsst-sqre/gafaelfawr-client';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { listAdminTokens } from '../../lib/mocks/adminTokenListing';
import ServiceTokensTableView from './ServiceTokensTableView';

const meta: Meta<typeof ServiceTokensTableView> = {
  title: 'Components/ServiceTokensTableView',
  component: ServiceTokensTableView,
  parameters: {
    layout: 'padded',
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Every bot user's service tokens, with the key beneath the bot user, sorted
 * scope badges, and the creation and expiration times.
 */
export const Loaded: Story = {
  args: {
    tokens: mockServiceTokens,
    totalCount: mockServiceTokens.length,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // bot-mobu holds two tokens, so it appears on two rows.
    await expect(canvas.getAllByText('bot-mobu')).toHaveLength(2);
    await expect(canvas.getByText('kMobu1nb7XqP2wLr9TsVa0').tagName).toBe(
      'CODE'
    );

    // Scopes are listed as sorted badges.
    const scopes = within(
      canvas.getByRole('list', { name: 'Scopes of kMobu1nb7XqP2wLr9TsVa0' })
    )
      .getAllByRole('listitem')
      .map((item) => item.textContent);
    await expect(scopes).toEqual([
      'exec:notebook',
      'exec:portal',
      'read:image',
      'read:tap',
    ]);

    // Created and Expires, with "Never" for a token that does not expire.
    await expect(canvas.getByText('2026-10-02')).toHaveAttribute(
      'title',
      '2026-10-02 08:15 UTC'
    );
    await expect(canvas.getAllByText('Never').length).toBeGreaterThan(0);

    // No header is a sort control.
    for (const header of canvas.getAllByRole('columnheader')) {
      await expect(within(header).queryByRole('button')).toBeNull();
    }

    await expect(canvas.getByText('Showing 8 of 8 tokens')).toBeInTheDocument();
    await expect(
      canvas.queryByRole('button', { name: /load more/i })
    ).toBeNull();
  },
};

/**
 * More tokens exist than are loaded: "Load more" asks the caller for the next
 * page, and the count shows how many of the total are on screen.
 */
export const WithLoadMore: Story = {
  name: 'With load more',
  args: {
    tokens: mockServiceTokens.slice(0, 3),
    totalCount: 53,
    hasMore: true,
    onLoadMore: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.getByText('Showing 3 of 53 tokens')
    ).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: /load more/i }));
    await expect(args.onLoadMore).toHaveBeenCalledTimes(1);
  },
};

/**
 * Stands in for the page: holds the sort the headers ask for and re-sorts the
 * fixtures the way Gafaelfawr would (the dev mock's listing), so the rows
 * follow each header click.
 */
function ServerSortedDemo() {
  const [{ sort, order }, setSorting] = useState<{
    sort: TokenSort;
    order: SortOrder;
  }>({ sort: 'username', order: 'asc' });
  const { tokens, totalCount } = listAdminTokens(mockServiceTokens, {
    sort,
    order,
  });

  return (
    <ServiceTokensTableView
      tokens={tokens}
      totalCount={totalCount}
      sort={sort}
      order={order}
      onSortChange={(nextSort, nextOrder) =>
        setSorting({ sort: nextSort, order: nextOrder })
      }
    />
  );
}

/**
 * The "Bot user" and "Created" headers sort the whole listing on the server:
 * an inactive header sorts by its column ascending, and the active header
 * flips the order. "Scopes" and "Expires" are not sortable.
 */
export const ServerSorted: Story = {
  name: 'Server-sorted',
  render: () => <ServerSortedDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const header = (name: string) =>
      canvas.getByRole('columnheader', { name: new RegExp(`^${name}`) });
    const sortButton = (name: string) =>
      within(header(name)).getByRole('button', { name: new RegExp(name) });
    const firstRow = () => canvas.getAllByRole('row')[1];
    const firstUsername = () =>
      within(firstRow()).getAllByText(/^bot-/)[0].textContent;
    const firstKey = () => firstRow().querySelector('code')?.textContent;

    // The default: bot username, A–Z.
    await expect(header('Bot user')).toHaveAttribute('aria-sort', 'ascending');
    await expect(header('Created')).toHaveAttribute('aria-sort', 'none');
    await expect(firstUsername()).toBe('bot-mobu');
    await expect(within(header('Scopes')).queryByRole('button')).toBeNull();
    await expect(within(header('Expires')).queryByRole('button')).toBeNull();

    // Created, oldest first: the longest-standing token surfaces at the top.
    await userEvent.click(sortButton('Created'));
    await waitFor(() =>
      expect(header('Created')).toHaveAttribute('aria-sort', 'ascending')
    );
    await expect(header('Bot user')).toHaveAttribute('aria-sort', 'none');
    await expect(firstKey()).toBe('Sq5Rb1Ot9Kv4Ne7Ji2Ac6h');

    // Clicking it again: newest first.
    await userEvent.click(sortButton('Created'));
    await waitFor(() =>
      expect(header('Created')).toHaveAttribute('aria-sort', 'descending')
    );
    await expect(firstKey()).toBe('kMobu1nb7XqP2wLr9TsVa0');

    // Back to bot username A–Z, then Z–A.
    await userEvent.click(sortButton('Bot user'));
    await waitFor(() =>
      expect(header('Bot user')).toHaveAttribute('aria-sort', 'ascending')
    );
    await expect(firstUsername()).toBe('bot-mobu');
    await userEvent.click(sortButton('Bot user'));
    await waitFor(() =>
      expect(header('Bot user')).toHaveAttribute('aria-sort', 'descending')
    );
    await expect(firstUsername()).toBe('bot-vo-cutouts');
  },
};

/**
 * While the page loads a new sort or filters, the previous listing's rows stay
 * on screen as placeholders instead of giving way to a loading message: the
 * table is marked busy with its rows dimmed, "Load more" is pending (ignoring
 * presses, but keeping keyboard focus), and each row's Delete is disabled
 * until the new rows arrive. The sort headers stay usable, so a header that
 * was just activated keeps keyboard focus.
 */
export const LoadingNewListing: Story = {
  name: 'Loading a new listing',
  args: {
    tokens: mockServiceTokens,
    totalCount: 53,
    hasMore: true,
    onLoadMore: fn(),
    sort: 'username',
    order: 'asc',
    onSortChange: fn(),
    onDeleteToken: fn(async () => {}),
    isPlaceholderData: true,
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const table = canvas.getByRole('table', { name: 'Service tokens' });

    await expect(table.closest('[aria-busy]')).toHaveAttribute(
      'aria-busy',
      'true'
    );
    await expect(
      canvas.getByText('Showing 8 of 53 tokens')
    ).toBeInTheDocument();
    // "Load more" is pending, which keeps it focusable; Delete is disabled.
    await expect(
      canvas.getByRole('button', { name: /load more/i })
    ).toHaveAttribute('aria-disabled', 'true');
    for (const button of canvas.getAllByRole('button', {
      name: /^Delete token/,
    })) {
      await expect(button).toBeDisabled();
    }

    // The headers still sort.
    await userEvent.click(canvas.getByRole('button', { name: /^Created/ }));
    await expect(args.onSortChange).toHaveBeenCalledWith('created', 'asc');
  },
};

/**
 * Leaving an empty listing (a filter that matched nothing, say): the previous
 * listing has no rows to stand in, so the busy table's body says the new
 * listing is loading, not the empty-listing message, which would speak for the
 * new listing before it arrives.
 */
export const LoadingAfterEmptyListing: Story = {
  name: 'Loading a new listing after an empty one',
  args: {
    tokens: [],
    totalCount: 0,
    sort: 'username',
    order: 'asc',
    onSortChange: fn(),
    emptyContent: 'No service tokens match your filters.',
    isPlaceholderData: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const table = canvas.getByRole('table', { name: 'Service tokens' });

    await expect(table.closest('[aria-busy]')).toHaveAttribute(
      'aria-busy',
      'true'
    );
    await expect(
      within(table).getByText('Loading service tokens…')
    ).toBeInTheDocument();
    await expect(
      canvas.queryByText('No service tokens match your filters.')
    ).toBeNull();
  },
};

/**
 * While the page refetches the same listing in the background (after a
 * delete, say), the rows stay as they are, neither dimmed nor busy. Each row's
 * Delete is unavailable (`aria-disabled`, opening no confirmation) and "Load
 * more" ignores clicks until the refetch lands, so nobody acts on rows that
 * may be stale. Both stay enabled, so a focused one keeps keyboard focus.
 */
export const RefetchingListing: Story = {
  name: 'Refetching the listing',
  args: {
    tokens: mockServiceTokens,
    totalCount: 53,
    hasMore: true,
    onLoadMore: fn(),
    sort: 'username',
    order: 'asc',
    onSortChange: fn(),
    onDeleteToken: fn(async () => {}),
    isRefetching: true,
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const table = canvas.getByRole('table', { name: 'Service tokens' });

    await expect(table.closest('[aria-busy]')).toHaveAttribute(
      'aria-busy',
      'false'
    );
    const loadMore = canvas.getByRole('button', { name: /load more/i });
    await expect(loadMore).toBeEnabled();
    await userEvent.click(loadMore);
    await expect(args.onLoadMore).not.toHaveBeenCalled();

    const deleteButtons = canvas.getAllByRole('button', {
      name: /^Delete token/,
    });
    for (const button of deleteButtons) {
      await expect(button).toBeEnabled();
      await expect(button).toHaveAttribute('aria-disabled', 'true');
    }
    await userEvent.click(deleteButtons[0]);
    await expect(
      within(document.body).queryByRole('dialog')
    ).not.toBeInTheDocument();
  },
};

/** The token the deletion stories delete: bot-times-square's. */
const deletedToken = mockServiceTokens[1];

/** The row holding a token's key. */
function rowFor(canvas: ReturnType<typeof within>, token: TokenInfo) {
  const row = canvas.getByText(token.token).closest('tr');
  if (!row) throw new Error(`No row for token ${token.token}`);
  return row;
}

/** A row's own Delete button. */
function deleteButtonFor(canvas: ReturnType<typeof within>, token: TokenInfo) {
  return within(rowFor(canvas, token)).getByRole('button', {
    name: `Delete token ${token.token} of ${token.username}`,
  });
}

/**
 * Choose a row's Delete action from the keyboard, as a keyboard user would,
 * opening the confirmation dialog.
 */
async function chooseDelete(
  canvas: ReturnType<typeof within>,
  token: TokenInfo
) {
  deleteButtonFor(canvas, token).focus();
  await userEvent.keyboard('{Enter}');
}

/**
 * Stands in for the page: reports each confirmed delete to `onDeleteToken`,
 * then drops the token from the rows and the count, as the page's refreshed
 * listing would.
 */
function DeletableDemo({
  initialTokens = mockServiceTokens,
  onDeleteToken,
}: {
  initialTokens?: TokenInfo[];
  onDeleteToken?: (token: TokenInfo) => Promise<void>;
}) {
  const [tokens, setTokens] = useState(initialTokens);

  return (
    <ServiceTokensTableView
      tokens={tokens}
      totalCount={tokens.length}
      onDeleteToken={async (token) => {
        await onDeleteToken?.(token);
        setTokens((current) => current.filter((t) => t.token !== token.token));
      }}
    />
  );
}

/**
 * Each row ends in a Delete action. Choosing it asks for confirmation, naming
 * the bot user and token key; confirming deletes the token, and the row and
 * count update once the caller refreshes the list. Keyboard focus then moves
 * to the Delete button of the row that took the deleted row's place, rather
 * than dropping to the top of the page.
 */
export const DeleteToken: Story = {
  name: 'Delete a token',
  args: {
    onDeleteToken: fn(async () => {}),
  },
  render: (args) => <DeletableDemo onDeleteToken={args.onDeleteToken} />,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const nextToken = mockServiceTokens[2];

    await expect(canvas.getByText('Showing 8 of 8 tokens')).toBeInTheDocument();
    await chooseDelete(canvas, deletedToken);

    const dialog = await body.findByRole('dialog');
    await expect(dialog).toHaveAccessibleDescription(
      `Any applications using token ${deletedToken.token} of ${deletedToken.username} will stop working until you provide a new token. This action cannot be undone.`
    );
    await expect(args.onDeleteToken).not.toHaveBeenCalled();

    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Delete token' })
    );
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
    await expect(args.onDeleteToken).toHaveBeenCalledWith(deletedToken);
    await expect(canvas.queryByText(deletedToken.token)).toBeNull();
    await expect(canvas.getByText('Showing 7 of 7 tokens')).toBeInTheDocument();
    await waitFor(() =>
      expect(deleteButtonFor(canvas, nextToken)).toHaveFocus()
    );
  },
};

/**
 * Deleting the only token leaves the table empty, so keyboard focus moves to
 * the empty-table message.
 */
export const DeleteOnlyToken: Story = {
  name: 'Delete the only token',
  args: {
    onDeleteToken: fn(async () => {}),
  },
  render: (args) => (
    <DeletableDemo
      initialTokens={[deletedToken]}
      onDeleteToken={args.onDeleteToken}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);

    await chooseDelete(canvas, deletedToken);
    const dialog = await body.findByRole('dialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Delete token' })
    );

    const empty = await canvas.findByText('No service tokens exist.');
    await waitFor(() => expect(empty).toHaveFocus());
  },
};

/**
 * Cancelling the confirmation deletes nothing, and keyboard focus returns to
 * the row's Delete button.
 */
export const DeleteCancelled: Story = {
  name: 'Delete cancelled',
  args: {
    tokens: mockServiceTokens,
    totalCount: mockServiceTokens.length,
    onDeleteToken: fn(async () => {}),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);

    await chooseDelete(canvas, deletedToken);
    const dialog = await body.findByRole('dialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancel' })
    );

    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
    await expect(args.onDeleteToken).not.toHaveBeenCalled();
    await expect(rowFor(canvas, deletedToken)).toBeInTheDocument();
    await waitFor(() =>
      expect(deleteButtonFor(canvas, deletedToken)).toHaveFocus()
    );
  },
};

/**
 * Stands in for the page with a delete that always fails: holds the sort the
 * headers ask for and re-sorts the fixtures the way Gafaelfawr would.
 */
function FailingDeleteDemo({
  onDeleteToken,
}: {
  onDeleteToken: (token: TokenInfo) => Promise<void>;
}) {
  const [{ sort, order }, setSorting] = useState<{
    sort: TokenSort;
    order: SortOrder;
  }>({ sort: 'username', order: 'asc' });
  const { tokens, totalCount } = listAdminTokens(mockServiceTokens, {
    sort,
    order,
  });

  return (
    <ServiceTokensTableView
      tokens={tokens}
      totalCount={totalCount}
      sort={sort}
      order={order}
      onSortChange={(nextSort, nextOrder) =>
        setSorting({ sort: nextSort, order: nextOrder })
      }
      onDeleteToken={onDeleteToken}
    />
  );
}

/**
 * A delete that fails (here Gafaelfawr refuses it) shows why above the table
 * and leaves the row in place, with keyboard focus back on its Delete button.
 * The message has a Dismiss button, and goes away by itself when the sort or
 * filters change or its token is no longer listed.
 */
export const DeleteFailed: Story = {
  name: 'Delete failed',
  args: {
    onDeleteToken: fn(async () => {
      throw new Error('Permission denied');
    }),
  },
  render: (args) => (
    <FailingDeleteDemo onDeleteToken={args.onDeleteToken ?? (async () => {})} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const failDelete = async () => {
      await chooseDelete(canvas, deletedToken);
      const dialog = await body.findByRole('dialog');
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Delete token' })
      );
      await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
    };

    await failDelete();
    await expect(await canvas.findByRole('alert')).toHaveTextContent(
      `Could not delete token ${deletedToken.token} of ${deletedToken.username}: Permission denied`
    );
    await expect(rowFor(canvas, deletedToken)).toBeInTheDocument();
    await expect(canvas.getByText('Showing 8 of 8 tokens')).toBeInTheDocument();
    await waitFor(() =>
      expect(deleteButtonFor(canvas, deletedToken)).toHaveFocus()
    );

    // Dismissing the message keeps focus on the row's Delete button.
    await userEvent.click(canvas.getByRole('button', { name: 'Dismiss' }));
    await expect(canvas.queryByRole('alert')).toBeNull();
    await expect(deleteButtonFor(canvas, deletedToken)).toHaveFocus();

    // A new sort is a new listing, which the message no longer describes.
    await failDelete();
    await expect(await canvas.findByRole('alert')).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: /^Created/ }));
    await waitFor(() => expect(canvas.queryByRole('alert')).toBeNull());
  },
};

/** No service tokens at all. */
export const Empty: Story = {
  args: {
    tokens: [],
    totalCount: 0,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.getByText('No service tokens exist.')
    ).toBeInTheDocument();
    await expect(canvas.queryByText(/^showing/i)).toBeNull();
  },
};

/**
 * The loaded table under the dark toolbar theme, so its adaptive colours stay
 * visually checkable.
 */
export const Dark: Story = {
  // Pins the theme global to dark, which in docs mode would flip the shared
  // <html data-theme> for every story on the page; keep it out of autodocs.
  tags: ['!autodocs'],
  args: {
    tokens: mockServiceTokens,
    totalCount: mockServiceTokens.length,
  },
  globals: {
    theme: 'dark',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByText('Showing 8 of 8 tokens')).toBeInTheDocument();
  },
};
