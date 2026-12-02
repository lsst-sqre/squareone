/**
 * Tests for the admin token listing hook.
 *
 * Drives msw rather than a `fetch` stub so the hook exercises real cursor
 * pagination through the `Link` and `X-Total-Count` headers.
 */
import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import type { ReactNode } from 'react';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { GafaelfawrError } from '../errors';
import { mockServiceTokens } from '../mock-data';
import { gafaelfawrKeys } from '../query-keys';
import type { TokenInfo } from '../schemas';
import type { AdminTokenFilters } from '../types';

import { useAdminTokens } from './useAdminTokens';

// The hook falls back to the relative default base URL when no repertoire URL
// is given; jsdom resolves that against its own origin.
const BASE = 'http://localhost:3000/auth/api/v1';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  // A test that takes the browser offline must not leave it so.
  onlineManager.setOnline(true);
});
afterAll(() => server.close());

/** A silent logger so expected failures do not spam the test output. */
const logger = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };

const filters: AdminTokenFilters = { tokenType: 'service', limit: 5 };

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { Wrapper, queryClient };
}

/**
 * Serve `mockServiceTokens` a page at a time. The cursor is the index of the
 * page's first token, and the `cursor` of every request is recorded. Pages
 * after the first wait for `holdLaterPages`, when given, so a test can observe
 * the hook mid-fetch.
 */
function servePages(holdLaterPages?: Promise<void>): {
  cursors: (string | null)[];
} {
  const cursors: (string | null)[] = [];
  server.use(
    http.get(`${BASE}/tokens`, async ({ request }) => {
      const params = new URL(request.url).searchParams;
      cursors.push(params.get('cursor'));
      if (params.has('cursor')) {
        await holdLaterPages;
      }
      const limit = Number(params.get('limit'));
      const start = Number(params.get('cursor') ?? '0');
      const end = start + limit;
      const headers: Record<string, string> = {
        'X-Total-Count': String(mockServiceTokens.length),
      };
      if (end < mockServiceTokens.length) {
        headers.Link = `<${BASE}/tokens?cursor=${end}&limit=${limit}>; rel="next"`;
      }
      return HttpResponse.json(mockServiceTokens.slice(start, end), {
        headers,
      });
    })
  );
  return { cursors };
}

/**
 * Serve `mockServiceTokens` a page at a time, as `servePages` does, in reverse
 * for `order=desc`. Every first-page `order=desc` request waits for
 * `holdDescending`, so a test can observe the hook while that listing loads.
 */
function serveBothOrders(holdDescending: Promise<void>): {
  cursors: (string | null)[];
} {
  const cursors: (string | null)[] = [];
  server.use(
    http.get(`${BASE}/tokens`, async ({ request }) => {
      const params = new URL(request.url).searchParams;
      cursors.push(params.get('cursor'));
      const descending = params.get('order') === 'desc';
      if (descending && !params.has('cursor')) {
        await holdDescending;
      }
      const tokens = descending
        ? [...mockServiceTokens].reverse()
        : mockServiceTokens;
      const limit = Number(params.get('limit'));
      const start = Number(params.get('cursor') ?? '0');
      const end = start + limit;
      const headers: Record<string, string> = {
        'X-Total-Count': String(tokens.length),
      };
      if (end < tokens.length) {
        headers.Link = `<${BASE}/tokens?cursor=${end}&limit=${limit}>; rel="next"`;
      }
      return HttpResponse.json(tokens.slice(start, end), { headers });
    })
  );
  return { cursors };
}

/**
 * Serve a page at a time, as `servePages` does, from a copy of
 * `mockServiceTokens` that `remove` changes the way a delete would. Every
 * first-page request after the first, which is a refetch of the loaded pages,
 * waits for `holdRefetch`.
 */
