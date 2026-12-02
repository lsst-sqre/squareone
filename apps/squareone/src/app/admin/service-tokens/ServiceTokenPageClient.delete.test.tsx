/**
 * Deleting a service token from `/admin/service-tokens`, end to end through
 * the real Gafaelfawr client hooks and TanStack Query against a fake
 * Gafaelfawr, so the tests see the list refresh the way the browser does:
 * the delete's cache invalidation re-requests the listing, and the page shows
 * what Gafaelfawr answers next. The fake can hold or slow those listing
 * replies, to see what the page does while the list is being refreshed. The
 * other page states, which need no network, are in
 * `ServiceTokenPageClient.test.tsx`.
 */
import {
  DELETE_TOKEN_REFETCH_WAIT_MS,
  gafaelfawrKeys,
  mockServiceTokens,
  type TokenInfo,
} from '@lsst-sqre/gafaelfawr-client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
  buildLinkHeader,
  listAdminTokens,
  parseAdminTokenListParams,
} from '../../../lib/mocks/adminTokenListing';
import {
  getAllDevTokens,
  resetDevUserTokens,
} from '../../../lib/mocks/userTokensStore';

// No Repertoire URL: the hooks fall back to Gafaelfawr's default base URL,
// which the fake below answers.
vi.mock('../../../hooks/useRepertoireUrl', () => ({
  useRepertoireUrl: vi.fn(() => undefined),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/admin/service-tokens',
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
  }: {
    href: string;
    children: React.ReactNode;
  }) => <a href={href}>{children}</a>,
}));

// Import after mocking.
import ServiceTokenPageClient from './ServiceTokenPageClient';

/** Gafaelfawr's default API base, where the hooks send every request. */
const BASE_PATH = '/auth/api/v1';

/** A per-user token path: `/auth/api/v1/users/<username>/tokens/<key>`. */
const TOKEN_PATH = /^\/auth\/api\/v1\/users\/([^/]+)\/tokens\/([^/]+)$/;

/** Login info for an admin holding `admin:token`, with a CSRF token. */
const loginInfo = {
  csrf: 'mock-csrf-token',
  username: 'admin',
  scopes: ['admin:token'],
  config: { scopes: [{ name: 'read:tap', description: 'Table access' }] },
};

/** A Gafaelfawr error reply: its HTTP status and message. */
type Failure = { status: number; message: string };

function json(body: unknown, status = 200, headers?: HeadersInit): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

/**
 * Stand in for Gafaelfawr: answer login info, list `tokens` the way its admin
 * listing does (filtered, sorted, and 50 to a page with `Link` and
 * `X-Total-Count`), and revoke a token with `DELETE` — removing it, or
 * answering `deleteError` instead when given.
 *
 * `holdListings()` holds every listing request from then on until the
 * function it returns is called, which answers them, or answers them with
 * `failure` instead when given. `delayListings(ms)` makes every listing reply
 * from then on take `ms`. Either way a reply lists the tokens as they are when
 * it is sent. `remove(token)` deletes a token behind the page's back, as
 * another admin would. `listingRequests()` gives the URL of every listing
 * request so far, in order.
 */
function fakeGafaelfawr(tokens: TokenInfo[], deleteError?: Failure) {
  let stored = [...tokens];
  let held: Promise<Failure | undefined> | null = null;
  let delayMs = 0;
  const listingRequests: URL[] = [];
  const remove = (username: string, key: string) => {
    stored = stored.filter(
      (token) => !(token.username === username && token.token === key)
    );
  };

  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = new URL(String(input), 'http://localhost');
      const method = (init?.method ?? 'GET').toUpperCase();
      if (method === 'GET' && url.pathname === `${BASE_PATH}/login`) {
        return json(loginInfo);
      }
      if (method === 'GET' && url.pathname === `${BASE_PATH}/tokens`) {
        listingRequests.push(url);
        const failure = held ? await held : undefined;
        if (delayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
        if (failure) {
          return json(
            { detail: [{ msg: failure.message, type: 'invalid_cursor' }] },
            failure.status
          );
        }
        const { query } = parseAdminTokenListParams(url.searchParams);
        const result = listAdminTokens(stored, query);
        return json(result.tokens, 200, {
          Link: buildLinkHeader(url, result),
          'X-Total-Count': String(result.totalCount),
        });
      }
      const match = url.pathname.match(TOKEN_PATH);
      if (method === 'DELETE' && match) {
        if (deleteError) {
          return json(
            {
              detail: [{ msg: deleteError.message, type: 'permission_denied' }],
            },
            deleteError.status
          );
        }
        const [, username, key] = match.map(decodeURIComponent);
        remove(username, key);
        return new Response(null, { status: 204 });
      }
      throw new Error(`Unexpected fetch: ${method} ${url.href}`);
    }
  );
  vi.stubGlobal('fetch', fetchMock);

  return {
    fetchMock,
    listingRequests: (): readonly URL[] => listingRequests,
    remove: (token: TokenInfo) => remove(token.username, token.token),
    delayListings: (ms: number) => {
      delayMs = ms;
    },
    holdListings(): (failure?: Failure) => void {
      let release: (failure?: Failure) => void = () => {};
      held = new Promise((resolve) => {
        release = resolve;
      });
      return (failure) => {
        held = null;
        release(failure);
      };
    },
  };
}

