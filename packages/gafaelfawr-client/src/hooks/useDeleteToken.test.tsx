/**
 * Tests for the useDeleteToken hook.
 */
import {
  defaultScheduler,
  type InfiniteData,
  notifyManager,
  QueryClient,
  QueryClientProvider,
  useInfiniteQuery,
  useQuery,
} from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_GAFAELFAWR_URL } from '../client';
import { GafaelfawrError } from '../errors';
import { mockLoginInfo, mockServiceTokens } from '../mock-data';
import { gafaelfawrKeys } from '../query-keys';
import type { TokenInfo } from '../schemas';
import type { AdminTokenListPage } from '../types';

import { DELETE_TOKEN_REFETCH_WAIT_MS, useDeleteToken } from './useDeleteToken';
import { useLoginInfo } from './useLoginInfo';

/** The bot token the tests delete. */
const botToken = mockServiceTokens[0];

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      // An infinite gcTime keeps TanStack Query's garbage-collection timers
      // out of the timer counts the fake-timer tests check.
      queries: { retry: false, gcTime: Number.POSITIVE_INFINITY },
      mutations: { gcTime: Number.POSITIVE_INFINITY },
    },
  });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { Wrapper, queryClient };
}

/**
 * Mock fetch so that the login-info query resolves with a CSRF token and the
 * per-user token delete answers `deleteStatus` (204 by default), once
 * `deleteAnswered` has resolved.
 */