function serveRefetchable(holdRefetch: Promise<void>): {
  cursors: (string | null)[];
  remove: (token: TokenInfo) => void;
} {
  let tokens = [...mockServiceTokens];
  let firstPageRequests = 0;
  const cursors: (string | null)[] = [];
  server.use(
    http.get(`${BASE}/tokens`, async ({ request }) => {
      const params = new URL(request.url).searchParams;
      cursors.push(params.get('cursor'));
      if (!params.has('cursor') && firstPageRequests++ > 0) {
        await holdRefetch;
      }
      const limit = Number(params.get('limit'));
      const start = Number(params.get('cursor') ?? '0');
      const end = start + limit;
      const headers: Record<string, string> = {
        'X-Total-Count': String(tokens.length),
      };
      if (end < tokens.length) {
        headers.Link = `<${BASE}/tokens?cursor=${end}&limit=${limit}>; rel="next"`;
      }
      return HttpResponse.json(tokens.slice(start, end), { headers });
    })
  );
  return {
    cursors,
    remove: (token) => {
      tokens = tokens.filter((other) => other !== token);
    },
  };
}

/**
 * Answer the next request for a `page` of the listing — the first page, as a
 * refetch asks for it, or a next page (one with a cursor) — with a 422, ahead
 * of the handler that serves the listing. Every other request passes through
 * to that handler.
 */
function failNextRequest(page: 'first' | 'next'): void {
  let failed = false;
  server.use(
    http.get(`${BASE}/tokens`, ({ request }) => {
      const isNextPage = new URL(request.url).searchParams.has('cursor');
      if (failed || isNextPage !== (page === 'next')) {
        return undefined;
      }
      failed = true;
      return HttpResponse.json(
        { detail: [{ msg: 'Invalid cursor', type: 'invalid_cursor' }] },
        { status: 422 }
      );
    })
  );
}

/** A promise held open until the returned `release` is called. */
function gate(): { held: Promise<void>; release: () => void } {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { held, release };
}