/** Whether each listing request so far asked for a next page (a cursor). */
function cursorRequests(gafaelfawr: ReturnType<typeof fakeGafaelfawr>) {
  return gafaelfawr
    .listingRequests()
    .map((request) => request.searchParams.has('cursor'));
}

function renderPage(): QueryClient {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <ServiceTokenPageClient />
    </QueryClientProvider>
  );
  return queryClient;
}

/** The table row holding a token key. */
function rowForKey(key: string): HTMLElement {
  const row = screen.getByText(key).closest('tr');
  if (!row) throw new Error(`No row for token ${key}`);
  return row;
}

/** The table row holding a token's key. */
function rowFor(token: TokenInfo): HTMLElement {
  return rowForKey(token.token);
}

/** A row's own Delete button. */
function deleteButtonFor(token: TokenInfo): HTMLElement {
  return within(rowFor(token)).getByRole('button', { name: /^Delete/ });
}

/** Choose a row's Delete action and confirm it in the dialog. */
async function deleteFromRow(token: TokenInfo) {
  const user = userEvent.setup();
  await user.click(deleteButtonFor(token));
  await user.click(screen.getByRole('button', { name: 'Delete token' }));
}

/** The "Load more" button. */
function loadMoreButton(): HTMLElement {
  return screen.getByRole('button', { name: /load more/i });
}

/** The token the single-page tests delete: bot-times-square's fixture. */
const target = mockServiceTokens[1];

/**
 * The dev mock's 53 seeded service tokens, more than one 50-token page, and
 * the first token on the first page, which the paging tests delete.
 */
function pagedListing(): { tokens: TokenInfo[]; firstToken: TokenInfo } {
  const tokens = getAllDevTokens();
  const [firstToken] = listAdminTokens(tokens, {
    tokenType: 'service',
    sort: 'username',
    order: 'asc',
    limit: 50,
  }).tokens;
  return { tokens, firstToken };
}