function stubFetch(deleteStatus = 204, deleteAnswered = Promise.resolve()) {
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = String(input);
      if (url.endsWith('/login')) {
        return new Response(JSON.stringify(mockLoginInfo), { status: 200 });
      }
      if (init?.method === 'DELETE' && url.includes('/users/')) {
        await deleteAnswered;
        return deleteStatus === 204
          ? new Response(null, { status: 204 })
          : new Response(
              JSON.stringify({
                detail: [
                  { msg: 'Permission denied', type: 'permission_denied' },
                ],
              }),
              { status: deleteStatus }
            );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    }
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** Render the hook and wait for the CSRF token it needs. */
async function renderDeleteHook() {
  const { Wrapper, queryClient } = createWrapper();
  const { result } = renderHook(() => useDeleteToken(), { wrapper: Wrapper });
  await waitFor(() => {
    expect(queryClient.getQueryData(gafaelfawrKeys.loginInfo())).toBeTruthy();
  });
  return { result, queryClient };
}

/** The admin token listing a page shows while the tests delete from it. */
const LISTING_KEY = gafaelfawrKeys.adminTokensList(DEFAULT_GAFAELFAWR_URL, {
  tokenType: 'service',
});

/**
 * Render the hook beside an active admin token listing, loaded by `listing`
 * (so the delete's invalidation refetches it), and wait for the CSRF token and
 * the listing's first load.
 */
async function renderWithListing(
  listing: () => Promise<TokenInfo[]>,
  { retry = false }: { retry?: number | false } = {}
) {
  const { Wrapper, queryClient } = createWrapper();
  const { result } = renderHook(
    () => ({
      deletion: useDeleteToken(),
      listing: useQuery({ queryKey: LISTING_KEY, queryFn: listing, retry }),
    }),
    { wrapper: Wrapper }
  );
  await waitFor(() => {
    expect(queryClient.getQueryData(gafaelfawrKeys.loginInfo())).toBeTruthy();
    expect(result.current.listing.data).toBeDefined();
  });
  return { result, queryClient };
}

/**
 * Render the hook in a tree of its own, as a dialog holds it, beside a page
 * that keeps an active admin token listing, loaded by `listing`, and the login
 * info observed, so the hook can unmount while the page's queries stay put.
 * Waits for the CSRF token and the listing's first load.
 */
async function renderBesidePage(listing: () => Promise<TokenInfo[]>) {
  const { Wrapper, queryClient } = createWrapper();
  const page = renderHook(
    () => ({
      loginInfo: useLoginInfo(),
      listing: useQuery({ queryKey: LISTING_KEY, queryFn: listing }),
    }),
    { wrapper: Wrapper }
  );
  const dialog = renderHook(() => useDeleteToken(), { wrapper: Wrapper });
  await waitFor(() => {
    expect(queryClient.getQueryData(gafaelfawrKeys.loginInfo())).toBeTruthy();
    expect(page.result.current.listing.data).toBeDefined();
  });
  return { dialog, page };
}

/** An admin token listing as TanStack Query caches it. */
type Listing = InfiniteData<AdminTokenListPage, string | null>;

/** Answers an admin listing's request for the page at `cursor`. */
type ListingPages = (cursor: string | null) => Promise<AdminTokenListPage>;

/**
 * Render the hook beside an active admin token listing paged the way the
 * admin page's is (an infinite query, with a cursor per page), loaded by
 * `listingPages`, and wait for the CSRF token and the listing's first page,
 * then load `pages - 1` more pages, as "Load more" would.
 */
async function renderWithPagedListing(
  listingPages: ListingPages,
  { pages = 1 }: { pages?: number } = {}
) {
  const { Wrapper, queryClient } = createWrapper();
  const { result } = renderHook(
    () => ({
      deletion: useDeleteToken(),
      listing: useInfiniteQuery({
        queryKey: LISTING_KEY,
        queryFn: ({ pageParam }) => listingPages(pageParam),
        initialPageParam: null as string | null,
        getNextPageParam: (page: AdminTokenListPage) => page.nextCursor,
      }),
    }),
    { wrapper: Wrapper }
  );
  await waitFor(() => {
    expect(queryClient.getQueryData(gafaelfawrKeys.loginInfo())).toBeTruthy();
    expect(result.current.listing.data).toBeDefined();
  });
  for (let loaded = 1; loaded < pages; loaded += 1) {
    await act(async () => {
      await result.current.listing.fetchNextPage();
    });
  }
  return { result, queryClient };
}

/** A one-page listing of `tokens`, with Gafaelfawr's total for it. */
function onePage(
  tokens: TokenInfo[],
  totalCount: number = tokens.length
): AdminTokenListPage {
  return { tokens, nextCursor: null, totalCount };
}

/** The cached listing under {@link LISTING_KEY}. */
function cachedListing(queryClient: QueryClient): Listing | undefined {
  return queryClient.getQueryData<Listing>(LISTING_KEY);
}

/** The keys of every token in a cached listing, page by page. */
function listedKeys(listing: Listing | undefined): string[][] | undefined {
  return listing?.pages.map((page) => page.tokens.map((token) => token.token));
}

/** A promise held open until the returned `release` is called. */
function gate(): { held: Promise<void>; release: () => void } {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { held, release };
}

/**
 * Fake `setTimeout` and `clearTimeout` only, so the clock moves just when a
 * test advances it and React's own scheduling is left alone.
 *
 * TanStack Query notifies its observers from a zero-delay timeout, which a
 * fake clock would hold back until it next moves, so it notifies from a
 * microtask instead until `afterEach` restores its scheduler.
 */
function installFakeTimeouts() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  notifyManager.setScheduler(queueMicrotask);
}

/**
 * Run pending promise callbacks and due timers, without moving the fake clock,
 * until `condition` holds.
 */
async function flushUntil(condition: () => boolean) {
  for (let turn = 0; turn < 20 && !condition(); turn += 1) {
    await vi.advanceTimersByTimeAsync(0);
  }
  expect(condition()).toBe(true);
}

/** Advance the fake clock by `ms` and render what it brings about. */
async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

/** How a delete started by {@link startDelete} has turned out so far. */
type Deletion = { outcome: 'pending' | 'resolved' | 'rejected' };