describe('useAdminTokens', () => {
  it('loads the first page with its total count', async () => {
    servePages();
    const { Wrapper } = createWrapper();

    const { result } = renderHook(() => useAdminTokens(filters), {
      wrapper: Wrapper,
    });

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => {
      expect(result.current.tokens).toHaveLength(5);
    });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.tokens).toEqual(mockServiceTokens.slice(0, 5));
    expect(result.current.totalCount).toBe(mockServiceTokens.length);
    expect(result.current.hasMore).toBe(true);
    expect(result.current.error).toBeNull();
  });

  it('is pending, though not loading, while the first load waits offline', async () => {
    servePages();
    onlineManager.setOnline(false);
    const { Wrapper } = createWrapper();

    const { result } = renderHook(() => useAdminTokens(filters), {
      wrapper: Wrapper,
    });

    // TanStack pauses the request rather than failing it, and `isLoading`
    // only covers a load in flight, so `isPending` is what says there is no
    // listing yet.
    expect(result.current.isPending).toBe(true);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.tokens).toBeUndefined();
    expect(result.current.error).toBeNull();

    act(() => onlineManager.setOnline(true));
    await waitFor(() => {
      expect(result.current.tokens).toHaveLength(5);
    });
    expect(result.current.isPending).toBe(false);
  });

  it('caches the listing under its admin token list key', async () => {
    servePages();
    const { Wrapper, queryClient } = createWrapper();

    const { result } = renderHook(() => useAdminTokens(filters), {
      wrapper: Wrapper,
    });

    await waitFor(() => {
      expect(result.current.tokens).toBeDefined();
    });
    expect(
      queryClient.getQueryData(
        gafaelfawrKeys.adminTokensList('/auth/api/v1', filters)
      )
    ).toBeTruthy();
  });

  it('loads the next cursor and flattens the pages', async () => {
    let releaseNextPage = () => {};
    const nextPageGate = new Promise<void>((resolve) => {
      releaseNextPage = resolve;
    });
    const { cursors } = servePages(nextPageGate);
    const { Wrapper } = createWrapper();

    const { result } = renderHook(() => useAdminTokens(filters), {
      wrapper: Wrapper,
    });
    await waitFor(() => {
      expect(result.current.hasMore).toBe(true);
    });

    act(() => {
      result.current.loadMore();
    });
    await waitFor(() => {
      expect(result.current.isLoadingMore).toBe(true);
    });
    expect(result.current.isLoading).toBe(false);

    releaseNextPage();
    await waitFor(() => {
      expect(result.current.tokens).toHaveLength(mockServiceTokens.length);
    });

    expect(result.current.tokens).toEqual(mockServiceTokens);
    expect(result.current.hasMore).toBe(false);
    expect(result.current.isLoadingMore).toBe(false);
    expect(cursors).toEqual([null, '5']);
  });

  it('takes the total count from the newest page', async () => {
    const { remove } = serveRefetchable(gate().held);
    const { Wrapper } = createWrapper();
    const { result } = renderHook(() => useAdminTokens(filters), {
      wrapper: Wrapper,
    });
    await waitFor(() => {
      expect(result.current.tokens).toHaveLength(5);
    });
    expect(result.current.totalCount).toBe(mockServiceTokens.length);

    // A token on the next page is deleted before that page is fetched, so the
    // next page reports a smaller total than the first did.
    remove(mockServiceTokens[mockServiceTokens.length - 1]);
    act(() => {
      result.current.loadMore();
    });
    await waitFor(() => {
      expect(result.current.tokens).toHaveLength(mockServiceTokens.length - 1);
    });
    expect(result.current.totalCount).toBe(mockServiceTokens.length - 1);
  });

  it('surfaces a failure as an error whose status the caller can read', async () => {
    server.use(
      http.get(`${BASE}/tokens`, () =>
        HttpResponse.json(
          { detail: [{ msg: 'Permission denied', type: 'permission_denied' }] },
          { status: 403 }
        )
      )
    );
    const { Wrapper } = createWrapper();

    const { result } = renderHook(
      () => useAdminTokens(filters, undefined, { logger }),
      { wrapper: Wrapper }
    );

    await waitFor(() => {
      expect(result.current.error).toBeTruthy();
    });
    expect(result.current.error).toBeInstanceOf(GafaelfawrError);
    expect((result.current.error as GafaelfawrError).statusCode).toBe(403);
    expect(result.current.error?.message).toBe('Permission denied');
    expect(result.current.tokens).toBeUndefined();
    expect(result.current.hasMore).toBe(false);
    expect(result.current.totalCount).toBeNull();
  });

  it('refetches the listing', async () => {
    const { cursors } = servePages();
    const { Wrapper } = createWrapper();

    const { result } = renderHook(() => useAdminTokens(filters), {
      wrapper: Wrapper,
    });
    await waitFor(() => {
      expect(result.current.tokens).toBeDefined();
    });

    await act(async () => {
      await result.current.refetch();
    });

    expect(cursors).toEqual([null, null]);
  });
});