beforeEach(() => {
  resetDevUserTokens();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ServiceTokenPageClient deletion', () => {
  test("revokes the row's token as its bot user, with the CSRF token", async () => {
    const { fetchMock } = fakeGafaelfawr(mockServiceTokens);
    renderPage();
    await screen.findByText('Showing 8 of 8 tokens');

    await deleteFromRow(target);

    await waitFor(() => {
      const deleteCall = fetchMock.mock.calls.find(
        ([, init]) => init?.method === 'DELETE'
      );
      expect(String(deleteCall?.[0])).toBe(
        `${BASE_PATH}/users/${target.username}/tokens/${target.token}`
      );
      expect(deleteCall?.[1]?.headers).toMatchObject({
        'X-CSRF-Token': loginInfo.csrf,
      });
    });
  });

  test('removes the row and lowers the count without a page reload', async () => {
    const gafaelfawr = fakeGafaelfawr(mockServiceTokens);
    renderPage();
    await screen.findByText('Showing 8 of 8 tokens');
    expect(gafaelfawr.listingRequests()).toHaveLength(1);

    await deleteFromRow(target);

    // The delete invalidated the listing, which was fetched again.
    expect(
      await screen.findByText('Showing 7 of 7 tokens')
    ).toBeInTheDocument();
    expect(screen.queryByText(target.token)).not.toBeInTheDocument();
    expect(gafaelfawr.listingRequests()).toHaveLength(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test("moves keyboard focus to the Delete button of the row that took the deleted row's place", async () => {
    const user = userEvent.setup();
    const gafaelfawr = fakeGafaelfawr(mockServiceTokens);
    renderPage();
    await screen.findByText('Showing 8 of 8 tokens');
    const keys = screen
      .getAllByRole('row')
      .slice(1)
      .map((row) => row.querySelector('code')?.textContent);
    const nextKey = keys[keys.indexOf(target.token) + 1];
    expect(nextKey).toBeDefined();

    // Gafaelfawr takes a moment to list, so the refreshed rows arrive well
    // after the delete itself.
    gafaelfawr.delayListings(50);
    deleteButtonFor(target).focus();
    await user.keyboard('{Enter}');
    await user.click(
      await screen.findByRole('button', { name: 'Delete token' })
    );

    expect(
      await screen.findByText('Showing 7 of 7 tokens')
    ).toBeInTheDocument();
    const nextRow = screen.getByText(nextKey ?? '').closest('tr');
    if (!nextRow) throw new Error(`No row for token ${nextKey}`);
    await waitFor(() =>
      expect(
        within(nextRow).getByRole('button', { name: /^Delete/ })
      ).toHaveFocus()
    );
  });

  test('holds the dialog open, its buttons disabled, until the list has refreshed', async () => {
    const gafaelfawr = fakeGafaelfawr(mockServiceTokens);
    renderPage();
    await screen.findByText('Showing 8 of 8 tokens');

    const release = gafaelfawr.holdListings();
    await deleteFromRow(target);
    // Gafaelfawr has deleted the token, and the list is being refetched.
    await waitFor(() => expect(gafaelfawr.listingRequests()).toHaveLength(2));
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByRole('button', { name: 'Cancel' })
    ).toBeDisabled();
    expect(
      within(dialog).getByRole('button', { name: 'Delete token' })
    ).toBeDisabled();

    release();
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
    expect(screen.queryByText(target.token)).not.toBeInTheDocument();
    expect(screen.getByText('Showing 7 of 7 tokens')).toBeInTheDocument();
  });

  test('drops the row and lowers the count as soon as Gafaelfawr deletes the token', async () => {
    const gafaelfawr = fakeGafaelfawr(mockServiceTokens);
    renderPage();
    await screen.findByText('Showing 8 of 8 tokens');

    const release = gafaelfawr.holdListings();
    await deleteFromRow(target);
    await waitFor(() => expect(gafaelfawr.listingRequests()).toHaveLength(2));

    // The refresh is still held, and the dialog still waits for it, but the
    // row has gone already.
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      await screen.findByText('Showing 7 of 7 tokens')
    ).toBeInTheDocument();
    expect(screen.queryByText(target.token)).not.toBeInTheDocument();

    release();
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
  });

  test(
    'closes the dialog at the bound over a list without the row, focusing the next Delete until the refresh lands',
    async () => {
      const user = userEvent.setup();
      const gafaelfawr = fakeGafaelfawr(mockServiceTokens);
      renderPage();
      await screen.findByText('Showing 8 of 8 tokens');
      const keys = screen
        .getAllByRole('row')
        .slice(1)
        .map((row) => row.querySelector('code')?.textContent);
      const nextKey = keys[keys.indexOf(target.token) + 1];
      if (!nextKey) throw new Error('No row after the target');

      // Gafaelfawr deletes the token, but holds the refresh past the bound.
      const release = gafaelfawr.holdListings();
      deleteButtonFor(target).focus();
      await user.keyboard('{Enter}');
      await user.click(
        await screen.findByRole('button', { name: 'Delete token' })
      );
      await waitFor(
        () => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
        { timeout: DELETE_TOKEN_REFETCH_WAIT_MS + 2000 }
      );

      expect(screen.queryByText(target.token)).not.toBeInTheDocument();
      expect(screen.getByText('Showing 7 of 7 tokens')).toBeInTheDocument();
      const nextDelete = within(rowForKey(nextKey)).getByRole('button', {
        name: /^Delete/,
      });
      await waitFor(() => expect(nextDelete).toHaveFocus());
      expect(nextDelete).toHaveAttribute('aria-disabled', 'true');

      // The refresh lands: the button keeps focus and can be used again.
      release();
      await waitFor(() =>
        expect(nextDelete).not.toHaveAttribute('aria-disabled')
      );
      expect(nextDelete).toHaveFocus();
      expect(screen.getByText('Showing 7 of 7 tokens')).toBeInTheDocument();
    },
    DELETE_TOKEN_REFETCH_WAIT_MS + 10_000
  );

  test('shows why a delete failed and keeps the row and count', async () => {
    const gafaelfawr = fakeGafaelfawr(mockServiceTokens, {
      status: 403,
      message: 'Permission denied',
    });
    renderPage();
    await screen.findByText('Showing 8 of 8 tokens');

    await deleteFromRow(target);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(target.token);
    expect(alert).toHaveTextContent('Permission denied');
    expect(rowFor(target)).toBeInTheDocument();
    expect(screen.getByText('Showing 8 of 8 tokens')).toBeInTheDocument();
    // A failed delete leaves the cached listing as it was.
    expect(gafaelfawr.listingRequests()).toHaveLength(1);
  });

  test('reports a failed refresh after a delete beside the table without the token, not as a failed delete', async () => {
    const gafaelfawr = fakeGafaelfawr(mockServiceTokens);
    renderPage();
    await screen.findByText('Showing 8 of 8 tokens');

    const release = gafaelfawr.holdListings();
    await deleteFromRow(target);
    await waitFor(() => expect(gafaelfawr.listingRequests()).toHaveLength(2));
    release({ status: 422, message: 'Invalid cursor' });

    expect(
      await screen.findByText(/failed to refresh service tokens/i)
    ).toBeInTheDocument();
    expect(screen.getByText('Invalid cursor')).toBeInTheDocument();
    // The table stays, without the deleted token, which Gafaelfawr confirmed
    // deleting before the refresh failed.
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.queryByText(target.token)).not.toBeInTheDocument();
    expect(screen.getByText('Showing 7 of 7 tokens')).toBeInTheDocument();
    expect(
      screen.queryByText(/could not delete token/i)
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    // The remaining rows can be deleted.
    for (const token of mockServiceTokens) {
      if (token === target) continue;
      expect(deleteButtonFor(token)).not.toHaveAttribute('aria-disabled');
    }

    // A retry reconciles the list with Gafaelfawr, where another admin has
    // since deleted a token too, and the error clears.
    const other = mockServiceTokens.find((token) => token !== target);
    if (!other) throw new Error('No other token');
    gafaelfawr.remove(other);
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: /retry/i }));
    expect(
      await screen.findByText('Showing 6 of 6 tokens')
    ).toBeInTheDocument();
    expect(screen.queryByText(other.token)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/failed to refresh service tokens/i)
    ).not.toBeInTheDocument();
  });
});

