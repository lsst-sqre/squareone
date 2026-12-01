/**
 * Tests for the useDeleteToken hook.
 */
import {
  QueryClient,
  QueryClientProvider,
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

import { useDeleteToken } from './useDeleteToken';

/** The bot token the tests delete. */
const botToken = mockServiceTokens[0];

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { Wrapper, queryClient };
}

/**
 * Mock fetch so that the login-info query resolves with a CSRF token and the
 * per-user token delete answers `deleteStatus` (204 by default).
 */
function stubFetch(deleteStatus = 204) {
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = String(input);
      if (url.endsWith('/login')) {
        return new Response(JSON.stringify(mockLoginInfo), { status: 200 });
      }
      if (init?.method === 'DELETE' && url.includes('/users/')) {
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
async function renderWithListing(listing: () => Promise<TokenInfo[]>) {
  const { Wrapper, queryClient } = createWrapper();
  const { result } = renderHook(
    () => ({
      deletion: useDeleteToken(),
      listing: useQuery({ queryKey: LISTING_KEY, queryFn: listing }),
    }),
    { wrapper: Wrapper }
  );
  await waitFor(() => {
    expect(queryClient.getQueryData(gafaelfawrKeys.loginInfo())).toBeTruthy();
    expect(result.current.listing.data).toBeDefined();
  });
  return { result, queryClient };
}

/** A promise held open until the returned `release` is called. */
function gate(): { held: Promise<void>; release: () => void } {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { held, release };
}

describe('useDeleteToken', () => {
  afterEach(() => {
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