/** Delete the bot token and track how its promise settles. */
function startDelete(
  deleteToken: (username: string, tokenKey: string) => Promise<void>
): Deletion {
  const deletion: Deletion = { outcome: 'pending' };
  deleteToken(botToken.username, botToken.token).then(
    () => {
      deletion.outcome = 'resolved';
    },
    () => {
      deletion.outcome = 'rejected';
    }
  );
  return deletion;
}

describe('useDeleteToken', () => {
  afterEach(() => {
    vi.useRealTimers();
    notifyManager.setScheduler(defaultScheduler);
    vi.unstubAllGlobals();
  });

  it("deletes another user's token by that user's name", async () => {
    const fetchMock = stubFetch();
    const { result } = await renderDeleteHook();

    await act(async () => {
      await result.current.deleteToken(botToken.username, botToken.token);
    });

    const deleteCall = fetchMock.mock.calls.find(
      ([, init]) => init?.method === 'DELETE'
    );
    expect(String(deleteCall?.[0])).toBe(
      `${DEFAULT_GAFAELFAWR_URL}/users/${botToken.username}/tokens/${botToken.token}`
    );
  });

  it('invalidates the cached admin token listings on success', async () => {
    stubFetch();
    const { result, queryClient } = await renderDeleteHook();
    // A service-token listing the admin page has already loaded.
    const listingKey = gafaelfawrKeys.adminTokensList(DEFAULT_GAFAELFAWR_URL, {
      tokenType: 'service',
      sort: 'username',
      order: 'asc',
      limit: 50,
    });
    queryClient.setQueryData(listingKey, {
      pages: [{ tokens: mockServiceTokens, nextCursor: null, totalCount: 8 }],
      pageParams: [null],
    });

    await act(async () => {
      await result.current.deleteToken(botToken.username, botToken.token);
    });

    expect(queryClient.getQueryState(listingKey)?.isInvalidated).toBe(true);
  });

  it('resolves only once the active admin listing has refetched', async () => {
    stubFetch();
    const remaining = mockServiceTokens.filter((token) => token !== botToken);
    const refetch = gate();
    const listing = vi
      .fn<() => Promise<TokenInfo[]>>()
      .mockResolvedValueOnce(mockServiceTokens)
      .mockImplementationOnce(async () => {
        await refetch.held;
        return remaining;
      });
    const { result, queryClient } = await renderWithListing(listing);

    let deletion: Promise<void> = Promise.resolve();
    let settled = false;
    await act(async () => {
      deletion = result.current.deletion.deleteToken(
        botToken.username,
        botToken.token
      );
      deletion.then(
        () => {
          settled = true;
        },
        () => {
          settled = true;
        }
      );
      // The delete has returned and the listing is being refetched.
      await vi.waitFor(() => expect(listing).toHaveBeenCalledTimes(2));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(settled).toBe(false);
    expect(result.current.deletion.isDeleting).toBe(true);

    await act(async () => {
      refetch.release();
      await deletion;
    });
    // The refetched listing, without the token, is already in the cache.
    expect(queryClient.getQueryData(LISTING_KEY)).toEqual(remaining);
  });

  it('still resolves when the refetch after a delete fails', async () => {
    stubFetch();
    const listing = vi
      .fn<() => Promise<TokenInfo[]>>()
      .mockResolvedValueOnce(mockServiceTokens)
      .mockRejectedValueOnce(new Error('Service unavailable'));
    const { result } = await renderWithListing(listing);

    await act(async () => {
      await result.current.deletion.deleteToken(
        botToken.username,
        botToken.token
      );
    });

    expect(listing).toHaveBeenCalledTimes(2);
    expect(result.current.deletion.error).toBeNull();
    expect(result.current.listing.error?.message).toBe('Service unavailable');
  });

  it('resolves at the bound while the refetch is still pending, leaving it running', async () => {
    stubFetch();
    const remaining = mockServiceTokens.filter((token) => token !== botToken);
    const refetch = gate();
    const listing = vi
      .fn<() => Promise<TokenInfo[]>>()
      .mockResolvedValueOnce(mockServiceTokens)
      .mockImplementationOnce(async () => {
        await refetch.held;
        return remaining;
      });
    const { result, queryClient } = await renderWithListing(listing);
    installFakeTimeouts();

    let deletion: Deletion = { outcome: 'pending' };
    await act(async () => {
      deletion = startDelete(result.current.deletion.deleteToken);
      // The delete has returned and the listing is being refetched.
      await flushUntil(() => listing.mock.calls.length === 2);
    });
    await advance(DELETE_TOKEN_REFETCH_WAIT_MS - 1);
    expect(deletion.outcome).toBe('pending');
    expect(result.current.deletion.isDeleting).toBe(true);

    await advance(1);
    expect(deletion.outcome).toBe('resolved');
    expect(result.current.deletion.isDeleting).toBe(false);
    // The refetch was not cancelled: it is still in flight, and its result
    // lands in the listing once it returns.
    expect(queryClient.getQueryState(LISTING_KEY)?.fetchStatus).toBe(
      'fetching'
    );

    refetch.release();
    await advance(0);
    expect(result.current.listing.data).toEqual(remaining);
  });

  it('resolves at the bound while a failed refetch is still being retried', async () => {
    stubFetch();
    // Gafaelfawr deletes the token but answers the listing's refetch, and each
    // retry of it, with a server error. Like the admin listing's own query,
    // the listing retries three times, after 1, 2, and 4 seconds.
    const listing = vi
      .fn<() => Promise<TokenInfo[]>>()
      .mockResolvedValueOnce(mockServiceTokens)
      .mockRejectedValue(new Error('Bad gateway'));
    const { result } = await renderWithListing(listing, { retry: 3 });
    installFakeTimeouts();

    let deletion: Deletion = { outcome: 'pending' };
    await act(async () => {
      deletion = startDelete(result.current.deletion.deleteToken);
      await flushUntil(() => listing.mock.calls.length === 2);
    });
    await advance(DELETE_TOKEN_REFETCH_WAIT_MS);
    expect(deletion.outcome).toBe('resolved');
    expect(result.current.deletion.isDeleting).toBe(false);
    expect(result.current.deletion.error).toBeNull();
    // The listing is still retrying, and reports the failure once it gives up.
    expect(result.current.listing.isFetching).toBe(true);
    expect(result.current.listing.error).toBeNull();

    await advance(7000 - DELETE_TOKEN_REFETCH_WAIT_MS);
    expect(listing).toHaveBeenCalledTimes(5);
    expect(result.current.listing.error?.message).toBe('Bad gateway');
  });

  it('leaves no timer running once the refetches land within the bound', async () => {
    stubFetch();
    const remaining = mockServiceTokens.filter((token) => token !== botToken);
    const listing = vi
      .fn<() => Promise<TokenInfo[]>>()
      .mockResolvedValueOnce(mockServiceTokens)
      .mockResolvedValueOnce(remaining);
    const { result } = await renderWithListing(listing);
    installFakeTimeouts();

    let deletion: Deletion = { outcome: 'pending' };
    await act(async () => {
      deletion = startDelete(result.current.deletion.deleteToken);
      await flushUntil(() => deletion.outcome !== 'pending');
    });
    expect(deletion.outcome).toBe('resolved');
    expect(result.current.listing.data).toEqual(remaining);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('stops waiting, leaving no timer running, when the hook unmounts', async () => {
    stubFetch();
    const refetch = gate();
    const listing = vi
      .fn<() => Promise<TokenInfo[]>>()
      .mockResolvedValueOnce(mockServiceTokens)
      .mockImplementationOnce(async () => {
        await refetch.held;
        return mockServiceTokens;
      });
    const { dialog } = await renderBesidePage(listing);
    installFakeTimeouts();

    let deletion: Deletion = { outcome: 'pending' };
    await act(async () => {
      deletion = startDelete(dialog.result.current.deleteToken);
      await flushUntil(() => listing.mock.calls.length === 2);
    });
    // Waiting on the refetch, with the bound's timer running.
    expect(deletion.outcome).toBe('pending');
    expect(vi.getTimerCount()).toBe(1);

    dialog.unmount();
    await advance(0);
    expect(deletion.outcome).toBe('resolved');
    expect(vi.getTimerCount()).toBe(0);
    refetch.release();
  });

  it('does not start waiting when the delete returns after the hook unmounts', async () => {
    const response = gate();
    stubFetch(204, response.held);
    const refetch = gate();
    const listing = vi
      .fn<() => Promise<TokenInfo[]>>()
      .mockResolvedValueOnce(mockServiceTokens)
      .mockImplementationOnce(async () => {
        await refetch.held;
        return mockServiceTokens;
      });
    const { dialog } = await renderBesidePage(listing);
    installFakeTimeouts();

    const deletion = startDelete(dialog.result.current.deleteToken);
    dialog.unmount();
    response.release();
    await act(async () => {
      await flushUntil(() => deletion.outcome !== 'pending');
    });
    // The page's listing is still refreshed, but nothing waits for it.
    expect(deletion.outcome).toBe('resolved');
    expect(listing).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBe(0);
    refetch.release();
  });

  it('leaves the admin token listings alone when the delete fails', async () => {
    stubFetch(403);
    const { result, queryClient } = await renderDeleteHook();
    const listingKey = gafaelfawrKeys.adminTokensList(DEFAULT_GAFAELFAWR_URL, {
      tokenType: 'service',
    });
    queryClient.setQueryData(listingKey, {
      pages: [{ tokens: mockServiceTokens, nextCursor: null, totalCount: 8 }],
      pageParams: [null],
    });

    await act(async () => {
      await expect(
        result.current.deleteToken(botToken.username, botToken.token)
      ).rejects.toBeInstanceOf(GafaelfawrError);
    });

    expect(queryClient.getQueryState(listingKey)?.isInvalidated).toBe(false);
    expect(result.current.error?.status).toBe(403);
  });
});

describe('useDeleteToken cached listings', () => {
  afterEach(() => {
    vi.useRealTimers();
    notifyManager.setScheduler(defaultScheduler);
    vi.unstubAllGlobals();
  });

  it('drops the token from the admin listing as soon as Gafaelfawr deletes it', async () => {
    stubFetch();
    const refetch = gate();
    const listingPages = vi
      .fn<ListingPages>()
      .mockResolvedValueOnce(onePage(mockServiceTokens))
      .mockImplementationOnce(async () => {
        await refetch.held;
        return onePage(mockServiceTokens.slice(1));
      });
    const { result, queryClient } = await renderWithPagedListing(listingPages);
    installFakeTimeouts();

    let deletion: Deletion = { outcome: 'pending' };
    await act(async () => {
      deletion = startDelete(result.current.deletion.deleteToken);
      // The delete has returned and the listing is being refetched.
      await flushUntil(() => listingPages.mock.calls.length === 2);
    });

    // The clock has not moved, and the refetch is held, yet the token is gone.
    const listing = cachedListing(queryClient);
    expect(listedKeys(listing)?.flat()).not.toContain(botToken.token);
    expect(listing?.pages[0].totalCount).toBe(mockServiceTokens.length - 1);
    expect(deletion.outcome).toBe('pending');
    refetch.release();
  });

  it('keeps the listing pruned past the bound, until the refetch brings the server answer', async () => {
    stubFetch();
    const refetch = gate();
    // By the time the refetch is answered another admin has deleted a token
    // too, so the server's answer differs from the pruned listing.
    const answer = onePage(
      mockServiceTokens.filter((_, index) => index !== 0 && index !== 2)
    );
    const listingPages = vi
      .fn<ListingPages>()
      .mockResolvedValueOnce(onePage(mockServiceTokens))
      .mockImplementationOnce(async () => {
        await refetch.held;
        return answer;
      });
    const { result, queryClient } = await renderWithPagedListing(listingPages);
    installFakeTimeouts();

    let deletion: Deletion = { outcome: 'pending' };
    await act(async () => {
      deletion = startDelete(result.current.deletion.deleteToken);
      await flushUntil(() => listingPages.mock.calls.length === 2);
    });
    await advance(DELETE_TOKEN_REFETCH_WAIT_MS);

    expect(deletion.outcome).toBe('resolved');
    expect(listedKeys(cachedListing(queryClient))).toEqual([
      mockServiceTokens.slice(1).map((token) => token.token),
    ]);
    expect(queryClient.getQueryState(LISTING_KEY)?.fetchStatus).toBe(
      'fetching'
    );

    refetch.release();
    await advance(0);
    expect(cachedListing(queryClient)?.pages).toEqual([answer]);
  });

  it('keeps the listing pruned, reporting the error, when the refetch fails', async () => {
    stubFetch();
    const listingPages = vi
      .fn<ListingPages>()
      .mockResolvedValueOnce(onePage(mockServiceTokens))
      .mockRejectedValueOnce(new Error('Service unavailable'));
    const { result, queryClient } = await renderWithPagedListing(listingPages);

    await act(async () => {
      await result.current.deletion.deleteToken(
        botToken.username,
        botToken.token
      );
    });

    expect(listingPages).toHaveBeenCalledTimes(2);
    expect(listedKeys(cachedListing(queryClient))).toEqual([
      mockServiceTokens.slice(1).map((token) => token.token),
    ]);
    expect(cachedListing(queryClient)?.pages[0].totalCount).toBe(
      mockServiceTokens.length - 1
    );
    expect(result.current.listing.error?.message).toBe('Service unavailable');
    expect(result.current.deletion.error).toBeNull();
  });

  it('lets no refetch from before the delete bring the token back', async () => {
    stubFetch();
    const staleRefetch = gate();
    const freshRefetch = gate();
    const remaining = mockServiceTokens.slice(1);
    const listingPages = vi
      .fn<ListingPages>()
      .mockResolvedValueOnce(onePage(mockServiceTokens))
      // A refetch already on its way when the delete is confirmed (the tab
      // regained focus, say), whose answer still lists the token.
      .mockImplementationOnce(async () => {
        await staleRefetch.held;
        return onePage(mockServiceTokens);
      })
      .mockImplementationOnce(async () => {
        await freshRefetch.held;
        return onePage(remaining);
      });
    const { result, queryClient } = await renderWithPagedListing(listingPages);

    await act(async () => {
      void result.current.listing.refetch();
      await vi.waitFor(() => expect(listingPages).toHaveBeenCalledTimes(2));
    });
    let deletion: Promise<void> = Promise.resolve();
    await act(async () => {
      deletion = result.current.deletion.deleteToken(
        botToken.username,
        botToken.token
      );
      // The delete's invalidation has restarted the refetch.
      await vi.waitFor(() => expect(listingPages).toHaveBeenCalledTimes(3));
    });

    await act(async () => {
      staleRefetch.release();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(listedKeys(cachedListing(queryClient))?.flat()).not.toContain(
      botToken.token
    );

    await act(async () => {
      freshRefetch.release();
      await deletion;
    });
    expect(cachedListing(queryClient)?.pages).toEqual([onePage(remaining)]);
  });

  it('removes a token from the page holding it, lowering the total on every page', async () => {
    stubFetch();
    // `mockServiceTokens` three to a page: 0–2, 3–5, and 6–7.
    const pageAt = (cursor: string | null): AdminTokenListPage => {
      const start = cursor === null ? 0 : Number(cursor);
      return {
        tokens: mockServiceTokens.slice(start, start + 3),
        nextCursor:
          start + 3 < mockServiceTokens.length ? String(start + 3) : null,
        totalCount: mockServiceTokens.length,
      };
    };
    const refetch = gate();
    let holdRefetch = false;
    const listingPages = vi.fn<ListingPages>(async (cursor) => {
      if (holdRefetch) await refetch.held;
      return pageAt(cursor);
    });
    const { result, queryClient } = await renderWithPagedListing(listingPages, {
      pages: 3,
    });
    const before = cachedListing(queryClient);
    expect(before?.pages).toHaveLength(3);
    holdRefetch = true;
    const target = mockServiceTokens[4];

    await act(async () => {
      void result.current.deletion.deleteToken(target.username, target.token);
      await vi.waitFor(() => expect(listingPages).toHaveBeenCalledTimes(4));
    });

    const after = cachedListing(queryClient);
    expect(listedKeys(after)).toEqual([
      mockServiceTokens.slice(0, 3).map((token) => token.token),
      [mockServiceTokens[3].token, mockServiceTokens[5].token],
      mockServiceTokens.slice(6).map((token) => token.token),
    ]);
    expect(after?.pages.map((page) => page.totalCount)).toEqual([7, 7, 7]);
    expect(after?.pages.map((page) => page.nextCursor)).toEqual(
      before?.pages.map((page) => page.nextCursor)
    );
    expect(after?.pageParams).toEqual(before?.pageParams);
    await act(async () => {
      refetch.release();
    });
  });

  it('leaves a cached listing without the token as it was, error and all, but invalidated', async () => {
    stubFetch();
    const { result, queryClient } = await renderDeleteHook();
    // A listing narrowed to another bot user, whose last refetch failed.
    const otherKey = gafaelfawrKeys.adminTokensList(DEFAULT_GAFAELFAWR_URL, {
      tokenType: 'service',
      username: mockServiceTokens[1].username,
    });
    const otherListing: Listing = {
      pages: [onePage([mockServiceTokens[1]])],
      pageParams: [null],
    };
    const failure = new Error('Bad gateway');
    queryClient.setQueryData(otherKey, otherListing);
    queryClient
      .getQueryCache()
      .find({ queryKey: otherKey, exact: true })
      ?.setState({ error: failure, status: 'error' });

    await act(async () => {
      await result.current.deleteToken(botToken.username, botToken.token);
    });

    expect(queryClient.getQueryData(otherKey)).toBe(otherListing);
    expect(queryClient.getQueryState(otherKey)?.error).toBe(failure);
    expect(queryClient.getQueryState(otherKey)?.isInvalidated).toBe(true);
  });

  it("drops the token from its owner's cached token list", async () => {
    stubFetch();
    const { result, queryClient } = await renderDeleteHook();
    const ownerKey = gafaelfawrKeys.tokensList(botToken.username);
    const ownerTokens = [botToken, { ...botToken, token: 'other-token-key' }];
    queryClient.setQueryData(ownerKey, ownerTokens);

    await act(async () => {
      await result.current.deleteToken(botToken.username, botToken.token);
    });

    expect(queryClient.getQueryData(ownerKey)).toEqual([ownerTokens[1]]);
  });

  it('changes no cached list when the delete fails', async () => {
    stubFetch(403);
    const { result, queryClient } = await renderDeleteHook();
    const listing: Listing = {
      pages: [onePage(mockServiceTokens)],
      pageParams: [null],
    };
    const ownerKey = gafaelfawrKeys.tokensList(botToken.username);
    const ownerTokens = [botToken];
    queryClient.setQueryData(LISTING_KEY, listing);
    queryClient.setQueryData(ownerKey, ownerTokens);

    await act(async () => {
      await expect(
        result.current.deleteToken(botToken.username, botToken.token)
      ).rejects.toBeInstanceOf(GafaelfawrError);
    });

    expect(queryClient.getQueryData(LISTING_KEY)).toBe(listing);
    expect(queryClient.getQueryData(ownerKey)).toBe(ownerTokens);
  });
});
