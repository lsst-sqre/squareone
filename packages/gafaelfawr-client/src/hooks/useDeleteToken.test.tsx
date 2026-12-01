/**
 * Tests for the useDeleteToken hook.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_GAFAELFAWR_URL } from '../client';
import { GafaelfawrError } from '../errors';
import { mockLoginInfo, mockServiceTokens } from '../mock-data';
import { gafaelfawrKeys } from '../query-keys';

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
