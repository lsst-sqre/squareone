import {
  mockServiceTokens,
  type SortOrder,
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