describe('useAdminTokens background refetch', () => {
  /**
   * Load the first page, then delete its first token and invalidate every
   * admin listing, as `useDeleteToken` does, with the refetch held until the
   * returned `release`.
   */
  async function loadThenRefetch() {
    const { held, release } = gate();
    const { cursors, remove } = serveRefetchable(held);
    const { Wrapper, queryClient } = createWrapper();
    const hook = renderHook(() => useAdminTokens(filters), {
      wrapper: Wrapper,
    });
    await waitFor(() => {
      expect(hook.result.current.tokens).toHaveLength(5);
    });

    remove(mockServiceTokens[0]);
    act(() => {
      void queryClient.invalidateQueries({
        queryKey: gafaelfawrKeys.adminTokens(),
      });
    });
    await waitFor(() => {
      expect(cursors).toEqual([null, null]);
    });
    return { ...hook, cursors, release };
  }

  it('is not refetching on the first load', () => {
    servePages();
    const { Wrapper } = createWrapper();

    const { result } = renderHook(() => useAdminTokens(filters), {
      wrapper: Wrapper,
    });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.isRefetching).toBe(false);
  });

  it('reports a refetch of the loaded pages until it lands', async () => {
    const { result, release } = await loadThenRefetch();

    expect(result.current.isRefetching).toBe(true);
    expect(result.current.isLoadingMore).toBe(false);
    expect(result.current.isPlaceholderData).toBe(false);
    expect(result.current.tokens).toEqual(mockServiceTokens.slice(0, 5));

    release();
    await waitFor(() => {
      expect(result.current.isRefetching).toBe(false);
    });
    expect(result.current.tokens).toEqual(mockServiceTokens.slice(1, 6));
  });

  it('is not refetching while it loads the next page', async () => {
    const { held, release } = gate();
    servePages(held);
    const { Wrapper } = createWrapper();
    const { result } = renderHook(() => useAdminTokens(filters), {
      wrapper: Wrapper,
    });
    await waitFor(() => {
      expect(result.current.hasMore).toBe(true);
    });

    act(() => {
      result.current.loadMore();
    });
    await waitFor(() => {
      expect(result.current.isLoadingMore).toBe(true);
    });
    expect(result.current.isRefetching).toBe(false);
    release();
  });

  it('starts no next page, and so does not cancel the refetch, until it lands', async () => {
    const { result, cursors, release } = await loadThenRefetch();

    act(() => {
      result.current.loadMore();
    });
    expect(result.current.isLoadingMore).toBe(false);

    release();
    await waitFor(() => {
      expect(result.current.isRefetching).toBe(false);
    });
    // The refetch landed: the deleted token is gone, and no page was appended
    // to the stale pages.
    expect(result.current.tokens).toEqual(mockServiceTokens.slice(1, 6));
    expect(result.current.totalCount).toBe(mockServiceTokens.length - 1);
    expect(cursors).toEqual([null, null]);
  });

  it('loads the next page again once the refetch has landed', async () => {
    const { result, cursors, release } = await loadThenRefetch();
    release();
    await waitFor(() => {
      expect(result.current.isRefetching).toBe(false);
    });

    act(() => {
      result.current.loadMore();
    });
    await waitFor(() => {
      expect(result.current.tokens).toHaveLength(mockServiceTokens.length - 1);
    });
    expect(result.current.tokens).toEqual(mockServiceTokens.slice(1));
    expect(cursors).toEqual([null, null, '5']);
  });
});

describe('useAdminTokens failures over loaded pages', () => {
  /** Load the first page, then fail the next page that `loadMore` asks for. */
  async function loadThenFailNextPage() {
    const { cursors } = servePages();
    const { Wrapper } = createWrapper();
    const hook = renderHook(
      () => useAdminTokens(filters, undefined, { logger }),
      { wrapper: Wrapper }
    );
    await waitFor(() => {
      expect(hook.result.current.hasMore).toBe(true);
    });

    failNextRequest('next');
    act(() => {
      hook.result.current.loadMore();
    });
    await waitFor(() => {
      expect(hook.result.current.error).toBeTruthy();
    });
    return { ...hook, cursors };
  }

  it('keeps the loaded pages when the next page fails, reporting it as a "Load more" failure', async () => {
    const { result } = await loadThenFailNextPage();

    expect(result.current.error?.message).toBe('Invalid cursor');
    expect(result.current.isLoadMoreError).toBe(true);
    expect(result.current.tokens).toEqual(mockServiceTokens.slice(0, 5));
    expect(result.current.totalCount).toBe(mockServiceTokens.length);
    expect(result.current.hasMore).toBe(true);
  });

  it('asks for the failed next page again from loadMore, clearing the error', async () => {
    const { result, cursors } = await loadThenFailNextPage();

    act(() => {
      result.current.loadMore();
    });
    await waitFor(() => {
      expect(result.current.tokens).toHaveLength(mockServiceTokens.length);
    });
    expect(result.current.tokens).toEqual(mockServiceTokens);
    expect(result.current.error).toBeNull();
    expect(result.current.isLoadMoreError).toBe(false);
    // The failed request never reached the listing; the retry did.
    expect(cursors).toEqual([null, '5']);
  });

  it('keeps the loaded pages when a refetch fails, reporting it as no "Load more" failure', async () => {
    servePages();
    const { Wrapper } = createWrapper();
    const { result } = renderHook(
      () => useAdminTokens(filters, undefined, { logger }),
      { wrapper: Wrapper }
    );
    await waitFor(() => {
      expect(result.current.tokens).toHaveLength(5);
    });

    failNextRequest('first');
    act(() => {
      result.current.refetch();
    });
    await waitFor(() => {
      expect(result.current.error).toBeTruthy();
    });

    expect(result.current.error?.message).toBe('Invalid cursor');
    expect(result.current.isLoadMoreError).toBe(false);
    expect(result.current.tokens).toEqual(mockServiceTokens.slice(0, 5));
    expect(result.current.totalCount).toBe(mockServiceTokens.length);
  });
});

