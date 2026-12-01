import { mockServiceTokens } from '@lsst-sqre/gafaelfawr-client';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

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