describe('ServiceTokenPageClient deletion and "Load more"', () => {
  test('counts a paged list one short until the refresh refills the page', async () => {
    const { tokens, firstToken } = pagedListing();
    const gafaelfawr = fakeGafaelfawr(tokens);
    renderPage();
    await screen.findByText('Showing 50 of 53 tokens');

    const release = gafaelfawr.holdListings();
    await deleteFromRow(firstToken);
    await waitFor(() => expect(gafaelfawr.listingRequests()).toHaveLength(2));

    expect(
      await screen.findByText('Showing 49 of 52 tokens')
    ).toBeInTheDocument();

    release();
    expect(
      await screen.findByText('Showing 50 of 52 tokens')
    ).toBeInTheDocument();
  });

  test('appends the next page without the deleted token when "Load more" follows the delete at once', async () => {
    const user = userEvent.setup();
    const { tokens, firstToken } = pagedListing();
    const gafaelfawr = fakeGafaelfawr(tokens);
    renderPage();
    await screen.findByText('Showing 50 of 53 tokens');

    // Gafaelfawr takes a moment to list, so the refetch after the delete is
    // still on its way if the dialog closes before it lands.
    gafaelfawr.delayListings(100);
    await deleteFromRow(firstToken);
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
    await user.click(loadMoreButton());

    expect(
      await screen.findByText('Showing 52 of 52 tokens')
    ).toBeInTheDocument();
    expect(screen.queryByText(firstToken.token)).not.toBeInTheDocument();
    // The first page, its refetch after the delete, then the next page.
    expect(cursorRequests(gafaelfawr)).toEqual([false, false, true]);
  });

  test('starts no next page, and opens no delete, while the list is refetched', async () => {
    const user = userEvent.setup();
    const { tokens, firstToken } = pagedListing();
    const gafaelfawr = fakeGafaelfawr(tokens);
    const queryClient = renderPage();
    await screen.findByText('Showing 50 of 53 tokens');

    // Another admin deletes a token, and the listing is invalidated (as a
    // delete or a creation does) while its refetch is held.
    gafaelfawr.remove(firstToken);
    const release = gafaelfawr.holdListings();
    act(() => {
      void queryClient.invalidateQueries({
        queryKey: gafaelfawrKeys.adminTokens(),
      });
    });
    await waitFor(() => expect(gafaelfawr.listingRequests()).toHaveLength(2));

    await user.click(loadMoreButton());
    await user.click(deleteButtonFor(firstToken));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(cursorRequests(gafaelfawr)).toEqual([false, false]);

    // The refetch was not cancelled: it lands, without the deleted token.
    release();
    expect(
      await screen.findByText('Showing 50 of 52 tokens')
    ).toBeInTheDocument();
    expect(screen.queryByText(firstToken.token)).not.toBeInTheDocument();

    // "Load more" works again.
    await user.click(loadMoreButton());
    expect(
      await screen.findByText('Showing 52 of 52 tokens')
    ).toBeInTheDocument();
    expect(cursorRequests(gafaelfawr)).toEqual([false, false, true]);
  });
});
