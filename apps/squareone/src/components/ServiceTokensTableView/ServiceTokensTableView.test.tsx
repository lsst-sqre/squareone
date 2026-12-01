import {
  mockServiceTokens,
  type TokenInfo,
} from '@lsst-sqre/gafaelfawr-client';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