describe('useAdminTokens placeholder data', () => {
  const descending: AdminTokenFilters = { ...filters, order: 'desc' };

  /**
   * Load the ascending listing, then switch to the descending one, whose
   * response waits for the returned `release`.
   */
  async function switchToDescending() {
    const { held, release } = gate();
    const { cursors } = serveBothOrders(held);
    const { Wrapper } = createWrapper();
    const hook = renderHook(
      ({ listing }: { listing: AdminTokenFilters }) => useAdminTokens(listing),
      { wrapper: Wrapper, initialProps: { listing: filters } }
    );
    await waitFor(() => {
      expect(hook.result.current.tokens).toHaveLength(5);
    });
    hook.rerender({ listing: descending });
    return { ...hook, cursors, release };
  }

  it('is not placeholder data on the first load', async () => {
    const { held, release } = gate();
    serveBothOrders(held);
    const { Wrapper } = createWrapper();

    const { result } = renderHook(() => useAdminTokens(descending), {
      wrapper: Wrapper,
    });

    expect(result.current.isPending).toBe(true);
    expect(result.current.isLoading).toBe(true);
    expect(result.current.tokens).toBeUndefined();
    expect(result.current.isPlaceholderData).toBe(false);

    release();
    await waitFor(() => {
      expect(result.current.tokens).toHaveLength(5);
    });
    expect(result.current.isPlaceholderData).toBe(false);
  });

  it('shows the previous listing as placeholder data while new filters load', async () => {
    const { result, release } = await switchToDescending();

    expect(result.current.isPlaceholderData).toBe(true);
    expect(result.current.isPending).toBe(false);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.tokens).toEqual(mockServiceTokens.slice(0, 5));
    expect(result.current.totalCount).toBe(mockServiceTokens.length);

    release();
    await waitFor(() => {
      expect(result.current.isPlaceholderData).toBe(false);
    });
    expect(result.current.tokens).toEqual(
      [...mockServiceTokens].reverse().slice(0, 5)
    );
  });

  it('is not refetching while the new listing loads', async () => {
    const { result, release } = await switchToDescending();

    expect(result.current.isPlaceholderData).toBe(true);
    expect(result.current.isRefetching).toBe(false);
    release();
    await waitFor(() => {
      expect(result.current.isPlaceholderData).toBe(false);
    });
  });

  it("keeps the placeholder listing's further pages on offer", async () => {
    const { result, release } = await switchToDescending();

    expect(result.current.isPlaceholderData).toBe(true);
    expect(result.current.hasMore).toBe(true);

    release();
    await waitFor(() => {
      expect(result.current.isPlaceholderData).toBe(false);
    });
    expect(result.current.hasMore).toBe(true);
  });

  it('loads no more pages from the placeholder listing', async () => {
    const { result, cursors, release } = await switchToDescending();

    act(() => {
      result.current.loadMore();
    });

    expect(result.current.isLoadingMore).toBe(false);
    release();
    await waitFor(() => {
      expect(result.current.isPlaceholderData).toBe(false);
    });
    // The ascending first page, then the descending one: no cursor request.
    expect(cursors).toEqual([null, null]);
  });
});
