import {
  mockServiceTokens,
  type TokenInfo,
} from '@lsst-sqre/gafaelfawr-client';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import ServiceTokensTableView from './ServiceTokensTableView';

/** The first fixture: bot-mobu, four scopes, an expiration a year out. */
const mobuToken = mockServiceTokens[0];

/** A fixture with no expiration. */
const timesSquareToken = mockServiceTokens[1];

/** The table row holding a token's key. */
function rowFor(token: TokenInfo): HTMLElement {
  const row = screen.getByText(token.token).closest('tr');
  if (!row) throw new Error(`No row for token ${token.token}`);
  return row;
}

/** The row's own Delete button. */
function deleteButtonFor(token: TokenInfo): HTMLElement {
  return within(rowFor(token)).getByRole('button', { name: /^Delete/ });
}

describe('ServiceTokensTableView', () => {
  it('shows each token under its bot user, with the key in monospace', () => {
    render(<ServiceTokensTableView tokens={[mobuToken]} totalCount={1} />);

    const row = rowFor(mobuToken);
    expect(within(row).getByText('bot-mobu')).toBeInTheDocument();
    expect(within(row).getByText(mobuToken.token).tagName).toBe('CODE');
  });

  it('lists the scopes as badges in sorted order', () => {
    const token: TokenInfo = {
      ...mobuToken,
      scopes: ['read:tap', 'exec:notebook', 'admin:token'],
    };
    render(<ServiceTokensTableView tokens={[token]} totalCount={1} />);

    const scopes = within(screen.getByRole('list', { name: /scopes/i }))
      .getAllByRole('listitem')
      .map((item) => item.textContent);
    expect(scopes).toEqual(['admin:token', 'exec:notebook', 'read:tap']);
  });

  it('shows the creation and expiration dates, with the UTC time on hover', () => {
    render(<ServiceTokensTableView tokens={[mobuToken]} totalCount={1} />);

    const row = rowFor(mobuToken);
    const created = within(row).getByText('2026-10-02');
    expect(created.tagName).toBe('TIME');
    expect(created).toHaveAttribute('dateTime', '2026-10-02T08:15:00.000Z');
    expect(created).toHaveAttribute('title', '2026-10-02 08:15 UTC');
    const expires = within(row).getByText('2027-10-02');
    expect(expires).toHaveAttribute('title', '2027-10-02 08:15 UTC');
  });

  it('shows "Never" for a token without an expiration', () => {
    // The live endpoint omits unset fields entirely rather than sending null.
    const { expires: _expires, ...withoutExpires } = mobuToken;
    render(
      <ServiceTokensTableView
        tokens={[timesSquareToken, withoutExpires]}
        totalCount={2}
      />
    );

    expect(
      within(rowFor(timesSquareToken)).getByText('Never')
    ).toBeInTheDocument();
    expect(
      within(rowFor(withoutExpires)).getByText('Never')
    ).toBeInTheDocument();
  });

  it('labels the columns and, without a sort handler, keeps every header unsortable', () => {
    render(
      <ServiceTokensTableView tokens={mockServiceTokens} totalCount={8} />
    );

    const headers = screen
      .getAllByRole('columnheader')
      .map((header) => header.textContent);
    expect(headers).toEqual(['Bot user', 'Scopes', 'Created', 'Expires']);
    // Without a server to re-sort, a header sort would only reorder the loaded
    // page, so no header offers one.
    for (const header of screen.getAllByRole('columnheader')) {
      expect(within(header).queryByRole('button')).not.toBeInTheDocument();
    }
  });

  it('keeps the rows in the order they were given', () => {
    render(
      <ServiceTokensTableView tokens={mockServiceTokens} totalCount={8} />
    );

    const keys = screen
      .getAllByRole('row')
      .slice(1)
      .map((row) => row.querySelector('code')?.textContent);
    expect(keys).toEqual(mockServiceTokens.map((token) => token.token));
  });

  it('does not link a token to a details page', () => {
    render(
      <ServiceTokensTableView tokens={mockServiceTokens} totalCount={8} />
    );

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('shows how many of the matching tokens are loaded', () => {
    render(
      <ServiceTokensTableView
        tokens={mockServiceTokens.slice(0, 3)}
        totalCount={53}
      />
    );

    expect(screen.getByText('Showing 3 of 53 tokens')).toBeInTheDocument();
  });

  it('counts a lone token in the singular', () => {
    render(<ServiceTokensTableView tokens={[mobuToken]} totalCount={1} />);

    expect(screen.getByText('Showing 1 of 1 token')).toBeInTheDocument();
  });

  it('offers "Load more" while more tokens are available', async () => {
    const user = userEvent.setup();
    const onLoadMore = vi.fn();
    render(
      <ServiceTokensTableView
        tokens={mockServiceTokens.slice(0, 3)}
        totalCount={53}
        hasMore
        onLoadMore={onLoadMore}
      />
    );

    await user.click(screen.getByRole('button', { name: /load more/i }));
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('hides "Load more" once every token is shown', () => {
    render(
      <ServiceTokensTableView
        tokens={mockServiceTokens}
        totalCount={8}
        hasMore={false}
        onLoadMore={vi.fn()}
      />
    );

    expect(
      screen.queryByRole('button', { name: /load more/i })
    ).not.toBeInTheDocument();
  });

  it('says so when there are no service tokens', () => {
    render(<ServiceTokensTableView tokens={[]} totalCount={0} />);

    expect(screen.getByText('No service tokens exist.')).toBeInTheDocument();
    expect(screen.queryByText(/^showing/i)).not.toBeInTheDocument();
  });
});

describe('ServiceTokensTableView server-side sorting', () => {
  /** The column header cell labelled `name`. */
  function header(name: string): HTMLElement {
    return screen.getByRole('columnheader', { name: new RegExp(`^${name}`) });
  }

  it('makes only the Bot user and Created headers sortable', () => {
    render(
      <ServiceTokensTableView
        tokens={mockServiceTokens}
        totalCount={8}
        sort="username"
        order="asc"
        onSortChange={vi.fn()}
      />
    );

    expect(
      within(header('Bot user')).getByRole('button', { name: /bot user/i })
    ).toBeInTheDocument();
    expect(
      within(header('Created')).getByRole('button', { name: /created/i })
    ).toBeInTheDocument();
    expect(within(header('Scopes')).queryByRole('button')).toBeNull();
    expect(within(header('Expires')).queryByRole('button')).toBeNull();
  });

  it.each([
    ['username', 'asc', 'Bot user', 'ascending'],
    ['username', 'desc', 'Bot user', 'descending'],
    ['created', 'asc', 'Created', 'ascending'],
    ['created', 'desc', 'Created', 'descending'],
  ] as const)(
    'marks the %s %s sort on its header',
    (sort, order, active, ariaSort) => {
      render(
        <ServiceTokensTableView
          tokens={mockServiceTokens}
          totalCount={8}
          sort={sort}
          order={order}
          onSortChange={vi.fn()}
        />
      );

      expect(header(active)).toHaveAttribute('aria-sort', ariaSort);
      const inactive = active === 'Bot user' ? 'Created' : 'Bot user';
      expect(header(inactive)).toHaveAttribute('aria-sort', 'none');
    }
  );

  it.each([
    ['username', 'asc', 'Created', 'created'],
    ['username', 'desc', 'Created', 'created'],
    ['created', 'asc', 'Bot user', 'username'],
    ['created', 'desc', 'Bot user', 'username'],
  ] as const)(
    'from %s %s, clicking %s sorts by it ascending',
    async (sort, order, clicked, requested) => {
      const user = userEvent.setup();
      const onSortChange = vi.fn();
      render(
        <ServiceTokensTableView
          tokens={mockServiceTokens}
          totalCount={8}
          sort={sort}
          order={order}
          onSortChange={onSortChange}
        />
      );

      await user.click(
        within(header(clicked)).getByRole('button', {
          name: new RegExp(clicked, 'i'),
        })
      );

      expect(onSortChange).toHaveBeenCalledTimes(1);
      expect(onSortChange).toHaveBeenCalledWith(requested, 'asc');
    }
  );

  // The table's own cycle would drop back to "unsorted" after the second
  // direction (and starts the numeric Created column descending); the listing
  // is always sorted, so a click on the active header only ever flips it.
  it.each([
    ['username', 'asc', 'Bot user', 'desc'],
    ['username', 'desc', 'Bot user', 'asc'],
    ['created', 'asc', 'Created', 'desc'],
    ['created', 'desc', 'Created', 'asc'],
  ] as const)(
    'from %s %s, clicking %s flips the order',
    async (sort, order, clicked, flipped) => {
      const user = userEvent.setup();
      const onSortChange = vi.fn();
      render(
        <ServiceTokensTableView
          tokens={mockServiceTokens}
          totalCount={8}
          sort={sort}
          order={order}
          onSortChange={onSortChange}
        />
      );

      await user.click(
        within(header(clicked)).getByRole('button', {
          name: new RegExp(clicked, 'i'),
        })
      );

      expect(onSortChange).toHaveBeenCalledTimes(1);
      expect(onSortChange).toHaveBeenCalledWith(sort, flipped);
    }
  );

  it('treats a shift-click like a plain click', async () => {
    const user = userEvent.setup();
    const onSortChange = vi.fn();
    render(
      <ServiceTokensTableView
        tokens={mockServiceTokens}
        totalCount={8}
        sort="username"
        order="asc"
        onSortChange={onSortChange}
      />
    );

    await user.keyboard('{Shift>}');
    await user.click(
      within(header('Created')).getByRole('button', { name: /created/i })
    );
    await user.keyboard('{/Shift}');

    expect(onSortChange).toHaveBeenCalledWith('created', 'asc');
  });

  it('keeps the rows in the order given whatever the sort', () => {
    // Gafaelfawr sorted these; the table must not re-sort the loaded page.
    render(
      <ServiceTokensTableView
        tokens={mockServiceTokens}
        totalCount={8}
        sort="created"
        order="asc"
        onSortChange={vi.fn()}
      />
    );

    const keys = screen
      .getAllByRole('row')
      .slice(1)
      .map((row) => row.querySelector('code')?.textContent);
    expect(keys).toEqual(mockServiceTokens.map((token) => token.token));
  });
});

describe('ServiceTokensTableView placeholder rows', () => {
  /** The element reporting whether the listing is busy: the table's container. */
  function listing(): HTMLElement | null {
    return screen
      .getByRole('table', { name: 'Service tokens' })
      .closest('[aria-busy]');
  }

  it('keeps the rows on screen, marked busy, while they are placeholders', () => {
    render(
      <ServiceTokensTableView
        tokens={mockServiceTokens}
        totalCount={8}
        isPlaceholderData
      />
    );

    expect(listing()).toHaveAttribute('aria-busy', 'true');
    expect(rowFor(mobuToken)).toBeInTheDocument();
    expect(screen.getByText('Showing 8 of 8 tokens')).toBeInTheDocument();
  });

  it('says the new listing is loading, not that it is empty, over no placeholder rows', () => {
    // The previous listing was empty, which says nothing about the new one.
    render(
      <ServiceTokensTableView
        tokens={[]}
        totalCount={0}
        emptyContent="No service tokens match your filters."
        isPlaceholderData
      />
    );

    const table = screen.getByRole('table', { name: 'Service tokens' });
    expect(within(table).getByText('Loading service tokens…')).toBeVisible();
    expect(
      screen.queryByText('No service tokens match your filters.')
    ).not.toBeInTheDocument();
    expect(listing()).toHaveAttribute('aria-busy', 'true');
  });

  it('is not busy once the rows are current', () => {
    render(
      <ServiceTokensTableView tokens={mockServiceTokens} totalCount={8} />
    );

    expect(listing()).toHaveAttribute('aria-busy', 'false');
  });

  it('shows "Load more" pending, ignoring it, while the rows are placeholders', async () => {
    const user = userEvent.setup();
    const onLoadMore = vi.fn();
    render(
      <ServiceTokensTableView
        tokens={mockServiceTokens.slice(0, 3)}
        totalCount={53}
        hasMore
        onLoadMore={onLoadMore}
        isPlaceholderData
      />
    );

    // Pending (aria-disabled), not natively disabled, so it keeps focus.
    const loadMore = screen.getByRole('button', { name: /load more/i });
    expect(loadMore).toHaveAttribute('aria-disabled', 'true');
    expect(loadMore).toHaveAttribute('aria-busy', 'true');
    await user.click(loadMore);
    expect(onLoadMore).not.toHaveBeenCalled();
  });

  it("disables each row's Delete while the rows are placeholders", () => {
    render(
      <ServiceTokensTableView
        tokens={mockServiceTokens}
        totalCount={8}
        onDeleteToken={vi.fn()}
        isPlaceholderData
      />
    );

    for (const token of mockServiceTokens) {
      expect(
        within(rowFor(token)).getByRole('button', { name: /^Delete/ })
      ).toBeDisabled();
    }
  });

  it('keeps the sort headers usable while the rows are placeholders', async () => {
    // A disabled button would drop keyboard focus from the header just used.
    const user = userEvent.setup();
    const onSortChange = vi.fn();
    render(
      <ServiceTokensTableView
        tokens={mockServiceTokens}
        totalCount={8}
        sort="created"
        order="asc"
        onSortChange={onSortChange}
        isPlaceholderData
      />
    );

    const created = screen.getByRole('button', { name: /^Created/ });
    expect(created).toBeEnabled();
    await user.click(created);
    expect(onSortChange).toHaveBeenCalledWith('created', 'desc');
  });
});

describe('ServiceTokensTableView background refetch', () => {
  it('keeps the rows as they are, not busy, while they refetch', () => {
    render(
      <ServiceTokensTableView
        tokens={mockServiceTokens}
        totalCount={8}
        onDeleteToken={vi.fn()}
        isRefetching
      />
    );

    expect(
      screen
        .getByRole('table', { name: 'Service tokens' })
        .closest('[aria-busy]')
    ).toHaveAttribute('aria-busy', 'false');
    expect(screen.getByText('Showing 8 of 8 tokens')).toBeInTheDocument();
  });

  it("makes each row's Delete unavailable, opening no confirmation, while the rows refetch", async () => {
    const user = userEvent.setup();
    render(
      <ServiceTokensTableView
        tokens={mockServiceTokens}
        totalCount={8}
        onDeleteToken={vi.fn()}
        isRefetching
      />
    );

    for (const token of mockServiceTokens) {
      expect(deleteButtonFor(token)).toHaveAttribute('aria-disabled', 'true');
    }
    await user.click(deleteButtonFor(timesSquareToken));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps keyboard focus on a Delete that becomes unavailable, and offers it again after', async () => {
    const user = userEvent.setup();
    const props = {
      tokens: mockServiceTokens,
      totalCount: 8,
      onDeleteToken: vi.fn(),
    };
    const { rerender } = render(<ServiceTokensTableView {...props} />);
    deleteButtonFor(timesSquareToken).focus();

    rerender(<ServiceTokensTableView {...props} isRefetching />);

    // A disabled button would lose focus; an unavailable one keeps it.
    expect(deleteButtonFor(timesSquareToken)).toHaveFocus();
    expect(deleteButtonFor(timesSquareToken)).toBeEnabled();
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(<ServiceTokensTableView {...props} />);

    expect(deleteButtonFor(timesSquareToken)).not.toHaveAttribute(
      'aria-disabled'
    );
    await user.keyboard('{Enter}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('ignores "Load more", keeping it focusable, while the rows refetch', async () => {
    const user = userEvent.setup();
    const onLoadMore = vi.fn();
    render(
      <ServiceTokensTableView
        tokens={mockServiceTokens.slice(0, 3)}
        totalCount={53}
        hasMore
        onLoadMore={onLoadMore}
        isRefetching
      />
    );

    const loadMore = screen.getByRole('button', { name: /load more/i });
    expect(loadMore).toBeEnabled();
    await user.click(loadMore);
    expect(onLoadMore).not.toHaveBeenCalled();
  });
});

describe('ServiceTokensTableView deletion', () => {
  /** A delete handler that has not settled yet, and the means to settle it. */
  function pendingDelete() {
    let resolve: () => void = () => {};
    let reject: (error: Error) => void = () => {};
    const onDeleteToken = vi.fn(
      () =>
        new Promise<void>((res, rej) => {
          resolve = res;
          reject = rej;
        })
    );
    return {
      onDeleteToken,
      resolve: () => resolve(),
      reject: (error: Error) => reject(error),
    };
  }

  it('gives each row a Delete action naming its token and bot user', () => {
    render(
      <ServiceTokensTableView
        tokens={mockServiceTokens}
        totalCount={8}
        onDeleteToken={vi.fn()}
      />
    );

    for (const token of mockServiceTokens) {
      expect(deleteButtonFor(token)).toHaveAccessibleName(
        `Delete token ${token.token} of ${token.username}`
      );
    }
    // The action column is labelled for assistive technology.
    expect(
      screen.getAllByRole('columnheader').map((header) => header.textContent)
    ).toEqual(['Bot user', 'Scopes', 'Created', 'Expires', 'Actions']);
  });

  it('offers no Delete action without a delete handler', () => {
    render(
      <ServiceTokensTableView tokens={mockServiceTokens} totalCount={8} />
    );

    expect(
      screen.queryByRole('button', { name: /delete/i })
    ).not.toBeInTheDocument();
  });

  it('asks for confirmation naming the bot user and token key', async () => {
    const user = userEvent.setup();
    const onDeleteToken = vi.fn();
    render(
      <ServiceTokensTableView
        tokens={mockServiceTokens}
        totalCount={8}
        onDeleteToken={onDeleteToken}
      />
    );

    await user.click(deleteButtonFor(timesSquareToken));

    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(
      new RegExp(
        `token ${timesSquareToken.token} of ${timesSquareToken.username}`
      )
    );
    expect(onDeleteToken).not.toHaveBeenCalled();
  });

  it("deletes the row's token on confirmation, then closes the dialog", async () => {
    const user = userEvent.setup();
    const onDeleteToken = vi.fn().mockResolvedValue(undefined);
    render(
      <ServiceTokensTableView
        tokens={mockServiceTokens}
        totalCount={8}
        onDeleteToken={onDeleteToken}
      />
    );

    await user.click(deleteButtonFor(timesSquareToken));
    await user.click(screen.getByRole('button', { name: 'Delete token' }));

    expect(onDeleteToken).toHaveBeenCalledTimes(1);
    expect(onDeleteToken).toHaveBeenCalledWith(timesSquareToken);
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
  });

  it('changes nothing when the confirmation is cancelled', async () => {
    const user = userEvent.setup();
    const onDeleteToken = vi.fn();
    render(
      <ServiceTokensTableView
        tokens={mockServiceTokens}
        totalCount={8}
        onDeleteToken={onDeleteToken}
      />
    );

    await user.click(deleteButtonFor(timesSquareToken));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
    expect(onDeleteToken).not.toHaveBeenCalled();
    expect(rowFor(timesSquareToken)).toBeInTheDocument();
  });

  it('holds the dialog open, its buttons disabled, while the delete runs', async () => {
    const user = userEvent.setup();
    const { onDeleteToken, resolve } = pendingDelete();
    render(
      <ServiceTokensTableView
        tokens={mockServiceTokens}
        totalCount={8}
        onDeleteToken={onDeleteToken}
      />
    );

    await user.click(deleteButtonFor(timesSquareToken));
    await user.click(screen.getByRole('button', { name: 'Delete token' }));

    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByRole('button', { name: 'Cancel' })
    ).toBeDisabled();

    resolve();
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
  });

  it('shows why a delete failed and leaves the row in place', async () => {
    const user = userEvent.setup();
    const onDeleteToken = vi
      .fn()
      .mockRejectedValue(new Error('Permission denied'));
    render(
      <ServiceTokensTableView
        tokens={mockServiceTokens}
        totalCount={8}
        onDeleteToken={onDeleteToken}
      />
    );

    await user.click(deleteButtonFor(timesSquareToken));
    await user.click(screen.getByRole('button', { name: 'Delete token' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(timesSquareToken.token);
    expect(alert).toHaveTextContent(timesSquareToken.username);
    expect(alert).toHaveTextContent('Permission denied');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(rowFor(timesSquareToken)).toBeInTheDocument();
    expect(screen.getByText('Showing 8 of 8 tokens')).toBeInTheDocument();
  });

  it('clears an earlier failure once a later delete succeeds', async () => {
    const user = userEvent.setup();
    const onDeleteToken = vi
      .fn()
      .mockRejectedValueOnce(new Error('Permission denied'))
      .mockResolvedValueOnce(undefined);
    render(
      <ServiceTokensTableView
        tokens={mockServiceTokens}
        totalCount={8}
        onDeleteToken={onDeleteToken}
      />
    );

    await user.click(deleteButtonFor(timesSquareToken));
    await user.click(screen.getByRole('button', { name: 'Delete token' }));
    await screen.findByRole('alert');

    await user.click(deleteButtonFor(mobuToken));
    await user.click(screen.getByRole('button', { name: 'Delete token' }));

    await waitFor(() =>
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    );
    expect(onDeleteToken).toHaveBeenLastCalledWith(mobuToken);
  });
});

/**
 * Stands in for the page: drops each deleted token from the rows before the
 * delete resolves, as the page's refreshed listing does.
 */
function DeletableTable({ initialTokens }: { initialTokens: TokenInfo[] }) {
  const [tokens, setTokens] = React.useState(initialTokens);
  return (
    <ServiceTokensTableView
      tokens={tokens}
      totalCount={tokens.length}
      onDeleteToken={async (token) => {
        setTokens((current) => current.filter((t) => t.token !== token.token));
      }}
    />
  );
}

/** Open a row's confirmation from the keyboard, as a keyboard user would. */
async function chooseDeleteWithKeyboard(user: UserEvent, token: TokenInfo) {
  deleteButtonFor(token).focus();
  await user.keyboard('{Enter}');
  await screen.findByRole('dialog');
}

describe('ServiceTokensTableView focus after the confirmation closes', () => {
  it("returns focus to the row's Delete button when the confirmation is cancelled", async () => {
    const user = userEvent.setup();
    render(
      <ServiceTokensTableView
        tokens={mockServiceTokens}
        totalCount={8}
        onDeleteToken={vi.fn()}
      />
    );

    await chooseDeleteWithKeyboard(user, timesSquareToken);
    await user.keyboard('{Escape}');

    await waitFor(() =>
      expect(deleteButtonFor(timesSquareToken)).toHaveFocus()
    );
  });

  it("returns focus to the row's Delete button after a failed delete", async () => {
    const user = userEvent.setup();
    render(
      <ServiceTokensTableView
        tokens={mockServiceTokens}
        totalCount={8}
        onDeleteToken={vi
          .fn()
          .mockRejectedValue(new Error('Permission denied'))}
      />
    );

    await chooseDeleteWithKeyboard(user, timesSquareToken);
    await user.click(screen.getByRole('button', { name: 'Delete token' }));

    await screen.findByRole('alert');
    await waitFor(() =>
      expect(deleteButtonFor(timesSquareToken)).toHaveFocus()
    );
  });

  it("moves focus to the Delete button of the row that took the deleted row's place", async () => {
    const user = userEvent.setup();
    render(<DeletableTable initialTokens={mockServiceTokens} />);

    await chooseDeleteWithKeyboard(user, timesSquareToken);
    await user.click(screen.getByRole('button', { name: 'Delete token' }));

    await waitFor(() =>
      expect(screen.queryByText(timesSquareToken.token)).not.toBeInTheDocument()
    );
    await waitFor(() =>
      expect(deleteButtonFor(mockServiceTokens[2])).toHaveFocus()
    );
  });

  it("moves focus to the previous row's Delete button when the last row was deleted", async () => {
    const user = userEvent.setup();
    const lastToken = mockServiceTokens[mockServiceTokens.length - 1];
    render(<DeletableTable initialTokens={mockServiceTokens} />);

    await chooseDeleteWithKeyboard(user, lastToken);
    await user.click(screen.getByRole('button', { name: 'Delete token' }));

    await waitFor(() =>
      expect(screen.queryByText(lastToken.token)).not.toBeInTheDocument()
    );
    await waitFor(() =>
      expect(
        deleteButtonFor(mockServiceTokens[mockServiceTokens.length - 2])
      ).toHaveFocus()
    );
  });

  it('moves focus to the empty message when the only row was deleted', async () => {
    const user = userEvent.setup();
    render(<DeletableTable initialTokens={[mobuToken]} />);

    await chooseDeleteWithKeyboard(user, mobuToken);
    await user.click(screen.getByRole('button', { name: 'Delete token' }));

    const table = screen.getByRole('table', { name: 'Service tokens' });
    const empty = await within(table).findByText('No service tokens exist.');
    await waitFor(() => expect(empty).toHaveFocus());
  });
});

describe('ServiceTokensTableView delete failure', () => {
  /** The props of a table whose deletes all fail with "Permission denied". */
  function failingProps() {
    return {
      tokens: mockServiceTokens,
      totalCount: 8,
      sort: 'username',
      order: 'asc',
      listingKey: 'unfiltered',
      onSortChange: vi.fn(),
      onDeleteToken: vi.fn().mockRejectedValue(new Error('Permission denied')),
    } as const;
  }

  /** Delete `token` from its row and wait for the failure to show. */
  async function failDelete(user: UserEvent, token: TokenInfo) {
    await user.click(deleteButtonFor(token));
    await user.click(screen.getByRole('button', { name: 'Delete token' }));
    await screen.findByRole('alert');
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
  }

  it("can be dismissed, leaving focus on the row's Delete button", async () => {
    const user = userEvent.setup();
    render(<ServiceTokensTableView {...failingProps()} />);
    await failDelete(user, timesSquareToken);

    await user.click(screen.getByRole('button', { name: 'Dismiss' }));

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Dismiss' })
    ).not.toBeInTheDocument();
    expect(deleteButtonFor(timesSquareToken)).toHaveFocus();
  });

  it('stays while the listing is unchanged, re-rendered with new arrays', async () => {
    const user = userEvent.setup();
    const props = failingProps();
    const { rerender } = render(<ServiceTokensTableView {...props} />);
    await failDelete(user, timesSquareToken);

    // The page passes a new array on every render, as when a background
    // refetch lands with the same tokens.
    rerender(
      <ServiceTokensTableView
        {...props}
        tokens={mockServiceTokens.map((token) => ({ ...token }))}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Permission denied');
  });

  it('goes away when the sort changes', async () => {
    const user = userEvent.setup();
    const props = failingProps();
    const { rerender } = render(<ServiceTokensTableView {...props} />);
    await failDelete(user, timesSquareToken);

    rerender(<ServiceTokensTableView {...props} sort="created" />);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('goes away when the filters change', async () => {
    const user = userEvent.setup();
    const props = failingProps();
    const { rerender } = render(<ServiceTokensTableView {...props} />);
    await failDelete(user, timesSquareToken);

    // The token is still listed: the filters changing is reason enough.
    rerender(
      <ServiceTokensTableView {...props} listingKey="username_prefix=bot-" />
    );

    expect(rowFor(timesSquareToken)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('goes away once its token is no longer listed', async () => {
    // Another admin revoked it, say, which is why the delete failed (a 404).
    const user = userEvent.setup();
    const props = failingProps();
    const { rerender } = render(<ServiceTokensTableView {...props} />);
    await failDelete(user, timesSquareToken);

    rerender(
      <ServiceTokensTableView
        {...props}
        tokens={mockServiceTokens.filter(
          (token) => token.token !== timesSquareToken.token
        )}
        totalCount={7}
      />
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('stays gone when the listing it was shown for returns', async () => {
    const user = userEvent.setup();
    const props = failingProps();
    const { rerender } = render(<ServiceTokensTableView {...props} />);
    await failDelete(user, timesSquareToken);

    rerender(<ServiceTokensTableView {...props} order="desc" />);
    rerender(<ServiceTokensTableView {...props} />);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
